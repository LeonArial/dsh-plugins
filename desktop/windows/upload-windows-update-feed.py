#!/usr/bin/env python3
"""把 Windows 安装包和更新元数据上传到 ai-center/lanbao-updates/win-x64。

用法：
    S3_ENDPOINT_URL=... S3_BUCKET=ai-center S3_ACCESS_KEY=... S3_SECRET_KEY=... \
    python upload-windows-update-feed.py <输出目录>

上传顺序：先传 .exe / .blockmap，最后传 stable.yml，避免客户端看到半成品。
对象使用 public-read，配合现有的 /lanbao-updates Ingress 匿名读取。
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import boto3
from botocore.config import Config


PREFIX = "lanbao-updates/win-x64/"
YML_NAME = "stable.yml"


def content_type(path: Path) -> str:
    if path.name == YML_NAME:
        return "application/x-yaml"
    if path.suffix == ".exe":
        return "application/vnd.microsoft.portable-executable"
    return "application/octet-stream"


def main() -> int:
    if len(sys.argv) != 2:
        print("用法：python upload-windows-update-feed.py <输出目录>", file=sys.stderr)
        return 2
    feed = Path(sys.argv[1]).resolve()
    metadata = feed / YML_NAME
    if not metadata.is_file():
        print(f"缺少 {metadata}", file=sys.stderr)
        return 2
    exes = sorted(feed.glob("*.exe"))
    if len(exes) == 0:
        print("输出目录里没有 .exe", file=sys.stderr)
        return 2

    client = boto3.client(
        "s3",
        endpoint_url=os.environ.get("S3_ENDPOINT_URL", "http://10.8.65.7:8060"),
        aws_access_key_id=os.environ.get("S3_ACCESS_KEY"),
        aws_secret_access_key=os.environ.get("S3_SECRET_KEY"),
        region_name=os.environ.get("S3_REGION", "us-east-1"),
        config=Config(s3={"addressing_style": "path"}, connect_timeout=10, read_timeout=180),
    )
    bucket = os.environ.get("S3_BUCKET", "ai-center")

    blockmaps = sorted(feed.glob("*.blockmap"))
    for path in [*exes, *blockmaps, metadata]:
        key = PREFIX + path.name
        extra = {
            "ACL": "public-read",
            "ContentType": content_type(path),
            # 首版允许同版本覆盖测试，先不做长期缓存。
            "CacheControl": "no-cache",
        }
        print(f"upload s3://{bucket}/{key} ({path.stat().st_size} bytes)")
        client.upload_file(str(path), bucket, key, ExtraArgs=extra)

    print(f"done: https://agent.cscec8b.com.cn/lanbao-updates/win-x64/{YML_NAME}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
