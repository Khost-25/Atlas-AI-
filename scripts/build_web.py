#!/usr/bin/env python3
"""Génère la copie du prompt système utilisée par le Worker.

Le Worker ne peut pas lire `prompts/atlas.system.md` au moment de l'exécution.
Ce script copie le prompt unique vers `web/atlas.system.txt` juste avant le
déploiement. Le fichier généré n'est pas versionné.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "prompts" / "atlas.system.md"
TARGET = ROOT / "web" / "atlas.system.txt"


def main() -> None:
    TARGET.write_text(SOURCE.read_text(encoding="utf-8"), encoding="utf-8")
    print(f"{TARGET.relative_to(ROOT)} <- {SOURCE.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
