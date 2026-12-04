"""Reconstruit index.html (appli vide, sans aucun plan) à partir du modèle.

Usage (depuis le dossier du projet) :
    python source/build.py
"""
from pathlib import Path

src = Path(__file__).resolve().parent
html = (src / "app_template.html").read_text(encoding="utf-8")
boot = (src / "boot.js").read_text(encoding="utf-8").replace("__EMBEDDED__", "null")
(src.parent / "index.html").write_text(html.replace("__BOOT__", boot), encoding="utf-8")
print("index.html reconstruit (sans plan)")
