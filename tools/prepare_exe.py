#!/usr/bin/env python3
# ساخت دارایی‌های بسته‌بندی ویندوز برای poster_app.py:
# آیکن پنجره (PNG)، آیکن exe (ICO چندسایزی) و فایل متادیتای نسخهٔ PyInstaller.
import os
import re
import sys

from PIL import Image

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_ICON = os.path.join(ROOT_DIR, ".freemilk", "icon.png")
APP_SCRIPT = os.path.join(ROOT_DIR, "poster_app.py")
ICON_SIZES = [16, 24, 32, 48, 64, 128, 256]

VERSION_INFO_TEMPLATE = """# UTF-8
VSVersionInfo(
  ffi=FixedFileInfo(
    filevers={filevers},
    prodvers={prodvers},
    mask=0x3f,
    flags=0x0,
    OS=0x40004,
    fileType=0x1,
    subtype=0x0,
    date=(0, 0)
  ),
  kids=[
    StringFileInfo([
      StringTable(
        '040904B0',
        [StringStruct('CompanyName', 'WatchArchive'),
         StringStruct('FileDescription', 'WatchArchive Poster Manager'),
         StringStruct('FileVersion', '{version}'),
         StringStruct('InternalName', 'WatchArchive-PosterApp'),
         StringStruct('OriginalFilename', 'WatchArchive-PosterApp.exe'),
         StringStruct('ProductName', 'WatchArchive Poster App'),
         StringStruct('ProductVersion', '{version}')])
    ]),
    VarFileInfo([VarStruct('Translation', [1033, 1200])])
  ]
)
"""


def read_version():
    with open(APP_SCRIPT, encoding="utf-8") as handle:
        match = re.search(r'^APP_VERSION = "([^"]+)"', handle.read(), re.MULTILINE)
    if not match:
        raise SystemExit("APP_VERSION در poster_app.py پیدا نشد")
    return match.group(1)


def version_tuple(version):
    parts = [int(part) for part in re.findall(r"\d+", version)[:4]]
    while len(parts) < 4:
        parts.append(0)
    return tuple(parts)


def build_icon(out_dir):
    if not os.path.isfile(SOURCE_ICON):
        raise SystemExit(f"فایل آیکن پروژه پیدا نشد: {SOURCE_ICON}")
    with Image.open(SOURCE_ICON) as source:
        icon = source.convert("RGBA")
    icon.resize((256, 256), Image.LANCZOS).save(os.path.join(out_dir, "poster_app.png"))
    icon.save(
        os.path.join(out_dir, "poster_app.ico"),
        format="ICO",
        sizes=[(size, size) for size in ICON_SIZES],
    )


def build_version_info(out_dir, version):
    numbers = version_tuple(version)
    info = VERSION_INFO_TEMPLATE.format(filevers=numbers, prodvers=numbers, version=version)
    with open(os.path.join(out_dir, "version_info.txt"), "w", encoding="utf-8") as handle:
        handle.write(info)


def main():
    out_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT_DIR, "build-icon")
    os.makedirs(out_dir, exist_ok=True)
    version = read_version()
    build_icon(out_dir)
    build_version_info(out_dir, version)
    print(f"packaging assets ready for v{version} in {out_dir}")


if __name__ == "__main__":
    main()
