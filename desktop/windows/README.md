# 蓝宝 Windows x64 客户端构建步骤

本手册面向 Windows 11 x64 构建机（H3C Workspace 云桌面），可以在**不安装 Node.js、Python、Visual Studio 或 Git** 的情况下完成首版安装包构建。构建机只需要能解压文件、运行 PowerShell 和运行安装包即可。

当前版本包含蓝宝品牌安装器界面（欢迎页/页头位图、安装器图标）、应用 exe 内嵌图标与版本信息、托盘图标，以及 electron-updater 的 `.blockmap` 差异更新文件。安装后可直接使用蓝宝企业账号登录、模型代理、生产知识库和技能/连接器。

## 1. 构建物料

请在 Mac 上准备好以下两个文件，通过 H3C 工作空间的文件传输/共享盘复制到云桌面：

- `Lanbao-Windows-Build-Kit.zip`：构建脚本、预构建插件、NSIS 3.11、rcedit、品牌图标与安装器位图
- `deepseek-harness-0.4.0-rc.1-win-x64.exe`：官方 DeepSeek Harness Windows x64 安装包（构建源）

在云桌面上把它们放到 `E:\lanbao-build` 下，并解压构建包：

```powershell
New-Item -ItemType Directory -Force E:\lanbao-build | Out-Null
Expand-Archive -Path E:\lanbao-build\Lanbao-Windows-Build-Kit.zip -DestinationPath E:\lanbao-build\kit -Force
```

解压后目录应为：

```text
E:\lanbao-build\
  kit\
    scripts\
      build-windows.ps1
      installer.nsi
      patch-windows-app.mjs
      make-windows-blockmap.mjs
      strip-exe-signature.mjs
      upload-windows-update-feed.py
    plugins\
      dsh-lanbao-brand\
      dsh-lanbao-enterprise\
    tools\
      nsis-3.11\makensis.exe
      rcedit\rcedit-x64.exe
    assets\
      icon.png
      lanbao.ico
      tray.ico
      installer-welcome.bmp
      installer-header.bmp
  deepseek-harness-0.4.0-rc.1-win-x64.exe
```

> 如果云桌面能访问外网，也可以不从 Mac 复制 `deepseek-harness-0.4.0-rc.1-win-x64.exe`，直接下载：
> `https://download.deepseek.com/desktop/dsh-latest-windows-x64.exe`（当前为 0.4.0-rc.1，大小 313,304,568 字节，SHA-256：`7c958eaca7f116af43b3a22cfefa0f432dbddcbb7db39c7ac277cfe906792a24`）。

## 2. 安装官方包作为构建源

双击 `E:\lanbao-build\deepseek-harness-0.4.0-rc.1-win-x64.exe` 安装官方 DeepSeek Harness。

- 安装路径改为 `E:\lanbao-build\source-app`（如果安装器不允许修改路径，就保持默认，后面构建脚本不传 `-SourceDir` 时会自动查找 `%LOCALAPPDATA%\Programs\DeepSeek Harness`）
- 安装完成后**取消勾选运行 DeepSeek Harness**；如果已经启动，先完全退出
- 确认目录存在：

```powershell
Test-Path "E:\lanbao-build\source-app\DeepSeek Harness.exe"
Test-Path "E:\lanbao-build\source-app\resources\app.asar"
```

两条都返回 `True` 即可继续。

> 官方安装包本身已签名，属于正常软件。后续我们安装蓝宝测试包前建议先把官方 DeepSeek Harness 卸载，避免两个应用争用 `dsh://` 协议和开始菜单入口。

## 3. 运行构建脚本

在 PowerShell 中执行（不需要管理员权限）：

```powershell
cd E:\lanbao-build\kit\scripts
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\build-windows.ps1 `
  -SourceDir "E:\lanbao-build\source-app" `
  -WorkDir "E:\lanbao-build" `
  -OutputDir "E:\lanbao-build\dist"
```

构建脚本会自动完成：

1. 把官方应用目录复制到 `E:\lanbao-build\payload`（约 1.1 GB）
2. 删除官方卸载器，把 `DeepSeek Harness.exe` 改名为 `Lanbao.exe`
3. 复制内置插件到 `resources\lanbao-plugins\`，并把企业插件的 `serverBaseUrl` 写为生产地址：
   `https://agent.cscec8b.com.cn/lanbao-harness`
4. 用应用自带的 `node.exe` 修改 `resources\app.asar`：
   - 替换菜单/关于文案为「蓝宝」
   - 禁用官方欢迎窗
   - 注入内置插件 bundle（Windows 上使用 junction 链接，普通用户权限即可）
   - 移除官方强制更新策略 `dshMandatoryUpdatePolicy`
5. 写入 `resources\app-update.yml`，更新源指向：
   `https://agent.cscec8b.com.cn/lanbao-updates/win-x64/`
6. 用构建包自带的 `rcedit` 替换 `Lanbao.exe` 内嵌图标，写入 ProductName / CompanyName / FileDescription / LegalCopyright 等版本资源，然后移除官方原签名表（首版保持未签名）
7. 用自带的 NSIS 生成带蓝宝欢迎页/页头位图和安装器图标的安装包
8. 生成 electron-updater 的 `.exe.blockmap` 和 `stable.yml`

构建过程中会复制并压缩约 1.1 GB 文件，可能需要几分钟到十几分钟；请保持网络/云桌面不要休眠。成功后会看到类似输出：

```text
构建完成：
  安装包：E:\lanbao-build\dist\Lanbao-0.4.0-rc.1-win-x64.exe
  更新元数据：E:\lanbao-build\dist\stable.yml
  差异更新块表：E:\lanbao-build\dist\Lanbao-0.4.0-rc.1-win-x64.exe.blockmap
```

检查产物：

```powershell
Get-ChildItem E:\lanbao-build\dist
Get-Content E:\lanbao-build\dist\stable.yml
```

> 如果 `-SourceDir` 指向的目录不存在，可省略该参数让脚本自动查找默认安装目录。
> 如果 `build-windows.ps1` 报错找不到 `makensis.exe`，确认 `E:\lanbao-build\kit\tools\nsis-3.11\makensis.exe` 存在，或额外传 `-Makensis`。

## 4. 安装和验证

如果官方 DeepSeek Harness 还装着，先在「设置 → 应用 → 已安装的应用」中卸载它（不会删除 `E:\Users\<你>\.dsh` 用户数据）。

双击 `E:\lanbao-build\dist\Lanbao-0.4.0-rc.1-win-x64.exe` 安装：

- 当前是**未签名**安装包（修改过的 exe 和安装器都没有签名），Windows SmartScreen 可能提示「Windows 已保护你的电脑」
- 点击「更多信息」→「仍要运行」继续
- 安装目录默认 `%LOCALAPPDATA%\Programs\Lanbao`，可以保持不变
- 安装完成后勾选运行「蓝宝」

逐项验证：

1. 启动后直接进入蓝宝主界面，**不出现官方 DeepSeek Harness 欢迎/登录页**
2. 点击左下角「登录企业账号」，浏览器打开生产地址
   `https://agent.cscec8b.com.cn/lanbao-harness/login?...`
3. 浏览器完成统一身份认证后，页面跳回客户端，客户端显示登录成功（未登录状态消失，显示姓名/部门）
4. 能正常拉取模型列表并发起对话
5. 打开「知识库」面板，目录应显示生产知识库目录，而不是测试环境目录
6. 检查 profile 是否正确建立插件链接（PowerShell）：

```powershell
Get-Content "$env:USERPROFILE\.dsh\profiles\desktop\package.json" | Select-String "dsh-lanbao"
Get-Item "$env:USERPROFILE\.dsh\profiles\desktop\node_modules\dsh-lanbao-enterprise" | Format-List LinkType,Target
```

应看到 `dsh-lanbao-brand`、`dsh-lanbao-enterprise` 出现在 bundles 里，`node_modules` 下的插件为指向安装目录 `resources\lanbao-plugins\...` 的链接（junction）。

如果安装后无法启动或登录失败，请在 PowerShell 收集以下信息发回：

```powershell
# 应用是否安装、卸载和协议注册
Get-ChildItem "$env:LOCALAPPDATA\Programs\Lanbao" | Select-Object Name,Length
reg query HKCU\Software\Classes\dsh /s

# 客户端 profile 日志/配置
Get-Content "$env:USERPROFILE\.dsh\profiles\desktop\package.json"
Get-ChildItem "$env:USERPROFILE\.dsh\profiles\desktop\node_modules" | Select-Object Name,LinkType,Target

# 端口与进程（主界面打不开时）
Get-Process | Where-Object { $_.ProcessName -like "*Lanbao*" -or $_.ProcessName -like "*blue*" }
```

## 5. 测试通过后的回传和发布

确认安装、登录、模型、知识库都正常后，把以下文件复制回 Mac（H3C 工作空间文件传输或共享盘）：

- `E:\lanbao-build\dist\Lanbao-0.4.0-rc.1-win-x64.exe`
- `E:\lanbao-build\dist\Lanbao-0.4.0-rc.1-win-x64.exe.blockmap`
- `E:\lanbao-build\dist\stable.yml`

Mac 侧会负责上传到 S3 `ai-center/lanbao-updates/win-x64/`；服务端 Windows 下载路由和落地页入口已经上线。

## 6. 关于 Windows 签名和自签名证书

首版安装器没有签名，**可以先用自签名证书**，也可以先完全 unsigned 跑通：

- 未签名安装器：SmartScreen 会提示「Windows 已保护你的电脑」，手动点「仍要运行」即可，内部测试完全可用
- 自签名证书：可以让安装器显示自定义发布者名称，但其他机器默认不信任自签名证书，SmartScreen 仍可能提示；需要把证书放到测试电脑的「受信任的发布者」（以及「受信任的根证书颁发机构」）里，才更像正常签名软件
- 生产分发：建议向公司申请正规的 Windows 代码签名证书（OV/EV）；自签名证书只适合内部测试

如果后续要测试自签名证书，可在云桌面 PowerShell 中执行：

```powershell
# 生成当前用户代码签名证书（有效期 2 年）
$cert = New-SelfSignedCertificate `
  -Type CodeSigningCert `
  -Subject "CN=Lanbao Test Code Signing" `
  -FriendlyName "Lanbao Test Code Signing" `
  -CertStoreLocation Cert:\CurrentUser\My `
  -NotAfter (Get-Date).AddYears(2)

# 导出公钥证书
Export-Certificate -Cert $cert -FilePath E:\lanbao-build\lanbao-codesign.cer

# 给安装器签名（需要安装器已生成）
Set-AuthenticodeSignature `
  -FilePath "E:\lanbao-build\dist\Lanbao-0.4.0-rc.1-win-x64.exe" `
  -Certificate $cert `
  -TimestampServer "http://timestamp.digicert.com"
```

在需要信任该证书的测试电脑上导入（当前用户即可，管理员可选 LocalMachine）：

```powershell
certutil -user -addstore TrustedPublisher E:\lanbao-build\lanbao-codesign.cer
certutil -user -addstore Root E:\lanbao-build\lanbao-codesign.cer
```

说明：当前 `resources\app-update.yml` 没有写 `publisherName`，electron-updater 不校验安装器签名，所以未签名/自签名都能走后续更新；等使用正式证书签名时需要同时签名 `Lanbao.exe` 和安装器，并补 `publisherName` 和签名校验。

## 7. 已知限制（后续迭代）

- 安装器使用标准 MUI2 流程并替换为蓝宝欢迎页/页头位图和安装器图标，但没有复刻官方自定义窗口框架与深色主题切换
- `Lanbao.exe` 的图标和版本资源已替换，但官方原 Authenticode 签名已移除；当前安装包和 exe 都是未签名状态，正式分发前需要申请 Windows 代码签名证书后统一签名
- `.blockmap` 已生成并上传，支持 electron-updater 差异下载；由于 0.4.0-rc.1 与线上版本号相同，需要后续升版本发布后实际验证跨版本更新
- 只构建 x64，不包含 ARM64
- `dsh://open` 登录回跳已在安装脚本中注册，并已在前一版验证通过
