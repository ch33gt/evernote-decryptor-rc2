import { FORMAT_PREFIX } from '../constants/plugin';

/**
 * Accept the forms an encrypted payload can have when it is selected in a note:
 * raw base64, an imported fenced code block (with or without its label), an
 * inline code span, or an already formatted `evernote_secret` value.
 */
export function normalizeEncryptedText(text: string): string {
	let value = text.trim();

	const fenced = value.match(/```[^\n]*\r?\n([\s\S]*?)\r?\n?```/);
	if (fenced) {
		value = fenced[1];
	} else {
		const inlineSecret = value.match(/`evernote_secret\s+([^`]+)`/);
		if (inlineSecret) value = inlineSecret[1];
	}

	value = value.trim();
	if (value.startsWith(FORMAT_PREFIX)) value = value.slice(FORMAT_PREFIX.length).trim();
	value = value.replace(/^`+|`+$/g, '').trim();
	return value.replace(/\s+/g, '');
}

export function decodeEncryptedText(text: string): Uint8Array<ArrayBuffer> {
	const payload = normalizeEncryptedText(text);
	if (payload.length === 0) {
		throw new Error('No encrypted data was selected.');
	}
	try {
		return Uint8Array.from(atob(payload), c => c.charCodeAt(0));
	} catch {
		throw new Error('The selected text is not valid base64 Evernote encrypted data.');
	}
}
