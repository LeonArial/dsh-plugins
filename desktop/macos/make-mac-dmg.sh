#!/bin/bash
# 从已签名、已公证的 .app 生成用户首装用的 DMG。
#
# DMG 里放应用和「应用程序」快捷方式；用户打开后把蓝宝拖进去即可。
# 自动更新仍然使用 make-mac-update-feed.mjs 生成的 zip，不要用 DMG 替换更新 feed。
#
# 用法：
#   ./desktop/macos/make-mac-dmg.sh <蓝宝.app> <输出.dmg>
#
# 环境变量：
#   VOLUME_NAME       磁盘映像名称，默认取 .app 文件名
#   SIGN_IDENTITY     codesign 身份；设置后给 DMG 本身签名
#   NOTARY_PROFILE    notarytool 钥匙串凭据名；设置后提交公证并 staple
set -euo pipefail

APP_INPUT=${1:?用法：make-mac-dmg.sh <蓝宝.app> <输出.dmg>}
OUTPUT_INPUT=${2:?用法：make-mac-dmg.sh <蓝宝.app> <输出.dmg>}
[ -d "$APP_INPUT" ] || { echo "找不到应用：$APP_INPUT" >&2; exit 1; }

APP=$(cd "$(dirname "$APP_INPUT")" && pwd)/$(basename "$APP_INPUT")
mkdir -p "$(dirname "$OUTPUT_INPUT")"
OUTPUT=$(cd "$(dirname "$OUTPUT_INPUT")" && pwd)/$(basename "$OUTPUT_INPUT")
APP_NAME=$(basename "$APP" .app)
VOLUME_NAME=${VOLUME_NAME:-$APP_NAME}
SIGN_IDENTITY=${SIGN_IDENTITY:-}
NOTARY_PROFILE=${NOTARY_PROFILE:-}

STAGE=$(mktemp -d "${TMPDIR:-/tmp}/lanbao-dmg.XXXXXX")
trap 'rm -rf "$STAGE"' EXIT

echo "准备 DMG 内容：$APP"
ditto "$APP" "$STAGE/$APP_NAME.app"
ln -s /Applications "$STAGE/Applications"

echo "生成 DMG：$OUTPUT"
hdiutil create \
  -volname "$VOLUME_NAME" \
  -srcfolder "$STAGE" \
  -ov \
  -format UDZO \
  "$OUTPUT" >/dev/null

if [ -n "$SIGN_IDENTITY" ]; then
  echo "签名 DMG：$SIGN_IDENTITY"
  codesign --force --sign "$SIGN_IDENTITY" --timestamp "$OUTPUT"
  codesign --verify --verbose=2 "$OUTPUT"
else
  echo "警告：未设置 SIGN_IDENTITY，DMG 本身没有签名；应用签名仍然有效。" >&2
fi

if [ -n "$NOTARY_PROFILE" ]; then
  echo "提交 DMG 公证：$NOTARY_PROFILE"
  xcrun notarytool submit "$OUTPUT" --keychain-profile "$NOTARY_PROFILE" --wait
  xcrun stapler staple "$OUTPUT"
  xcrun stapler validate "$OUTPUT"
elif [ -n "$SIGN_IDENTITY" ]; then
  echo "警告：DMG 已签名但未设置 NOTARY_PROFILE，跳过 DMG 公证。" >&2
fi

echo "完成：$OUTPUT"