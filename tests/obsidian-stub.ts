// Minimal runtime stubs so the pure crypto code can be tested under Node.
// These classes are never exercised by the crypto tests.
export class Notice {
	constructor(..._args: unknown[]) {}
}

export class Modal {
	contentEl = {};
	constructor(..._args: unknown[]) {}
	open(): void {}
	close(): void {}
}

export class Setting {
	constructor(..._args: unknown[]) {}
}

export class App {}
