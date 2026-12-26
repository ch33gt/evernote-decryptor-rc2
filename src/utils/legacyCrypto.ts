import SparkMD5 from 'spark-md5';
import { rc2DecryptEcb, rc2ExpandKey } from './rc2';

/**
 * Evernote's pre-2014 "en-crypt" format.
 *
 * The base64 ciphertext is RC2/ECB with an effective key length of 64 bits.
 * The RC2 key is the raw 16-byte MD5 digest of the UTF-8 passphrase. After
 * decryption, the first four bytes are an ASCII-hex CRC32 header for the
 * remaining (zero-padded) UTF-8 plaintext. The header is a password/format
 * check only; it is not an authenticator.
 *
 * This format was also implemented by NixNote 2 (java/.../EnCrypt.java), which
 * has been used successfully to open old Evernote RC2 notes. The cipher here is
 * an independent RFC 2268 implementation; see ./rc2.ts.
 */

export const LEGACY_RC2_EFFECTIVE_KEY_BITS = 64;

const HEX_HEADER = /^[0-9a-f]{4}$/i;

let crcTable: Uint32Array | null = null;

function getCrcTable(): Uint32Array {
	if (crcTable !== null) return crcTable;
	const table = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) {
			c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
		}
		table[n] = c >>> 0;
	}
	crcTable = table;
	return table;
}

/** Standard CRC-32/ISO-HDLC (the same checksum returned by java.util.zip.CRC32). */
export function crc32(bytes: Uint8Array): number {
	const table = getCrcTable();
	let crc = 0xffffffff;
	for (let i = 0; i < bytes.length; i++) {
		crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function hex8(value: number): string {
	let hex = (value >>> 0).toString(16).toUpperCase();
	while (hex.length < 8) hex = '0' + hex;
	return hex;
}

function hasUnprintableControl(text: string): boolean {
	for (let i = 0; i < text.length; i++) {
		const code = text.charCodeAt(i);
		if ((code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) || code === 0x7f) return true;
	}
	return false;
}

function md5Bytes(input: Uint8Array): Uint8Array {
	const copy = new Uint8Array(input);
	const digest = SparkMD5.ArrayBuffer.hash(copy.buffer, true);
	const result = new Uint8Array(digest.length);
	for (let i = 0; i < digest.length; i++) result[i] = digest.charCodeAt(i);
	return result;
}

/**
 * Candidate checksum headers for the bytes following the four-byte header.
 *
 * Different implementations disagree about whether the final CRC32 XOR is
 * applied before taking the first four hex digits, and whether the header was
 * zero-padded. We accept the known variants so a correct RC2 plaintext is not
 * rejected for this cosmetic reason. The returned list is also useful in tests.
 */
export function legacyChecksumCandidates(textWithPadding: Uint8Array): string[] {
	const candidates = new Set<string>();
	const lengths = [textWithPadding.length];

	let unpaddedLength = textWithPadding.length;
	while (unpaddedLength > 0 && textWithPadding[unpaddedLength - 1] === 0) unpaddedLength--;
	if (unpaddedLength !== textWithPadding.length) lengths.push(unpaddedLength);

	for (const length of lengths) {
		const bytes = textWithPadding.subarray(0, length);
		const standardCrc = crc32(bytes);
		const preFinalXorCrc = (standardCrc ^ 0xffffffff) >>> 0;

		for (const value of [preFinalXorCrc, standardCrc]) {
			const padded = hex8(value);
			const unpadded = value.toString(16).toUpperCase();
			candidates.add(padded.slice(0, 4));
			candidates.add(unpadded.slice(0, 4));
		}
	}
	return Array.from(candidates);
}

export interface LegacyPlaintext {
	text: string;
	checksumVerified: boolean;
}

/**
 * Parse an RC2-decrypted Evernote plaintext block.
 *
 * A wrong password normally fails the four-character checksum header, and
 * almost always also fails strict UTF-8 decoding. As a fallback (useful for
 * variants from old clients), accept a hex header plus strictly valid,
 * printable UTF-8 even if its checksum uses a variant we do not know.
 */
export function parseLegacyPlaintext(decrypted: Uint8Array): LegacyPlaintext | null {
	if (decrypted.length < 8) return null;
	const header = String.fromCharCode(...decrypted.subarray(0, 4));
	if (!HEX_HEADER.test(header)) return null;

	let textEnd = decrypted.length;
	while (textEnd > 4 && decrypted[textEnd - 1] === 0) textEnd--;
	if (textEnd === 4) return null;

	const textWithPadding = decrypted.subarray(4);
	const unpaddedText = decrypted.subarray(4, textEnd);

	let text: string;
	try {
		text = new TextDecoder('utf-8', { fatal: true }).decode(unpaddedText);
	} catch {
		return null;
	}
	if (text.length === 0 || hasUnprintableControl(text)) return null;

	const checksumVerified = legacyChecksumCandidates(textWithPadding).includes(header.toUpperCase());
	return { text, checksumVerified };
}

/**
 * Decrypt a decoded legacy Evernote RC2 payload. `ciphertext` must be the raw
 * base64-decoded bytes (not the ASCII base64 text).
 */
export function decryptLegacyRc2(ciphertext: Uint8Array, password: string): LegacyPlaintext {
	if (ciphertext.length === 0 || ciphertext.length % 8 !== 0) {
		throw new Error('Legacy RC2 ciphertext must be a non-empty multiple of 8 bytes.');
	}

	const passwordBytes = new TextEncoder().encode(password);
	const key = md5Bytes(passwordBytes);
	const expandedKey = rc2ExpandKey(key, LEGACY_RC2_EFFECTIVE_KEY_BITS);
	const decrypted = rc2DecryptEcb(ciphertext, expandedKey);
	const parsed = parseLegacyPlaintext(decrypted);

	if (parsed === null) {
		throw new Error(
			'Unable to decrypt legacy RC2 data. Check the password, or make sure the complete base64 ciphertext was selected.'
		);
	}
	return parsed;
}

/** Same cleanup the plugin already applies to AES plaintext. */
export function cleanEvernotePlaintext(text: string): string {
	return text.replace(/<div>/g, '').replace(/<\/div>/g, '');
}
