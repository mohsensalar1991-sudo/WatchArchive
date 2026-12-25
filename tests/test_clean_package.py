#!/usr/bin/env python3
# Behavioral tests for tools/build_clean_package.py.
import importlib.util
import os
import tempfile
import unittest
import zipfile

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPT_PATH = os.path.join(ROOT_DIR, "tools", "build_clean_package.py")
spec = importlib.util.spec_from_file_location("build_clean_package", SCRIPT_PATH)
build_clean_package = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build_clean_package)


class CleanPackageTests(unittest.TestCase):
    def test_repo_package_contains_only_runtime_files(self):
        version = build_clean_package.read_core_version(ROOT_DIR)
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, f"WatchArchive-v{version}-clean.zip")
            path, files = build_clean_package.build_clean_package(out, ROOT_DIR)
            self.assertEqual(path, out)
            self.assertTrue(os.path.isfile(out))
            self.assertTrue(files)
            with zipfile.ZipFile(out) as archive:
                names = set(archive.namelist())
            required = {
                "WatchArchive/index.html",
                "WatchArchive/core.js",
                "WatchArchive/ui.js",
                "WatchArchive/style.css",
                "WatchArchive/poster_app.py",
                "WatchArchive/data/libs/dexie.js",
                "WatchArchive/data/css/fontawesome.css",
                "WatchArchive/data/css/vazirmatn.css",
            }
            for name in required:
                self.assertIn(name, names)
            for name in names:
                self.assertTrue(name.startswith("WatchArchive/"), name)
                rel = name[len("WatchArchive/"):]
                self.assertFalse(rel.startswith(".github/"), name)
                self.assertFalse(rel.startswith("tests/"), name)
                self.assertFalse(rel.startswith("tools/"), name)
                self.assertFalse(rel.startswith(".freemilk/"), name)
                self.assertFalse(rel.startswith("data/posters/"), name)
                self.assertFalse(rel.startswith("data/actor-posters/"), name)
                self.assertNotIn(rel, {
                    "README.md", "CHANGELOG.md", "manifesto.md",
                    "regression-checklist.md", ".gitignore", "AGENTS.md",
                    "DEVELOPMENT_WORKFLOW.md",
                })
            top_level = {name.split("/")[1] for name in names if name.count("/") >= 1}
            self.assertEqual(top_level, {"index.html", "core.js", "ui.js", "style.css", "poster_app.py", "data"})
            with zipfile.ZipFile(out) as archive:
                with open(os.path.join(ROOT_DIR, "index.html"), "rb") as handle:
                    self.assertEqual(archive.read("WatchArchive/index.html"), handle.read())

    def test_synthetic_root_excludes_dev_files_and_local_posters(self):
        with tempfile.TemporaryDirectory() as tmp:
            for rel, content in {
                "index.html": "<html>ok</html>",
                "core.js": "const APP_VERSION = '9.9.9';\n",
                "ui.js": "// ui\n",
                "style.css": "/* css */\n",
                "poster_app.py": "# app\n",
                "data/css/app.css": "body{}",
                "data/libs/dexie.js": "// dexie",
                "data/posters/local.jpg": "jpg",
                "data/actor-posters/profiles/a.jpg": "jpg",
                "data/notes.txt": "runtime asset",
                "tests/t.py": "test",
                "tools/x.py": "tool",
                ".github/workflows/ci.yml": "ci",
                ".freemilk/icon.png": "icon",
                "README.md": "docs",
                "CHANGELOG.md": "docs",
                "manifesto.md": "docs",
                "regression-checklist.md": "docs",
                ".gitignore": "dist/",
            }.items():
                full = os.path.join(tmp, rel)
                os.makedirs(os.path.dirname(full), exist_ok=True)
                with open(full, "w", encoding="utf-8") as handle:
                    handle.write(content)
            out = os.path.join(tmp, "out", "clean.zip")
            build_clean_package.build_clean_package(out, tmp)
            with zipfile.ZipFile(out) as archive:
                names = set(archive.namelist())
            self.assertEqual(names, {
                "WatchArchive/index.html",
                "WatchArchive/core.js",
                "WatchArchive/ui.js",
                "WatchArchive/style.css",
                "WatchArchive/poster_app.py",
                "WatchArchive/data/css/app.css",
                "WatchArchive/data/libs/dexie.js",
                "WatchArchive/data/notes.txt",
            })

    def test_default_output_uses_core_version(self):
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = os.path.join(tmp, "dist")
            expected = build_clean_package.default_output_path(ROOT_DIR, out_dir)
            self.assertTrue(expected.endswith(f"WatchArchive-v{build_clean_package.read_core_version(ROOT_DIR)}-clean.zip"))
            path, _ = build_clean_package.build_clean_package(expected, ROOT_DIR)
            self.assertEqual(path, expected)
            self.assertTrue(os.path.isfile(expected))

    def test_missing_required_file_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            with open(os.path.join(tmp, "core.js"), "w", encoding="utf-8") as handle:
                handle.write("const APP_VERSION = '1.0.0';\n")
            with self.assertRaises(SystemExit):
                build_clean_package.list_clean_files(tmp)


if __name__ == "__main__":
    unittest.main()
