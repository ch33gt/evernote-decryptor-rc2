# Evernote Decryptor RC2（Obsidian 插件）

这是一个**自维护的改造分支**，基于 [rcmdnk/obsidian-evernote-decryptor](https://github.com/rcmdnk/obsidian-evernote-decryptor) v2.2.0（Apache-2.0）。
上游只支持 Evernote 2014 年后的 `ENC0` / AES-128 格式；本改造补上了上游
[issue #3](https://github.com/rcmdnk/obsidian-evernote-decryptor/issues/3) 请求的**旧版 Evernote RC2 加密段落**。

> [!IMPORTANT]
> 这是独立分叉，**不在 Obsidian 社区插件目录上架**；安装与更新来自本仓库的 GitHub Release 或手动安装。
> 插件 ID 为 `evernote-decryptor-rc2`，可与原版并存，但命令名称会重复，建议只启用其中一个。
> 使用声明式设置界面，要求 Obsidian **1.13.0 或更高版本**。

## 与上游的区别

| 能力 | 原版 Evernote Decryptor 2.2.0 | 本改造 2.3.0 |
| --- | --- | --- |
| 2014 年后的 AES-128 / `ENC0` | 支持 | 支持，保持原有功能 |
| 2014 年前的旧版 RC2 | 不支持 | **新增解密** |
| 解密后预览 / 解密并替换 | AES | AES 和旧版 RC2 |
| 把密文格式化为可点击的 `Evernote Secret` | 自动扫描 `RU5DM`（AES） | AES 保持；旧版 RC2 手动选中即可格式化，按钮两种都自动识别 |
| 加密新内容 | AES-128 / `ENC0` | 仍为 AES-128 / `ENC0`；**不会创建不安全的旧版 RC2 密文** |

旧版 RC2 的 base64 没有 `ENC0` / `RU5DM` 魔术前缀，因此插件**不会在整篇笔记里盲目扫描猜哪些普通文本是 RC2 密文**。
你只需选中要解的那一段，命令会自动判断它是 AES 还是 RC2。

## 安装与更新

### 方式一：通过 GitHub Release（推荐）

1. 把本仓库推送到自己的 GitHub 仓库，并推送版本标签 `2.3.0`（见下方「发布自己的更新」）。
2. 等待 GitHub Actions 完成；仓库的 **Releases** 页面会出现 `2.3.0`，并附带 `main.js`、`manifest.json`、`styles.css`。
3. 在 Obsidian 中安装并启用 [BRAT](https://github.com/TfTHacker/obsidian42-brat)，在 BRAT 的设置或 `Add a beta plugin` 命令中填入**本仓库的 GitHub URL**，即可安装和接收后续 Release 更新。
4. 如果 GitHub Actions 不可用，也可以到仓库的 Releases 页面手动下载三个资产，按下面的手动方式安装。

### 方式二：手动安装

1. 到本仓库 Releases 页面下载 `main.js`、`manifest.json`、`styles.css`；或解压本地发行包 `evernote-decryptor-rc2-2.3.0.zip`。
2. 把这三个文件放进 Obsidian 库的 `.obsidian/plugins/evernote-decryptor-rc2/` 目录。最终应类似：

   ```text
   <你的库>/.obsidian/plugins/evernote-decryptor-rc2/
     main.js
     manifest.json
     styles.css
   ```

3. 在 Obsidian 中打开 **设置 → 第三方插件**，关闭「受限模式」，点击刷新/重新加载插件，启用 **Evernote Decryptor RC2**。
4. 如果已启用原来的 **Evernote Decryptor**，建议先在它的设置里停用，避免命令列表里出现两套同名命令。

插件不联网、不需要账户、不读取 Obsidian 库以外的文件。

### 发布自己的更新

每次发布先同步修改 `manifest.json`、`package.json`、`CHANGELOG.md` 中的版本号，执行
`pnpm run lint && pnpm test && pnpm run build`，然后提交并推送与 `manifest.json` 完全一致的标签：

```powershell
git tag 2.3.0
git push origin main
git push origin 2.3.0
```

`.github/workflows/release.yml` 会重新执行 lint、测试、构建，并创建对应 GitHub Release、上传三个插件资产。
标签不要带 `v` 前缀，且必须等于 `manifest.json` 的 `version`。

## 解密旧版 RC2（你这次需要的那条）

Official Obsidian Importer 现在通常会把 Evernote 的 `<en-crypt>` 段落写成一段带标注的代码块：

~~~markdown
Encrypted content (hint: 你的旧提示):

```
这里是一整串旧版 RC2 的 base64 密文（不以 RU5DM 开头）
```
~~~

操作步骤：

1. 打开含加密内容的笔记，进入编辑/实时预览模式。
2. **完整选中**从 `Encrypted content` 到最后一行三个反引号的整段代码块。
   只选中代码块里面的 base64 密文也可以；插件也接受单独的 base64、行内 `evernote_secret ...` 或裸 `RU5DM...`。
3. 用命令面板（`Ctrl/Cmd+P`）运行 **Evernote Decryptor RC2: Decrypt Evernote encrypted data and replace**。
4. 输入当年 Evernote 里那段加密用的密码（口令）。密码不会保存、不会上传，也不会拼进日志。
5. 解密成功会用明文替换你选中的整段；若只想先看结果，运行同前缀的 **Decrypt Evernote encrypted data**，明文会显示在弹窗里。

可选：把密文做成一个可点击的按钮

- 选中旧版 RC2 密文或整个导入代码块，运行 **Format Evernote secret**。它会变成行内代码
  `` `evernote_secret <完整base64>` ``；阅读模式下会显示 **Evernote Secret** 按钮，点击后输入密码即可。
- 上游的 **Format all Evernote secrets in the note** 只会自动格式化带 `RU5DM` 前缀的 AES 密文。
  旧版 RC2 没有固定前缀，所以请用上面的手动选中方式格式化，或直接解密替换。

## 安全与失败提示

- **解密全部在本机 Obsidian 进程内完成**；插件没有联网代码，也不保存密码或写入额外数据文件。
- 解密并替换后，明文会进入 `.md` 笔记；如果开了 Obsidian Sync、网盘同步或 Git，明文会随笔记同步。请先备份笔记，确认内容后再决定是否保留明文。
- 旧版 RC2 已过时，本插件只为迁移旧笔记而**解密**它，不会用它加密新内容。
- 若提示 `Unable to decrypt legacy RC2 data`：先检查密码的大小写/空格/输入法，确认选中的是**完整**的 base64 密文；如果仍然失败，可能是该段的格式并非标准旧版 RC2（例如被截断或由其他工具改写）。
- 旧版 RC2 没有现代认证标签；插件用明文开头的 CRC 头与严格 UTF-8/可打印性检查来拒绝错误密码。极低概率下错误密码可能产生看似成功的结果，请以内容是否可读为准。

## 技术实现（旧版 RC2）

旧版格式来自 Evernote 2014 年前的 `en-crypt`：

1. 密码的 UTF-8 字节做 MD5，得到 16 字节摘要，作为 RC2 的密钥材料，有效密钥位数（effective key bits）为 64。
2. 对 base64 解码后的数据执行 **RC2/ECB/NoPadding** 解密。本改造的 RC2 是依照
   [RFC 2268](https://www.rfc-editor.org/rfc/rfc2268) 独立实现的 TypeScript 代码（`src/utils/rc2.ts`）。
3. 解密结果前 4 个字节是 ASCII 十六进制 CRC32 头，后面是零字节填充到 8 字节边界的 UTF-8 明文（可能是 HTML 片段）。
   插件核对 CRC 头、严格解码 UTF-8，并清理与原版 AES 相同的 `<div>`/`</div>` 标记。

协议行为参考了 [NixNote 2 的 Java 实现](https://github.com/robert7/nixnote2/blob/master/java/src/cx/fbn/encrypt/EnCrypt.java)
以及 [Stack Overflow 上的格式说明](https://stackoverflow.com/questions/49167906/in-note-text-encrypted-data-structure-in-evernote)。
NixNote 是 GPLv2 项目；这里只参考了公开描述的算法和兼容行为，没有复制它的代码。

## 原版已有功能

仍保留上游的全部 AES 功能：

- **Decrypt Evernote encrypted data**：解密选中的密文并在弹窗显示。
- **Decrypt Evernote encrypted data and replace**：解密并替换选中内容。
- **Encrypt data as Evernote secret**：用密码把选中文字加密为新的 `ENC0` 密文替换。
- **Format Evernote secret**：把选中密文包装为 `` `evernote_secret ...` `` 按钮格式。
- **Format all Evernote secrets in the note**：自动格式化笔记中未被其他 Markdown 语法包住的 `RU5DM...` AES 密文。
- 设置项：编辑器右键菜单开关、移动端状态栏的 🔒/🔓 按钮。

原版 README 的相关参考：
[Obsidian Importer](https://github.com/obsidianmd/obsidian-importer)、
[obsidian-importer-for-evernote-decryptor](https://github.com/rcmdnk/obsidian-importer-for-evernote-decryptor)、
[Decoding the Evernote en-crypt field payload](https://soundly.me/decoding-the-evernote-en-crypt-field-payload/)。

## 开发、构建与测试

要求 Node.js 22.13+（或 24+）和 pnpm。

```bash
pnpm install
pnpm run lint         # 官方 eslint-plugin-obsidianmd 规则
pnpm run pre:commit   # TypeScript 类型检查
pnpm run build        # 生成根目录 main.js
pnpm test             # 打测试包并在 Node 内置测试运行器里执行
```

测试覆盖：

- RFC 2268 的 8 组 RC2 官方向量（加密与解密，含 63/64/128/129 effective key bits）；
- 按旧版 Evernote/NixNote 流程构造的 RC2 夹具（含 Unicode、零填充、CRC 头、AES/RC2 自动判断）；
- 错误密码、损坏长度、非 base64 输入；
- Obsidian Importer 风格带标注代码块、裸 base64、行内 secret 的选择文本归一化；
- 现代 AES 加密/解密及错误密码拒绝的回归测试。

说明：本次开发环境没有真实旧版 RC2 笔记样本，测试夹具是按上述公开兼容实现构造的；拿到真实笔记后请用原密码试解一次，并先备份。

依赖：`spark-md5`（MD5 摘要；WTFPL OR MIT，本项使用 MIT）。其 MIT 文本见 `THIRD_PARTY_NOTICES.md`。

## 许可证与归属

原项目 Copyright rcmdnk，Apache License 2.0；本改造同样以 Apache-2.0 发布并保留原 `LICENSE`。
协议参考项目 NixNote 2、Obsidian Importer 等各自遵循其原许可证。
