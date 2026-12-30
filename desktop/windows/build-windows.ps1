# 蓝宝 Windows x64 首版构建脚本（在 Windows 11 x64 上运行）。
#
# 流程：
#   1. 从本机已安装的官方 DeepSeek Harness 目录复制一份应用负载
#   2. 用应用自带的 node.exe 执行 patch-windows-app.mjs 修改 app.asar
#   3. 注入内置插件、生产服务端地址、图标和更新源配置
#   4. 用 rcedit 替换 exe 内嵌图标和 ProductName/CompanyName 等版本信息，并移除旧签名表
#   5. 调用 NSIS 生成带蓝宝品牌界面和安装器图标的安装包
#   6. 生成 electron-updater 的 stable.yml 和 .exe.blockmap
#
# 用法示例：
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\build-windows.ps1 `
#     -SourceDir "C:\lanbao-build\source-app" `
#     -WorkDir "C:\lanbao-build" `
#     -OutputDir "C:\lanbao-build\dist" `
#     -Makensis "C:\lanbao-build\tools\nsis-3.11\makensis.exe"
param(
    [string]$SourceDir = "",
    [string]$WorkDir = "C:\lanbao-build",
    [string]$OutputDir = "",
    [string]$BrandName = "蓝宝",
    [string]$ServerBaseUrl = "https://agent.cscec8b.com.cn/lanbao-harness",
    [string]$FeedUrl = "https://agent.cscec8b.com.cn/lanbao-updates/win-x64/",
    [string]$Makensis = "",
    [string]$Version = "0.4.0-rc.1"
)

$ErrorActionPreference = "Stop"

function Write-Step([string]$Message) {
    Write-Host "`n=== $Message ===" -ForegroundColor Cyan
}

function Resolve-FullPath([string]$Path) {
    if ([string]::IsNullOrWhiteSpace($Path)) { return "" }
    if ([System.IO.Path]::IsPathRooted($Path)) { return [System.IO.Path]::GetFullPath($Path) }
    return [System.IO.Path]::GetFullPath((Join-Path (Get-Location).Path $Path))
}

$ScriptDir = $PSScriptRoot
$WorkDir = Resolve-FullPath $WorkDir
if ([string]::IsNullOrWhiteSpace($OutputDir)) {
    $OutputDir = Join-Path $WorkDir "dist"
}
$OutputDir = Resolve-FullPath $OutputDir

# 定位内置插件目录：支持仓库目录（plugins/desktop/windows）与独立构建包目录（kit/scripts）。
$PluginsDir = ""
$Candidates = @(
    (Join-Path $ScriptDir "..\..\dsh-lanbao-enterprise"),
    (Join-Path $ScriptDir "..\plugins\dsh-lanbao-enterprise"),
    (Join-Path $ScriptDir "..\..\..\plugins\dsh-lanbao-enterprise")
)
foreach ($candidate in $Candidates) {
    if (Test-Path (Join-Path $candidate "package.json")) {
        $PluginsDir = (Resolve-Path (Join-Path $candidate "..")).Path
        break
    }
}
if ([string]::IsNullOrWhiteSpace($PluginsDir)) {
    throw "找不到内置插件目录（dsh-lanbao-brand / dsh-lanbao-enterprise），请确认构建包完整。"
}

# 定位 NSIS 编译器。
if ([string]::IsNullOrWhiteSpace($Makensis)) {
    $NsisCandidates = @(
        (Join-Path $ScriptDir "..\tools\nsis-3.11\makensis.exe"),
        (Join-Path $ScriptDir "..\..\tools\nsis-3.11\makensis.exe"),
        "C:\Program Files (x86)\NSIS\makensis.exe",
        "C:\Program Files\NSIS\makensis.exe"
    )
    foreach ($candidate in $NsisCandidates) {
        if (Test-Path $candidate) { $Makensis = $candidate; break }
    }
    if ([string]::IsNullOrWhiteSpace($Makensis)) {
        $cmd = Get-Command makensis.exe -ErrorAction SilentlyContinue
        if ($cmd) { $Makensis = $cmd.Source }
    }
}
if ([string]::IsNullOrWhiteSpace($Makensis) -or -not (Test-Path $Makensis)) {
    throw "找不到 makensis.exe，请通过 -Makensis 指定，或把 NSIS 解压到构建包的 tools\nsis-3.11 目录。"
}

# 定位官方应用源目录。
if ([string]::IsNullOrWhiteSpace($SourceDir)) {
    $SourceCandidates = @(
        (Join-Path $env:LOCALAPPDATA "Programs\DeepSeek Harness"),
        "C:\Program Files\DeepSeek Harness",
        "C:\Program Files (x86)\DeepSeek Harness"
    )
    foreach ($candidate in $SourceCandidates) {
        if (Test-Path (Join-Path $candidate "resources\app.asar")) { $SourceDir = $candidate; break }
    }
}
$SourceDir = Resolve-FullPath $SourceDir
if ([string]::IsNullOrWhiteSpace($SourceDir) -or -not (Test-Path (Join-Path $SourceDir "resources\app.asar"))) {
    throw "找不到官方 DeepSeek Harness 安装目录，请通过 -SourceDir 指定包含 resources\app.asar 的目录。"
}

$SourceExe = Join-Path $SourceDir "DeepSeek Harness.exe"
if (-not (Test-Path $SourceExe)) {
    throw "源目录缺少 DeepSeek Harness.exe：$SourceDir"
}

if ([string]::IsNullOrWhiteSpace($Version)) { $Version = "0.4.0-rc.1" }

New-Item -ItemType Directory -Force -Path $WorkDir, $OutputDir | Out-Null
$Payload = Join-Path $WorkDir "payload"
$InstallerName = "Lanbao-$Version-win-x64.exe"
$OutExe = Join-Path $OutputDir $InstallerName
$NsiPath = Join-Path $ScriptDir "installer.nsi"
$PatchScript = Join-Path $ScriptDir "patch-windows-app.mjs"
$BlockmapScript = Join-Path $ScriptDir "make-windows-blockmap.mjs"
$StripSignatureScript = Join-Path $ScriptDir "strip-exe-signature.mjs"

function Find-KitAsset([string]$Name) {
    $Candidates = @(
        (Join-Path $ScriptDir "..\assets\$Name"),
        (Join-Path $ScriptDir "assets\$Name"),
        (Join-Path $ScriptDir "..\..\macos\assets\$Name")
    )
    foreach ($candidate in $Candidates) {
        if (Test-Path $candidate) { return (Resolve-Path $candidate).Path }
    }
    return ""
}

$IconPng = Find-KitAsset "icon.png"
$InstallerIcon = Find-KitAsset "lanbao.ico"
$TrayIcon = Find-KitAsset "tray.ico"
$WelcomeBitmap = Find-KitAsset "installer-welcome.bmp"
$HeaderBitmap = Find-KitAsset "installer-header.bmp"
$Rcedit = ""
foreach ($candidate in @(
    (Join-Path $ScriptDir "..\tools\rcedit\rcedit-x64.exe"),
    (Join-Path $ScriptDir "tools\rcedit\rcedit-x64.exe")
)) {
    if (Test-Path $candidate) { $Rcedit = (Resolve-Path $candidate).Path; break }
}

Write-Step "准备应用负载"
if (-not (Test-Path $PatchScript)) { throw "缺少补丁脚本：$PatchScript" }
if (-not (Test-Path $NsiPath)) { throw "缺少 NSIS 脚本：$NsiPath" }
if (-not (Test-Path $BlockmapScript)) { throw "缺少 blockmap 脚本：$BlockmapScript" }
if (-not (Test-Path $StripSignatureScript)) { throw "缺少签名清理脚本：$StripSignatureScript" }
if ([string]::IsNullOrWhiteSpace($InstallerIcon)) { throw "构建包缺少 assets\lanbao.ico" }
if ([string]::IsNullOrWhiteSpace($WelcomeBitmap)) { throw "构建包缺少 assets\installer-welcome.bmp" }
if ([string]::IsNullOrWhiteSpace($HeaderBitmap)) { throw "构建包缺少 assets\installer-header.bmp" }
if ([string]::IsNullOrWhiteSpace($Rcedit)) { throw "构建包缺少 tools\rcedit\rcedit-x64.exe" }

if (Test-Path $Payload) { Remove-Item -Recurse -Force $Payload }
New-Item -ItemType Directory -Force -Path $Payload | Out-Null
& robocopy $SourceDir $Payload /E /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "复制应用负载失败，robocopy 退出码 $LASTEXITCODE" }

# 源目录来自官方安装器时可能带官方卸载器和旧更新配置，先清理。
Get-ChildItem -Path $Payload -Filter "Uninstall*.exe" -ErrorAction SilentlyContinue | Remove-Item -Force
$OldExe = Join-Path $Payload "DeepSeek Harness.exe"
$NewExeName = "Lanbao.exe"
$NewExe = Join-Path $Payload $NewExeName
if ($OldExe -ne $NewExe -and (Test-Path $OldExe)) {
    if (Test-Path $NewExe) { Remove-Item -Force $NewExe }
    Rename-Item -Path $OldExe -NewName $NewExeName
}
if (-not (Test-Path $NewExe)) { throw "应用负载中找不到可执行文件：$NewExe" }

$NodeExe = Join-Path $Payload "resources\runtime\primary-runtime\dependencies\node\bin\node.exe"
if (-not (Test-Path $NodeExe)) { throw "应用负载缺少内置 node.exe：$NodeExe" }

Write-Step "复制内置插件"
$LanbaoPlugins = Join-Path $Payload "resources\lanbao-plugins"
if (Test-Path $LanbaoPlugins) { Remove-Item -Recurse -Force $LanbaoPlugins }
New-Item -ItemType Directory -Force -Path $LanbaoPlugins | Out-Null
foreach ($package in @("dsh-lanbao-brand", "dsh-lanbao-enterprise")) {
    $src = Join-Path $PluginsDir $package
    foreach ($required in @("package.json", "cordis.patch.yml", "lib\index.js")) {
        if (-not (Test-Path (Join-Path $src $required))) {
            throw "插件 $package 缺少 $required，请先在开发机执行 pnpm build。"
        }
    }
    $dst = Join-Path $LanbaoPlugins $package
    $dstLib = Join-Path $dst "lib"
    New-Item -ItemType Directory -Force -Path $dst, $dstLib | Out-Null
    Copy-Item -Force (Join-Path $src "package.json") (Join-Path $dst "package.json")
    Copy-Item -Force (Join-Path $src "cordis.patch.yml") (Join-Path $dst "cordis.patch.yml")
    Copy-Item -Path (Join-Path $src "lib\*") -Destination $dstLib -Recurse -Force
}
$EnterprisePatch = Join-Path $LanbaoPlugins "dsh-lanbao-enterprise\cordis.patch.yml"
$PatchText = [System.IO.File]::ReadAllText($EnterprisePatch, [System.Text.Encoding]::UTF8)
if ($PatchText -notmatch "serverBaseUrl:") {
    $PatchText = $PatchText.TrimEnd() + "`n      config:`n        serverBaseUrl: `"$($ServerBaseUrl.TrimEnd('/'))`"`n"
}
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($EnterprisePatch, $PatchText, $Utf8NoBom)

Write-Step "替换应用图标和更新源配置"
if (-not [string]::IsNullOrWhiteSpace($IconPng)) {
    Copy-Item -Force $IconPng (Join-Path $Payload "resources\icon.png")
}
if (-not [string]::IsNullOrWhiteSpace($TrayIcon)) {
    Copy-Item -Force $TrayIcon (Join-Path $Payload "resources\tray.ico")
}
$FeedText = "provider: generic`nurl: $($FeedUrl.TrimEnd('/'))/`nchannel: stable`nupdaterCacheDirName: '@deepseek-aidsh-desktop-updater'`n"
[System.IO.File]::WriteAllText((Join-Path $Payload "resources\app-update.yml"), $FeedText, $Utf8NoBom)

Write-Step "修改 app.asar 品牌文案与内置插件 profile"
& $NodeExe $PatchScript $Payload $BrandName
if ($LASTEXITCODE -ne 0) { throw "app.asar 补丁失败，退出码 $LASTEXITCODE" }

Write-Step "修改 exe 图标、版本资源并移除旧签名"
$BaseVersion = ($Version -split '-', 2)[0]
$Parts = @($BaseVersion.Split('.') + @('0', '0', '0', '0'))
$ProductFileVersion = ($Parts[0..3] -join '.')
$RcArgs = @(
    $NewExe,
    "--set-icon", $InstallerIcon,
    "--set-version-string", "ProductName", $BrandName,
    "--set-version-string", "CompanyName", "中国建筑第八工程局有限公司",
    "--set-version-string", "FileDescription", "蓝宝企业 AI 客户端",
    "--set-version-string", "LegalCopyright", "Copyright © 2026 中国建筑第八工程局有限公司",
    "--set-version-string", "OriginalFilename", "Lanbao.exe",
    "--set-version-string", "InternalName", "Lanbao",
    "--set-file-version", $ProductFileVersion,
    "--set-product-version", $ProductFileVersion
)
& $Rcedit @RcArgs
if ($LASTEXITCODE -ne 0) { throw "rcedit 修改 exe 资源失败，退出码 $LASTEXITCODE" }
& $NodeExe $StripSignatureScript $NewExe
if ($LASTEXITCODE -ne 0) { throw "移除 exe 旧签名失败，退出码 $LASTEXITCODE" }

Write-Step "生成带品牌界面的 NSIS 安装包"
if (Test-Path $OutExe) { Remove-Item -Force $OutExe }
$NsiArgs = @(
    "/INPUTCHARSET", "UTF8",
    "/DPAYLOAD_DIR=$Payload",
    "/DOUTFILE=$OutExe",
    "/DPRODUCT_VERSION=$Version",
    "/DPRODUCT_FILE_VERSION=$ProductFileVersion",
    "/DINSTALLER_ICON=$InstallerIcon",
    "/DWELCOME_BITMAP=$WelcomeBitmap",
    "/DHEADER_BITMAP=$HeaderBitmap",
    $NsiPath
)
& $Makensis @NsiArgs
if ($LASTEXITCODE -ne 0) { throw "makensis 打包失败，退出码 $LASTEXITCODE" }
if (-not (Test-Path $OutExe)) { throw "安装包未生成：$OutExe" }

Write-Step "生成 Windows 更新 blockmap 与 stable.yml"
& $NodeExe $BlockmapScript $OutExe
if ($LASTEXITCODE -ne 0) { throw "生成 blockmap 失败，退出码 $LASTEXITCODE" }
$BlockmapPath = "${OutExe}.blockmap"
if (-not (Test-Path $BlockmapPath)) { throw "blockmap 未生成：$BlockmapPath" }

$Size = (Get-Item $OutExe).Length
$Hex = (Get-FileHash -Algorithm SHA512 -Path $OutExe).Hash.ToLowerInvariant()
$ShaBytes = New-Object -TypeName 'byte[]' -ArgumentList ([int]($Hex.Length / 2))
for ($i = 0; $i -lt $ShaBytes.Length; $i++) {
    $ShaBytes[$i] = [Convert]::ToByte($Hex.Substring($i * 2, 2), 16)
}
$Sha512Base64 = [Convert]::ToBase64String($ShaBytes)
$ReleaseDate = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
$Yml = @"
version: $Version
files:
  - url: $InstallerName
    sha512: "$Sha512Base64"
    size: $Size
path: $InstallerName
sha512: "$Sha512Base64"
releaseDate: '$ReleaseDate'
"@
[System.IO.File]::WriteAllText((Join-Path $OutputDir "stable.yml"), $Yml + "`n", $Utf8NoBom)

Write-Host "`n构建完成：" -ForegroundColor Green
Write-Host "  安装包：$OutExe ($Size 字节)"
Write-Host "  更新元数据：$(Join-Path $OutputDir 'stable.yml')"
Write-Host "  差异更新块表：$BlockmapPath"
Write-Host "  应用负载目录：$Payload"
Write-Host "  服务端地址：$ServerBaseUrl"
Write-Host "  更新源：$FeedUrl"
