"""Exemple : envoyer un message à Atlas IA via l'API OpenAI.

La clé API est lue dans la variable d'environnement OPENAI_API_KEY.
Elle n'est jamais écrite dans un fichier ni affichée.

Usage :
    OPENAI_API_KEY=sk-... python examples/chat.py "Bonjour, qui es-tu ?"
    OPENAI_API_KEY=sk-... python examples/chat.py          # mode interactif
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from openai import OpenAI  # noqa: E402

from src.atlas_loader import build_messages  # noqa: E402

DEFAULT_MODEL = "gpt-4o-mini"


def ask(client: OpenAI, model: str, message: str) -> str:
    """Envoie un message à OpenAI avec le prompt système d'Atlas IA."""
    response = client.chat.completions.create(
        model=model,
        messages=build_messages(message),
    )
    return response.choices[0].message.content or ""


def main() -> int:
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        print(
            "Erreur : la variable d'environnement OPENAI_API_KEY n'est pas définie.",
            file=sys.stderr,
        )
        return 1

    model = os.environ.get("ATLAS_MODEL", DEFAULT_MODEL)
    client = OpenAI(api_key=api_key)

    if len(sys.argv) > 1:
        message = " ".join(sys.argv[1:]).strip()
        if not message:
            print("Erreur : message vide.", file=sys.stderr)
            return 1
        print(ask(client, model, message))
        return 0

    print("Atlas IA — mode interactif. Tapez 'exit' pour quitter.")
    while True:
        try:
            message = input("Vous : ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            return 0
        if message.lower() in {"exit", "quit"}:
            return 0
        if not message:
            continue
        try:
            print(f"Atlas IA : {ask(client, model, message)}\n")
        except Exception as error:  # noqa: BLE001
            print(f"Erreur lors de l'appel à l'API OpenAI : {error}", file=sys.stderr)


if __name__ == "__main__":
    raise SystemExit(main())
