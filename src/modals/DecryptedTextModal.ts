import { App, Modal, Setting, Notice } from 'obsidian';

export class DecryptedTextModal extends Modal {
	private decryptedText: string;

	constructor(app: App, decryptedText: string) {
		super(app);
		this.decryptedText = decryptedText;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.createEl('h2', { text: 'Decrypted Text' });
		this.createTextArea(contentEl);
		this.createCopyButton(contentEl);
	}

	onClose(): void {
		this.contentEl.empty();
	}

	private createTextArea(contentEl: HTMLElement) {
		const textArea = contentEl.createEl('textarea', { cls: 'evernote-decrypted-text-area' });
		textArea.value = this.decryptedText;
		textArea.readOnly = true;
	}

	private createCopyButton(contentEl: HTMLElement) {
		new Setting(contentEl)
			.addButton(btn => btn
				.setButtonText('Copy to Clipboard & Close')
				.setCta()
				.onClick(async () => {
					try {
						await navigator.clipboard.writeText(this.decryptedText);
						this.close();
						new Notice('Copied to clipboard');
					} catch {
						new Notice('Failed to copy to clipboard.');
					}
				}));
	}
}
