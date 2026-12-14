#!/usr/bin/env python3
"""把本机生成的 mac 更新文件上传到 ai-center/lanbao-updates。

用法：
    S3_ENDPOINT_URL=... S3_BUCKET=ai-center S3_ACCESS_KEY=... S3_SECRET_KEY=... \
    python upload-mac-update-feed.py <feed 目录>

上传顺序：先传 DMG / zip，最后传 stable-mac.yml，避免客户端看到半成品。
对象统一使用 public-read ACL，配合 Ingress 的匿名读取。
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import boto3
from botocore.config import Config


PREFIX = "lanbao-updates/mac-arm64/"
ZIP_SUFFIX = ".zip"
DMG_SUFFIX = ".dmg"
YML_NAME = "stable-mac.yml"


def content_type(path: Path) -> str:
    if path.name == YML_NAME:
        return "application/x-yaml"
    if path.suffix == ZIP_SUFFIX:
        return "application/zip"
    if path.suffix == DMG_SUFFIX:
        return "application/x-apple-diskimage"
    return "application/octet-stream"


def main() -> int:
    if len(sys.argv) != 2:
        print("用法：python upload-mac-update-feed.py <feed 目录>", file=sys.stderr)
        return 2
    feed = Path(sys.argv[1]).resolve()
    metadata = feed / YML_NAME
    if not metadata.is_file():
        print(f"缺少 {metadata}", file=sys.stderr)
        return 2

    zip_files = sorted(feed.glob("*.zip"))
    dmg_files = sorted(feed.glob("*.dmg"))
    if len(zip_files) == 0:
        print("feed 目录里没有 zip", file=sys.stderr)
        return 2

    client = boto3.client(
        "s3",
        endpoint_url=os.environ.get("S3_ENDPOINT_URL", "http://10.8.65.7:8060"),
        aws_access_key_id=os.environ.get("S3_ACCESS_KEY"),
        aws_secret_access_key=os.environ.get("S3_SECRET_KEY"),
        region_name=os.environ.get("S3_REGION", "us-east-1"),
        config=Config(s3={"addressing_style": "path"}, connect_timeout=10, read_timeout=120),
    )
    bucket = os.environ.get("S3_BUCKET", "ai-center")

    # 元数据最后传；DMG、zip 先完整落盘。
    for path in [*dmg_files, *zip_files, metadata]:
        if path.suffix == ".blockmap":
            continue
        key = PREFIX + path.name
        extra = {
            "ACL": "public-read",
            "ContentType": content_type(path),
            "CacheControl": "no-cache" if path.name == YML_NAME else "public, max-age=31536000, immutable",
        }
        print(f"upload s3://{bucket}/{key} ({path.stat().st_size} bytes)")
        client.upload_file(str(path), bucket, key, ExtraArgs=extra)

    print(f"done: https://agent.cscec8b.com.cn/lanbao-updates/mac-arm64/{YML_NAME}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())