#!/usr/bin/env python3
# ساخت بستهٔ تمیز و قابل‌اشتراک WatchArchive:
# فقط فایل‌های اجرایی برنامه و دارایی‌های آفلاین را در یک ZIP قرار می‌دهد و
# فایل‌ها/پوشه‌های توسعه (تست‌ها، ابزارها، گردش‌کارها، مستندات و ...) را حذف می‌کند.
import argparse
import os
import re
import sys
import zipfile

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP_FILES = ("index.html", "core.js", "ui.js", "style.css", "poster_app.py")
DATA_DIR = "data"
EXCLUDED_DATA_DIRS = {"posters", "actor-posters", "__pycache__"}
TOP_LEVEL_DIR = "WatchArchive"


def read_core_version(root_dir=ROOT_DIR):
    core_path = os.path.join(root_dir, "core.js")
    if not os.path.isfile(core_path):
        raise SystemExit(f"فایل core.js پیدا نشد: {core_path}")
    with open(core_path, encoding="utf-8") as handle:
        match = re.search(r"const APP_VERSION = '([^']+)'", handle.read())
    if not match:
        raise SystemExit("APP_VERSION در core.js پیدا نشد")
    return match.group(1)


def list_clean_files(root_dir=ROOT_DIR):
    entries = []
    for name in APP_FILES:
        full_path = os.path.join(root_dir, name)
        if not os.path.isfile(full_path):
            raise SystemExit(f"فایل ضروری برنامه پیدا نشد: {name}")
        entries.append((full_path, name))

    data_root = os.path.join(root_dir, DATA_DIR)
    if not os.path.isdir(data_root):
        raise SystemExit(f"پوشهٔ دارایی‌های برنامه پیدا نشد: {DATA_DIR}")
    for current, dirs, files in os.walk(data_root):
        rel_current = os.path.relpath(current, root_dir).replace(os.sep, "/")
        dirs[:] = sorted(
            d for d in dirs
            if not (rel_current == DATA_DIR and d in EXCLUDED_DATA_DIRS)
            and not d.startswith(".")
            and d != "__pycache__"
        )
        for filename in sorted(files):
            if filename.startswith("."):
                continue
            full_path = os.path.join(current, filename)
            rel_path = os.path.relpath(full_path, root_dir).replace(os.sep, "/")
            entries.append((full_path, rel_path))
    return entries


def build_clean_package(output_path, root_dir=ROOT_DIR, top_level=TOP_LEVEL_DIR):
    files = list_clean_files(root_dir)
    parent = os.path.dirname(os.path.abspath(output_path))
    os.makedirs(parent, exist_ok=True)
    with zipfile.ZipFile(output_path, "w", zipfile.ZIP_DEFLATED) as archive:
        for full_path, rel_path in files:
            archive.write(full_path, f"{top_level}/{rel_path}")
    return output_path, files


def default_output_path(root_dir=ROOT_DIR, output_dir=None):
    version = read_core_version(root_dir)
    target_dir = output_dir or os.path.join(root_dir, "dist")
    return os.path.join(target_dir, f"WatchArchive-v{version}-clean.zip")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Build a clean WatchArchive release package")
    parser.add_argument("--root", default=ROOT_DIR, help="Repository root")
    parser.add_argument("--output", default="", help="Exact path for the clean ZIP")
    parser.add_argument("--output-dir", default="", help="Directory for the default ZIP name")
    args = parser.parse_args(argv)
    output_path = args.output or default_output_path(args.root, args.output_dir or None)
    path, files = build_clean_package(output_path, args.root)
    print(path)
    print(f"clean package: {len(files)} files, {os.path.getsize(path)} bytes", file=sys.stderr)


if __name__ == "__main__":
    main()
