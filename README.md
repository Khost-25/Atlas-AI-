# Atlas IA

Atlas IA est un assistant généraliste de niveau expert : raisonnement, programmation, analyse de données, rédaction, créativité et pédagogie. Sa définition est stockée comme un prompt système versionné, séparé du code.

## Contenu du dépôt

| Dossier / fichier | Rôle |
| --- | --- |
| [`prompts/atlas.system.md`](prompts/atlas.system.md) | Le prompt système d'Atlas IA (identité, compétences, méthode, style, limites). |
| [`config/atlas.json`](config/atlas.json) | Les paramètres de comportement (langue, ton, message d'ouverture). |
| [`src/atlas_loader.py`](src/atlas_loader.py) | Module Python qui charge la config et le prompt, et prépare les messages pour OpenAI. |
| [`examples/chat.py`](examples/chat.py) | Script d'exemple : envoie un message à OpenAI avec la clé dans `OPENAI_API_KEY`. |
| [`web/`](web/) | Application web de test (Cloudflare Worker + page de chat), déployée sur Freebuff Sites. |
| [`scripts/build_web.py`](scripts/build_web.py) | Copie le prompt système unique dans `web/` avant le déploiement. |
| [`docs/atlas.md`](docs/atlas.md) | La documentation : chargement du prompt, paramètres, exemples, modification. |

## Démarrage rapide

1. Installer le client OpenAI si besoin : `pip install openai`.
2. Définir la variable d'environnement `OPENAI_API_KEY`.
3. Utiliser le module :

```python
from src.atlas_loader import build_messages

messages = build_messages("Bonjour")
```

Le module lit `config/atlas.json` et `prompts/atlas.system.md`. Voir [`docs/atlas.md`](docs/atlas.md) pour le détail.
