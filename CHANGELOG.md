# Changelog

## 2.3.0 (RC2 fork)

- Add decryption for Evernote's pre-2014 legacy `en-crypt` format:
  RC2/ECB, MD5(UTF-8 passphrase) key material, 64 effective key bits, and the
  four-character CRC32 header check.
- Auto-detect legacy RC2 versus modern `ENC0`/AES after base64 decoding.
- Accept the labeled fenced code blocks written by current Obsidian Importer,
  as well as raw base64, inline `evernote_secret ...`, and complete secrets
  when decrypting or formatting.
- Keep modern AES encryption/decryption, buttons, commands, and settings from
  upstream 2.2.0. New secrets are still encrypted with AES only.
- Add unit/integration tests and switch the fork to pnpm.
- Pass the official `eslint-plugin-obsidianmd` recommended rules with zero errors
  and zero warnings (removed direct styling, unnecessary logging, unhandled
  promises, and deprecated setting patterns).
- Use Obsidian's declarative settings API and require Obsidian 1.13.0+.
- Distribution is self-hosted through this repository's GitHub Releases;
  no Obsidian Community directory submission is planned.

Based on `rcmdnk/obsidian-evernote-decryptor` v2.2.0 (Apache-2.0).
