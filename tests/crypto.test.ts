import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import {
	rc2DecryptBlock,
	rc2DecryptEcb,
	rc2EncryptBlock,
	rc2EncryptEcb,
	rc2ExpandKey
} from '../src/utils/rc2';
import {
	cleanEvernotePlaintext,
	decryptLegacyRc2,
	legacyChecksumCandidates,
	parseLegacyPlaintext
} from '../src/utils/legacyCrypto';
import { decodeEncryptedText, normalizeEncryptedText } from '../src/utils/payloadUtils';
import { decrypt, encrypt } from '../src/utils/cryptoUtils';

function hexToBytes(hex: string): Uint8Array {
	const clean = hex.replace(/\s+/g, '');
	const result = new Uint8Array(clean.length / 2);
	for (let i = 0; i < result.length; i++) {
		result[i] = parseInt(clean.slice(2 * i, 2 * i + 2), 16);
	}
	return result;
}

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function ascii(text: string): Uint8Array {
	return new TextEncoder().encode(text);
}

function concat(...arrays: Uint8Array[]): Uint8Array {
	const result = new Uint8Array(arrays.reduce((total, part) => total + part.length, 0));
	let offset = 0;
	for (const part of arrays) {
		result.set(part, offset);
		offset += part.length;
	}
	return result;
}

/** Independent bit-at-a-time CRC32 used to build and verify test fixtures. */
function crc32Reference(bytes: Uint8Array): number {
	let crc = 0xffffffff;
	for (const byte of bytes) {
		crc ^= byte;
		for (let bit = 0; bit < 8; bit++) {
			crc = (crc & 1) !== 0 ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
		}
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function crcHeader(bytes: Uint8Array, variant: 'evernote' | 'standard' = 'evernote'): string {
	const standard = crc32Reference(bytes);
	const value = variant === 'evernote' ? (standard ^ 0xffffffff) >>> 0 : standard;
	return value.toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
}

interface LegacyFixture {
	base64: string;
	bytes: Uint8Array;
	password: string;
	plaintext: string;
	header: string;
}

/**
 * Build a ciphertext the same way the legacy Evernote/NixNote encoder did:
 * UTF-8 text, zero padding to an 8-byte boundary with four bytes reserved for
 * the hex CRC header, RC2 key = MD5(UTF-8 password), effective key bits = 64.
 */
function makeLegacyFixture(
	plaintext: string,
	password: string,
	options: { variant?: 'evernote' | 'standard'; omitPaddingWhenAligned?: boolean } = {}
): LegacyFixture {
	const textBytes = ascii(plaintext);
	const remainder = (textBytes.length + 4) % 8;
	let padding = 8 - remainder;
	if (padding === 8 && options.omitPaddingWhenAligned) padding = 0;

	const padded = new Uint8Array(textBytes.length + padding);
	padded.set(textBytes);
	const header = crcHeader(padded, options.variant ?? 'evernote');
	const fullPlaintext = concat(ascii(header), padded);
	assert.equal(fullPlaintext.length % 8, 0);

	const key = new Uint8Array(createHash('md5').update(password, 'utf8').digest());
	const ciphertext = rc2EncryptEcb(fullPlaintext, rc2ExpandKey(key, 64));
	return {
		base64: Buffer.from(ciphertext).toString('base64'),
		bytes: ciphertext,
		password,
		plaintext,
		header
	};
}

void test('RC2 matches all RFC 2268 published test vectors', () => {
	// [key, plaintext, ciphertext, effective key bits]
	const vectors: [string, string, string, number][] = [
		['0000000000000000', '0000000000000000', 'ebb773f993278eff', 63],
		['ffffffffffffffff', 'ffffffffffffffff', '278b27e42e2f0d49', 64],
		['3000000000000000', '1000000000000001', '30649edf9be7d2c2', 64],
		['88', '0000000000000000', '61a8a244adacccf0', 64],
		['88bca90e90875a', '0000000000000000', '6ccf4308974c267f', 64],
		['88bca90e90875a7f0f79c384627bafb2', '0000000000000000', '1a807d272bbe5db1', 64],
		['88bca90e90875a7f0f79c384627bafb2', '0000000000000000', '2269552ab0f85ca6', 128],
		[
			'88bca90e90875a7f0f79c384627bafb216f80a6f85920584c42fceb0be255daf1e',
			'0000000000000000',
			'5b78d3a43dfff1f1',
			129
		]
	];

	for (const [keyHex, plaintextHex, ciphertextHex, effectiveBits] of vectors) {
		const expandedKey = rc2ExpandKey(hexToBytes(keyHex), effectiveBits);
		const plaintext = hexToBytes(plaintextHex);
		const ciphertext = hexToBytes(ciphertextHex);
		assert.equal(bytesToHex(rc2EncryptBlock(plaintext, expandedKey)), ciphertextHex, 'encrypt');
		assert.equal(bytesToHex(rc2DecryptBlock(ciphertext, expandedKey)), plaintextHex, 'decrypt');
	}
});

void test('RC2 ECB helpers process multiple blocks and reject invalid length', () => {
	const key = rc2ExpandKey(hexToBytes('3000000000000000'), 64);
	const plaintext = concat(hexToBytes('1000000000000001'), hexToBytes('1000000000000001'));
	const ciphertext = rc2EncryptEcb(plaintext, key);
	assert.equal(bytesToHex(ciphertext), '30649edf9be7d2c230649edf9be7d2c2');
	assert.equal(bytesToHex(rc2DecryptEcb(ciphertext, key)), bytesToHex(plaintext));
	assert.throws(() => rc2DecryptEcb(new Uint8Array(7), key), /multiple of 8/);
});

void test('legacy Evernote RC2 fixture decrypts with the expected MD5 key and CRC header', () => {
	const plaintext = '<div>sensitive data 中文 & <span>test</span></div>\nline 2';
	const fixture = makeLegacyFixture(plaintext, 'test');
	assert.equal(fixture.header.length, 4);

	const result = decryptLegacyRc2(fixture.bytes, fixture.password);
	assert.equal(result.checksumVerified, true);
	assert.equal(result.text, plaintext);
	assert.equal(cleanEvernotePlaintext(result.text), 'sensitive data 中文 & <span>test</span>\nline 2');
});

void test('RC2 format handles unpadded-multiple plaintext and alternate checksum variants', () => {
	// This text plus the four-byte header is already a multiple of eight bytes.
	const plaintext = '12345678abcd';
	const fixture = makeLegacyFixture(plaintext, 'pässword 🔑', {
		variant: 'standard',
		omitPaddingWhenAligned: true
	});
	const result = decryptLegacyRc2(fixture.bytes, 'pässword 🔑');
	assert.equal(result.text, plaintext);
	assert.equal(result.checksumVerified, true);

	const referenceBytes = ascii(plaintext);
	const candidates = legacyChecksumCandidates(referenceBytes);
	assert.ok(candidates.includes(crcHeader(referenceBytes, 'evernote')));
	assert.ok(candidates.includes(crcHeader(referenceBytes, 'standard')));
});

void test('wrong password and malformed legacy input are rejected', () => {
	const fixture = makeLegacyFixture('sensitive financial details', 'correct horse');
	assert.throws(() => decryptLegacyRc2(fixture.bytes, 'wrong password'), /Unable to decrypt legacy RC2/);
	assert.throws(() => decryptLegacyRc2(new Uint8Array(13), fixture.password), /multiple of 8/);
	assert.equal(parseLegacyPlaintext(new Uint8Array(8)), null);
});

void test('selection normalization covers raw base64, fenced imported blocks, and inline secrets', () => {
	const fixture = makeLegacyFixture('normalizer check', 'pw');
	const b64 = fixture.base64;
	const imported = `Encrypted content (hint: old password):\n\n\`\`\`\n${b64}\n\`\`\`\n`;
	const inline = `Before \`evernote_secret ${b64}\` after`;
	const wrapped = `\`evernote_secret ${b64}\``;
	const fenced = `\`\`\`text\n${b64}\n\`\`\``;

	for (const input of [b64, imported, inline, wrapped, fenced, ` ${b64.slice(0, 20)}\n${b64.slice(20)} `]) {
		assert.equal(normalizeEncryptedText(input), b64);
		assert.deepEqual(Array.from(decodeEncryptedText(input)), Array.from(fixture.bytes));
	}
	assert.throws(() => decodeEncryptedText('   '), /No encrypted data/);
	assert.throws(() => decodeEncryptedText('not base64!'), /not valid base64/);
});

void test('decrypt() auto-detects modern AES and legacy RC2, including fenced RC2 input', async () => {
	const message = '现代加密 contains Unicode & symbols + <tags>';
	const aesCiphertext = await encrypt(message, 'aes password');
	assert.ok(aesCiphertext.startsWith('RU5DM'));
	assert.equal(await decrypt(aesCiphertext, 'aes password'), message);
	await assert.rejects(decrypt(aesCiphertext, 'wrong'), /HMAC verification failed/);

	const legacy = makeLegacyFixture('<div>old secret 旧密码</div>', 'legacy password');
	const fenced = `Encrypted content:\n\n\`\`\`\n${legacy.base64}\n\`\`\`\n`;
	assert.equal(await decrypt(fenced, 'legacy password'), 'old secret 旧密码');
	await assert.rejects(decrypt(fenced, 'wrong'), /Unable to decrypt legacy RC2/);
});
