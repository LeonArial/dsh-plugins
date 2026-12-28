# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 范围

`desktop/` 是蓝宝 macOS 客户端外壳的构建与发布工具，不是运行时插件。真正的 dsh 插件在上一级的 `dsh-lanbao-brand/` 和 `dsh-lanbao-enterprise/`，两者不要混在一起：

- 插件代码负责登录、模型代理、账号入口、审计上报和品牌界面。
- `desktop/macos/` 负责复制官方 dsh 应用、改名、打补丁、打包插件、签名、公证、生成 DMG/更新 feed 和上传 S3。

上游 dsh 源码不修改；基线当前为 `dsh-v0.4.0-rc.1`。

## 目录

```text
desktop/
  macos/
    rebrand-macos-app.sh        # 复制官方 .app 并改成蓝宝外壳，打包两个插件
    patch-asar-branding.mjs     # 修改 app.asar 文案/欢迎窗/profile/更新策略
    make-mac-dmg.sh             # 从已签名 .app 生成首装 DMG
    make-mac-update-feed.mjs    # 生成 electron-updater 的 zip + stable-mac.yml
    upload-mac-update-feed.py   # 上传 DMG/zip/yml 到 S3
    assets/app-icon.png         # 1024×1024 外壳图标
```

插件自身的 `scripts/build.mjs` 留在插件目录；不要把它移到 `desktop/`。

## 常用命令

先构建要打进外壳的两个插件：

```sh
cd ../dsh-lanbao-brand && pnpm typecheck && pnpm build
cd ../dsh-lanbao-enterprise && pnpm typecheck && pnpm build
```

脚本的基础检查：

```sh
bash -n macos/*.sh
node --check macos/make-mac-update-feed.mjs
node --check macos/patch-asar-branding.mjs
python3 -m py_compile macos/upload-mac-update-feed.py
```

## 发布流程

### 1. 准备新 dsh

在构建 Mac 上安装或更新官方 dsh 到目标版本，完全退出客户端；同时把 `deepseek-harness` checkout 到对应 tag，并把四个插件的 `@deepseek-ai/*` devDependencies 同步到同一版本，重新 `pnpm install`、typecheck/build。`engines.dsh` 保持兼容当前已适配的 0.3.x ~ 0.4.x，不随小版本收窄。

`engines.dsh` 直接用安装版 dsh 的版本范围，例如 `>=0.3.0-rc.1 <0.5.0`。范围不覆盖运行版本时，客户端会直接提示插件不兼容并拒绝加载。

### 2. 生成测试外壳

```sh
./macos/rebrand-macos-app.sh "/Applications/DeepSeek Harness.app" /tmp/lanbao-test
```

默认输出目录是插件仓库外的 `agents/dist`，也可以用第二个参数指定。脚本会：

- 复制 `.app`，不修改 `/Applications` 里的原应用
- 改 app、主程序、Helper 名称和 `Info.plist`
- 生成 `icon.icns` / `icon.png`
- 调 `patch-asar-branding.mjs` 修改 `app.asar`
- 把 `dsh-lanbao-brand`、`dsh-lanbao-enterprise` 复制进 `Contents/Resources/lanbao-plugins`
- 首次启动时在 profile 的 `node_modules` 下建立指向上述目录的链接，并把两个 bundle 补进 `dsh.profile.bundles`
- 用 `SIGN_IDENTITY` 签名；设置 `NOTARY_PROFILE` 时提交公证并 staple

测试阶段可以用默认 ad-hoc 签名，但 ad-hoc 包不能作为正式自更新目标，也不能直接分发给用户。

### 3. 正式构建

```sh
SIGN_IDENTITY="Developer ID Application: ..." \
NOTARY_PROFILE="<notarytool-keychain-profile>" \
UPDATE_FEED_URL="https://agent.cscec8b.com.cn/lanbao-updates/mac-arm64/" \
./macos/rebrand-macos-app.sh "/Applications/DeepSeek Harness.app"
```

正式分发包必须：

- 使用 Developer ID 签名并完成 Apple 公证
- 新旧版本使用同一 Team ID，否则 Squirrel.Mac 拒绝更新
- 在签名前完成所有 app.asar/资源修改；签名后不要再改包内文件
- 使用高于当前线上版本的 `CFBundleShortVersionString`；同版本重打包不会触发自动更新

### 4. 生成首装 DMG

```sh
SIGN_IDENTITY="Developer ID Application: ..." \
NOTARY_PROFILE="<notarytool-keychain-profile>" \
./macos/make-mac-dmg.sh ../../dist/蓝宝.app \
  /path/to/feed/mac-arm64/Lanbao-<version>-mac-arm64.dmg
```

DMG 内含 `蓝宝.app` 和指向 `/Applications` 的快捷方式。DMG 本身也要签名/公证；它只用于首装，不要拿它替换自动更新的 zip。

### 5. 生成更新 feed

先生成 DMG，再执行：

```sh
node macos/make-mac-update-feed.mjs \
  ../../dist/蓝宝.app \
  /path/to/feed/mac-arm64 \
  https://agent.cscec8b.com.cn/lanbao-updates/mac-arm64
```

产出：

```text
Lanbao-<version>-mac-arm64.zip
stable-mac.yml
```

同名 DMG 已存在时，脚本会在 `stable-mac.yml` 写入 `dmg:` 字段；服务端下载路由会优先跳 DMG，缺失时回退 zip。更新器仍然只使用 zip。

### 6. 上传

```sh
S3_ENDPOINT_URL=... S3_BUCKET=ai-center \
S3_ACCESS_KEY=... S3_SECRET_KEY=... \
python3 macos/upload-mac-update-feed.py /path/to/feed/mac-arm64
```

上传顺序是 DMG/zip 先、`stable-mac.yml` 最后，避免客户端看到半成品。对象写入 `ai-center/lanbao-updates/mac-arm64/`，使用 `public-read`，通过 `agent.cscec8b.com.cn` 的 Ingress 读取。

### 7. 验证

- 用旧的自定义客户端测试自动更新，确认能升级到新版本
- 直接下载 DMG，挂载后确认 app 能通过 Gatekeeper
- 打开客户端的「关于」、登录、模型和更新入口
- 确认 `https://agent-test.cscec8b.com.cn/lanbao-harness/download/mac` 跳到新版 DMG

## 关键约束

- 输出 `.app` 不能放进插件包目录；dsh 启动会扫描被 profile link 的插件目录，大 `.app` 会让 Host 启动卡住。脚本默认输出到插件仓库外。
- 0.3 起 dsh 运行时在 `app.asar/dsh`，`Contents/Resources/node_modules` 不再是安装锚点。插件必须放在 `Contents/Resources/lanbao-plugins`，再由 profile 的 `node_modules` 链接进去。
- profile 的 `dependencies` 已声明同名插件时（开发时的 `link:` 或用户自己安装的版本），外壳不会覆盖其链接。
- `patch-asar-branding.mjs` 使用字符串匹配上游代码；上游改动导致找不到 `needsWelcome`、`createPluginProfile` 或 profile 模板时，会打印警告并保留原样。每次升级都要看脚本输出。
- asar 头部的 JSON 可能补空格对齐，读 JSON 长度要用偏移 12 的字段，不能直接用 `headerSize - 8`。
- 补丁会同时更新 `app.asar` 每个文件的完整性哈希和 `Info.plist` 的 `ElectronAsarIntegrity`；不要绕过脚本手工改 asar。
- 打包的插件只包含 `dsh-lanbao-brand` 和 `dsh-lanbao-enterprise`；`theme`、`workbench` 不在外壳内置列表里。
- 内置插件通过 profile 的 `dsh.profile.bundles` 加载，不写入 profile `dependencies`，因此不出现在插件管理页的可管理列表；不要为了“显示出来”把它们改成普通依赖。
- 证书、notarytool 凭据、S3 AK/SK 只放在本机 Keychain 或环境变量中，不写入仓库、脚本或 CLAUDE.md。
- 服务端 Jenkins 只负责 `lanbao-server` 部署；macOS 客户端发布目前是本地手动流程。以后要自动化，需要独立的 macOS Jenkins agent、Xcode、Keychain 和 Developer ID/公证凭据。
- 当前只支持 macOS arm64；Windows 外壳和更新链路尚未实现。

## 与服务端的连接

- 下载页：`https://agent-test.cscec8b.com.cn/lanbao-harness/`
- 下载路由：`/lanbao-harness/download/mac`，读取 S3 的 `stable-mac.yml`
- 更新源：`https://agent.cscec8b.com.cn/lanbao-updates/mac-arm64/`
- 更新器配置：`app-update.yml` 为 `provider: generic`、`channel: stable`

服务端代码在 `../../lanbao-server/`；只改客户端/DMG/feed 时不需要重新部署服务端。若修改了下载页文案或下载路由，才需要按 `lanbao-server` 的流程推送并部署。