"""Module de chargement d'Atlas IA.

Lit `config/atlas.json` et le prompt système, puis prépare les messages
pour l'API OpenAI (Chat Completions). Aucune dépendance externe.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT / "config" / "atlas.json"


def load_config(path: Path | str = CONFIG_PATH) -> dict[str, Any]:
    """Lit le fichier de configuration JSON et le renvoie sous forme de dict."""
    file_path = Path(path)
    with file_path.open(encoding="utf-8") as file:
        return json.load(file)


def load_system_prompt(config: dict[str, Any], root: Path | str = ROOT) -> str:
    """Lit le prompt système dont le chemin est indiqué dans la config."""
    prompt_path = Path(root) / config["system_prompt"]
    return prompt_path.read_text(encoding="utf-8")


def build_messages(
    user_message: str,
    config_path: Path | str = CONFIG_PATH,
) -> list[dict[str, str]]:
    """Construit la liste de messages pour l'API OpenAI.

    Renvoie [message system (prompt Atlas IA), message user].
    """
    config = load_config(config_path)
    system_prompt = load_system_prompt(config)
    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_message},
    ]
