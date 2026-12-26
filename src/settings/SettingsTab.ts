import { App, PluginSettingTab, SettingDefinitionItem } from 'obsidian';
import EvernoteDecryptorPlugin from '../main';

export class SettingTab extends PluginSettingTab {
	plugin: EvernoteDecryptorPlugin;

	constructor(app: App, plugin: EvernoteDecryptorPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: 'Show editor menu',
				desc: 'Show commands in the editor context menu.',
				control: { type: 'toggle', key: 'showEditorMenu', defaultValue: true }
			},
			{
				name: 'Show mobile buttons',
				desc: 'Show encryption and decryption buttons in the mobile toolbar. Reload Obsidian after changing this setting.',
				control: { type: 'toggle', key: 'showMobileButtons', defaultValue: true }
			}
		];
	}
}
