#!/bin/bash
# 把已打包的 dsh 客户端复制一份并换成蓝宝品牌。
#
# 只改应用外壳的打包元数据，不碰 dsh 源码，也不改上游仓库：
#   - 应用包、主可执行文件、Contents/Frameworks 下的 Helper 子进程统一改名
#   - Info.plist 的 CFBundleName / CFBundleDisplayName / CFBundleExecutable
#   - Dock、访达和「关于」面板使用的图标（icon.icns、icon.png）
#   - 默认用 ad-hoc 签名；设置 SIGN_IDENTITY 可换成企业 Developer ID
#
# 用法：
#   ./desktop/macos/rebrand-macos-app.sh [源 .app 路径] [输出目录]
#
# 环境变量：
#   BRAND_NAME        品牌名，默认「蓝宝」
#   ICON_PNG          1024×1024 的图标源文件，默认 desktop/macos/assets/app-icon.png
#   UPDATE_FEED_URL   品牌更新源目录（含 stable-mac.yml 和 zip）；
#                     设置后改写 app-update.yml，不再使用 DeepSeek 的更新源
#   DISABLE_OFFICIAL_UPDATES
#                     设为 1 时移除 app-update.yml 并停用内置更新检查；
#                     没有 Apple Developer ID、改用 MDM/手动分发时使用
#   LANBAO_SERVER_BASE_URL
#                     内置企业插件连接的服务端地址，默认生产环境
#                     https://agent.cscec8b.com.cn/lanbao-harness；
#                     构建测试外壳时设为 https://agent-test.cscec8b.com.cn/lanbao-harness
#   SIGN_IDENTITY     codesign 身份，默认 -（ad-hoc）；正式自更新必须用同一
#                     Developer ID 身份签名，否则 Squirrel.Mac 会拒绝更新
#   NOTARY_PROFILE    notarytool 的钥匙串凭据名；设置后自动提交公证并 staple
#
# 注意：
#   - 输出是一次独立拷贝，不会改动 /Applications 下的原应用。
#   - ad-hoc 签名未公证，Gatekeeper 会提示无法验证开发者；
#     内部使用可以在「系统设置 → 隐私与安全性」放行，或用企业证书重新签名并公证。
#   - 未设置 UPDATE_FEED_URL 时 app-update.yml 仍指向 DeepSeek；正式分发前必须设置。
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
REPO_ROOT=$(cd "$ROOT/../.." && pwd)
SOURCE_APP=${1:-/Applications/DeepSeek Harness.app}
# 不能默认放进插件包内部：dsh 启动时会扫描被 profile link 的插件目录，
# 1GB 的 .app 放在里面会让 Host 启动卡住，网页服务不会监听端口。
DEFAULT_OUTPUT_DIR="$(cd "$REPO_ROOT/.." && pwd)/dist"
OUTPUT_DIR=${2:-"$DEFAULT_OUTPUT_DIR"}
BRAND_NAME=${BRAND_NAME:-蓝宝}
ICON_PNG=${ICON_PNG:-"$ROOT/assets/app-icon.png"}
UPDATE_FEED_URL=${UPDATE_FEED_URL:-}
DISABLE_OFFICIAL_UPDATES=${DISABLE_OFFICIAL_UPDATES:-0}
LANBAO_SERVER_BASE_URL=${LANBAO_SERVER_BASE_URL:-https://agent.cscec8b.com.cn/lanbao-harness}
SIGN_IDENTITY=${SIGN_IDENTITY:--}
NOTARY_PROFILE=${NOTARY_PROFILE:-}
UPDATE_MODE=official
if [ -n "$UPDATE_FEED_URL" ]; then
  UPDATE_MODE=feed
elif [ "$DISABLE_OFFICIAL_UPDATES" = "1" ]; then
  UPDATE_MODE=disabled
fi

fail() {
  echo "失败：$*" >&2
  exit 1
}

[ -d "$SOURCE_APP" ] || fail "找不到源应用：$SOURCE_APP"
[ -f "$ICON_PNG" ] || fail "找不到图标文件：$ICON_PNG"
case "$BRAND_NAME" in
  */* | *:* | .*) fail "品牌名不能包含 / 或 :，也不能以点开头：$BRAND_NAME" ;;
esac
case "$LANBAO_SERVER_BASE_URL" in
  http://* | https://*) ;;
  *) fail "LANBAO_SERVER_BASE_URL 必须是 http(s) 地址：$LANBAO_SERVER_BASE_URL" ;;
esac

SOURCE_APP=$(cd "$SOURCE_APP" && pwd)
mkdir -p "$OUTPUT_DIR"
OUTPUT_DIR=$(cd "$OUTPUT_DIR" && pwd)
[ "$OUTPUT_DIR" != "$(dirname "$SOURCE_APP")" ] || fail "输出目录不能是源应用所在目录"

# 输出目录如果落在某个插件包内部，dsh 启动扫描该包时会卡住 Web Host。
PLUGINS_ROOT=$REPO_ROOT
case "$OUTPUT_DIR" in
  "$PLUGINS_ROOT"/*)
    relative=${OUTPUT_DIR#"$PLUGINS_ROOT"/}
    first=${relative%%/*}
    if [ -f "$PLUGINS_ROOT/$first/package.json" ]; then
      fail "输出目录不能放在插件包 $first 内；请换到插件仓库外的目录，例如 $DEFAULT_OUTPUT_DIR"
    fi
    ;;
esac

TARGET_APP="$OUTPUT_DIR/$BRAND_NAME.app"
if [ -e "$TARGET_APP" ]; then
  fail "目标已存在：${TARGET_APP}（先删除或换一个输出目录）"
fi

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "复制应用：$SOURCE_APP → $TARGET_APP"
# ditto 保留资源分支、扩展属性和可执行位，适合复制 .app。
ditto "$SOURCE_APP" "$TARGET_APP"

MAIN_INFO="$TARGET_APP/Contents/Info.plist"
OLD_NAME=$(plutil -extract CFBundleName raw "$MAIN_INFO")
OLD_EXEC=$(plutil -extract CFBundleExecutable raw "$MAIN_INFO")
[ -n "$OLD_NAME" ] || fail "源应用没有 CFBundleName"
[ -n "$OLD_EXEC" ] || fail "源应用没有 CFBundleExecutable"

plist_set() {
  local file=$1 key=$2 value=$3
  if /usr/libexec/PlistBuddy -c "Print :$key" "$file" >/dev/null 2>&1; then
    /usr/libexec/PlistBuddy -c "Set :$key $value" "$file"
  else
    /usr/libexec/PlistBuddy -c "Add :$key string $value" "$file"
  fi
}

# 先保存每个包自己的 entitlements，改完 plist 之后签名要用。
codesign -d --entitlements :- "$TARGET_APP" 2>/dev/null >"$TMP/main.entitlements" || true

echo "改名主程序：$OLD_EXEC → $BRAND_NAME"
if [ "$OLD_EXEC" != "$BRAND_NAME" ]; then
  mv "$TARGET_APP/Contents/MacOS/$OLD_EXEC" "$TARGET_APP/Contents/MacOS/$BRAND_NAME"
fi
plist_set "$MAIN_INFO" CFBundleName "$BRAND_NAME"
plist_set "$MAIN_INFO" CFBundleDisplayName "$BRAND_NAME"
plist_set "$MAIN_INFO" CFBundleExecutable "$BRAND_NAME"
if /usr/libexec/PlistBuddy -c "Print :CFBundleURLTypes:0:CFBundleURLName" "$MAIN_INFO" >/dev/null 2>&1; then
  /usr/libexec/PlistBuddy -c "Set :CFBundleURLTypes:0:CFBundleURLName $BRAND_NAME" "$MAIN_INFO"
fi
# 麦克风权限提示里会出现这句，顺手把产品名换掉。
if /usr/libexec/PlistBuddy -c "Print :NSMicrophoneUsageDescription" "$MAIN_INFO" >/dev/null 2>&1; then
  plist_set "$MAIN_INFO" NSMicrophoneUsageDescription "$BRAND_NAME 使用麦克风把语音转成文字草稿。"
fi

# Helper 子进程的路径由 Electron 按主包 CFBundleName 拼接：
# <Frameworks>/<CFBundleName> Helper (Renderer).app/Contents/MacOS/<同名可执行文件>。
# 所以目录、可执行文件和 Helper 自己的 plist 必须一起改。
shopt -s nullglob
for helper in "$TARGET_APP/Contents/Frameworks/$OLD_NAME Helper"*.app; do
  helper_base=$(basename "$helper")
  suffix=${helper_base#"$OLD_NAME"}
  new_base="$BRAND_NAME$suffix"
  helper_info="$helper/Contents/Info.plist"
  helper_exec=$(plutil -extract CFBundleExecutable raw "$helper_info")

  codesign -d --entitlements :- "$helper" 2>/dev/null >"$TMP/$new_base.entitlements" || true

  echo "改名 Helper：$helper_base → $new_base"
  if [ "$helper_exec" != "${BRAND_NAME}${helper_exec#"$OLD_NAME"}" ]; then
    new_exec="${BRAND_NAME}${helper_exec#"$OLD_NAME"}"
    mv "$helper/Contents/MacOS/$helper_exec" "$helper/Contents/MacOS/$new_exec"
    plist_set "$helper_info" CFBundleExecutable "$new_exec"
  fi
  plist_set "$helper_info" CFBundleName "${new_base%.app}"
  plist_set "$helper_info" CFBundleDisplayName "${new_base%.app}"
  mv "$helper" "$(dirname "$helper")/$new_base"
done
shopt -u nullglob

echo "生成图标"
ICONSET="$TMP/icon.iconset"
mkdir -p "$ICONSET"
for size in 16 32 128 256 512; do
  sips -z "$size" "$size" "$ICON_PNG" --out "$ICONSET/icon_${size}x${size}.png" >/dev/null
  double=$((size * 2))
  sips -z "$double" "$double" "$ICON_PNG" --out "$ICONSET/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$TARGET_APP/Contents/Resources/icon.icns"
# 「关于」面板和部分原生提示读的是 Resources/icon.png。
sips -z 512 512 "$ICON_PNG" --out "$TARGET_APP/Contents/Resources/icon.png" >/dev/null

echo "替换应用菜单与关于文案，禁用官方欢迎窗"
NODE_AVAILABLE=0
if command -v node >/dev/null 2>&1; then NODE_AVAILABLE=1; fi
if [ "$NODE_AVAILABLE" = "1" ]; then
  patch_args=("$TARGET_APP/Contents/Resources/app.asar" "$BRAND_NAME")
  if [ "$UPDATE_MODE" = "disabled" ]; then patch_args+=(disable-updates); fi
  node "$ROOT/patch-asar-branding.mjs" "${patch_args[@]}"
else
  echo "警告：未找到 node，跳过 app.asar 文案替换、欢迎窗禁用和更新器禁用" >&2
fi

if [ "$UPDATE_MODE" = "feed" ]; then
  echo "更新源：$UPDATE_FEED_URL"
  cat > "$TARGET_APP/Contents/Resources/app-update.yml" <<EOF
provider: generic
url: ${UPDATE_FEED_URL%/}/
channel: stable
updaterCacheDirName: '@deepseek-aidsh-desktop-updater'
EOF
elif [ "$UPDATE_MODE" = "disabled" ] && [ "$NODE_AVAILABLE" = "1" ]; then
  # enabled() 检查这个文件；移除后内置更新检查返回 idle，不再访问官方源。
  rm -f "$TARGET_APP/Contents/Resources/app-update.yml"
  echo "已禁用内置更新检查"
else
  echo "警告：未设置 UPDATE_FEED_URL 且未禁用官方更新，仍指向 DeepSeek 官方更新源" >&2
fi

echo "打包蓝宝插件"
PLUGIN_DEST="$TARGET_APP/Contents/Resources/lanbao-plugins"
mkdir -p "$PLUGIN_DEST"
for package in dsh-lanbao-brand dsh-lanbao-enterprise; do
  plugin_src="$REPO_ROOT/$package"
  [ -f "$plugin_src/lib/index.js" ] || fail "插件未构建：$plugin_src/lib/index.js"
  [ -f "$plugin_src/cordis.patch.yml" ] || fail "插件缺少 cordis.patch.yml：$plugin_src"
  rm -rf "$PLUGIN_DEST/$package"
  mkdir -p "$PLUGIN_DEST/$package"
  cp "$plugin_src/package.json" "$PLUGIN_DEST/$package/package.json"
  cp -R "$plugin_src/lib" "$PLUGIN_DEST/$package/lib"
  cp "$plugin_src/cordis.patch.yml" "$PLUGIN_DEST/$package/cordis.patch.yml"
done

# 外壳内置的企业插件按目标环境写入服务端地址；插件源码里的默认值仍是测试地址，
# 避免开发环境直接运行时连到生产。
echo "内置插件服务端地址：$LANBAO_SERVER_BASE_URL"
python3 - "$PLUGIN_DEST/dsh-lanbao-enterprise/cordis.patch.yml" "$LANBAO_SERVER_BASE_URL" <<'PY'
import json
import sys

path, base = sys.argv[1], sys.argv[2].rstrip('/')
text = open(path, encoding='utf-8').read()
needle = '      name: dsh-lanbao-enterprise'
if needle not in text:
    raise SystemExit(f'插件补丁缺少企业插件行：{path}')
if 'serverBaseUrl' in text:
    raise SystemExit(f'插件补丁已配置 serverBaseUrl：{path}')
text = text.replace(
    needle,
    needle + '\n      config:\n        serverBaseUrl: ' + json.dumps(base),
    1,
)
with open(path, 'w', encoding='utf-8') as f:
    f.write(text)
PY

echo "重新签名（${SIGN_IDENTITY}）"
# 扩展属性里的 Finder 信息会让 codesign 拒绝签名。
xattr -cr "$TARGET_APP"
sign_bundle() {
  local bundle=$1 entitlements=$2
  local args=(--force --sign "$SIGN_IDENTITY" --options runtime)
  if [ "$SIGN_IDENTITY" != "-" ]; then args+=(--timestamp); fi
  if [ -s "$entitlements" ]; then args+=(--entitlements "$entitlements"); fi
  codesign "${args[@]}" "$bundle"
}
for helper in "$TARGET_APP/Contents/Frameworks/$BRAND_NAME Helper"*.app; do
  helper_base=$(basename "$helper")
  sign_bundle "$helper" "$TMP/$helper_base.entitlements"
done
sign_bundle "$TARGET_APP" "$TMP/main.entitlements"

echo "校验签名"
codesign --verify --deep --strict --verbose=2 "$TARGET_APP"

if [ "$SIGN_IDENTITY" != "-" ] && [ -n "$NOTARY_PROFILE" ]; then
  echo "提交 Apple 公证（${NOTARY_PROFILE}）"
  NOTARY_ZIP="$TMP/notarize.zip"
  ditto -c -k --keepParent "$TARGET_APP" "$NOTARY_ZIP"
  xcrun notarytool submit "$NOTARY_ZIP" --keychain-profile "$NOTARY_PROFILE" --wait
  xcrun stapler staple "$TARGET_APP"
  xcrun stapler validate "$TARGET_APP"
  codesign --verify --deep --strict "$TARGET_APP"
elif [ "$SIGN_IDENTITY" != "-" ]; then
  echo "警告：已签名但未设置 NOTARY_PROFILE，跳过公证" >&2
fi

echo
echo "完成：$TARGET_APP"
echo "原应用未被修改。启动前请先完全退出正在运行的 dsh 客户端（同一份 userData 只能跑一个实例）。"
echo "不要把生成的 .app 放进插件包目录：dsh 启动时会扫描 profile link 的插件目录，放在里面会让 Host 启动卡住。"
if [ "$SIGN_IDENTITY" = "-" ]; then
  echo "该副本是 ad-hoc 签名，未公证；跨机器分发时 Gatekeeper 会提示无法验证开发者，Squirrel.Mac 也不会接受它作为自更新目标。"
elif [ -n "$NOTARY_PROFILE" ]; then
  echo "已用 $SIGN_IDENTITY 签名并完成 Apple 公证。"
else
  echo "已用 $SIGN_IDENTITY 签名；未设置 NOTARY_PROFILE，尚未公证。"
fi
if [ "$UPDATE_MODE" = "official" ]; then
  echo "警告：更新源仍是 DeepSeek 官方地址。"
elif [ "$UPDATE_MODE" = "disabled" ]; then
  echo "内置更新已禁用；新版本需要通过 MDM、内部下载页或手动安装包分发。"
fi