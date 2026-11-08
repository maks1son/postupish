#!/usr/bin/env python3
"""Собрать конкурсное досье из проверенных материалов и истории Git."""
import argparse
import filecmp
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "konkurs"
OUTPUT = ROOT / ".local" / "konkurs" / "Поступишь.md"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def render():
    files = [DOCS / name for name in ("PASPORT.md", "BIZNES.md", "SKRINSHOTY.md", "PODACHA.md")]
    stages = sorted((DOCS / "etapy").glob("*.md"), reverse=True)
    read = lambda path: path.read_text(encoding="utf-8").strip()
    parts = [read(path) for path in files]
    parts += ["# Дневник проекта\n\n" + "\n\n".join(map(read, stages))]
    head = git("rev-parse", "HEAD")
    commits = git("log", "-12", "--format=- %as — `%h`", head)
    parts += [
        "# Версия материалов\n\n"
        f"Вершина локальной ветки: `{head}`. Она может отличаться от публичного релиза. "
        "Материалы паспорта и дневника берутся с диска.\n\n"
        f"Последние коммиты для сверки:\n\n{commits}"
    ]
    content = "\n\n---\n\n".join(parts) + "\n"
    media = OUTPUT.parent / "media"
    media.mkdir(parents=True, exist_ok=True)
    for source in sorted((DOCS / "media").iterdir()):
        if source.suffix not in {".png", ".svg"}:
            continue
        target = media / source.name
        if not target.exists() or not filecmp.cmp(source, target, shallow=False):
            shutil.copy2(source, target)
    if OUTPUT.exists() and OUTPUT.read_text(encoding="utf-8") == content:
        return
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        dir=OUTPUT.parent, mode="w", encoding="utf-8", delete=False
    ) as temp:
        temp.write(content)
    Path(temp.name).replace(OUTPUT)
    print(OUTPUT, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--watch", action="store_true", help="обновлять при изменениях")
    watch = parser.parse_args().watch
    try:
        while True:
            try:
                render()
            except FileNotFoundError:
                if not watch:
                    raise
            if not watch:
                break
            time.sleep(2)
    except KeyboardInterrupt:
        pass
