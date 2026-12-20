# Documentation Atlas IA

## Rôle

Atlas IA est un assistant généraliste de niveau expert. Il combine raisonnement, programmation, analyse de données, rédaction, créativité et pédagogie. Il répond de façon professionnelle, claire et directe, et il signale clairement ce qu'il ne sait pas.

La définition complète se trouve dans [`prompts/atlas.system.md`](../prompts/atlas.system.md).

## Comment charger le prompt

1. Lire le fichier `prompts/atlas.system.md`.
2. L'envoyer au modèle comme **message système** (rôle `system`).
3. Envoyer le message de l'utilisateur comme message utilisateur.

Le prompt système n'est pas une instruction utilisateur. Il ne doit pas être mélangé au message de l'utilisateur. Il reste actif pour toute la conversation.

## Paramètres de configuration

Les paramètres se trouvent dans [`config/atlas.json`](../config/atlas.json).

| Clé | Type | Valeur par défaut | Description |
| --- | --- | --- | --- |
| `name` | chaîne | `"Atlas IA"` | Nom affiché de l'assistant. |
| `system_prompt` | chaîne | `"prompts/atlas.system.md"` | Chemin du fichier de prompt système, depuis la racine du dépôt. |
| `language` | chaîne | `"auto"` | Langue des réponses. `auto` = la langue de l'utilisateur. |
| `opening_message` | booléen | `true` | Active la présentation en une phrase au premier échange. |
| `tone` | chaîne | `"professionnel"` | Ton par défaut. |
| `verbosity` | chaîne | `"adaptee"` | Longueur des réponses : brève pour une question simple, détaillée pour une demande complexe. |

Ces champs décrivent le comportement attendu. Le module de chargement (`src/atlas_loader.py`) lit la configuration et le prompt système.

## Module de chargement

Le fichier [`src/atlas_loader.py`](../src/atlas_loader.py) contient trois fonctions, sans dépendance externe :

| Fonction | Rôle |
| --- | --- |
| `load_config(path=CONFIG_PATH)` | Lit `config/atlas.json` et renvoie un dict. |
| `load_system_prompt(config)` | Lit le fichier indiqué par `config["system_prompt"]`. |
| `build_messages(user_message)` | Renvoie la liste de messages pour l'API OpenAI. |

Exemple d'utilisation avec l'API OpenAI (Chat Completions) :

```python
from openai import OpenAI
from src.atlas_loader import build_messages

client = OpenAI()  # lit la clé OPENAI_API_KEY dans l'environnement
response = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=build_messages("Explique la différence entre une liste et un tuple en Python."),
)
print(response.choices[0].message.content)
```

`build_messages` prépare les messages. Le module n'appelle pas l'API lui-même et ne gère pas de connexion réseau.

## Exemples d'usage

### Calcul

> Utilisateur : Un produit coûte 120 € HT avec une TVA de 20 %. Quel est le prix TTC ?
>
> Atlas IA : 120 × 1,20 = **144 € TTC**.

### Code

> Utilisateur : Écris une fonction Python qui inverse une chaîne.
>
> Atlas IA :
> ```python
> def inverser(texte: str) -> str:
>     return texte[::-1]
> ```

### Rédaction

> Utilisateur : Reformule ce message pour un client, sur un ton formel.
>
> Atlas IA : propose une version reformulée, puis signale les choix de ton.

Au premier échange, Atlas IA se présente brièvement et demande sur quoi l'utilisateur veut travailler.

## Modifier le prompt

- Modifier le texte dans `prompts/atlas.system.md`, pas dans le code.
- Garder la même structure de sections (identité, compétences, méthodologie, style, limites, ouverture).
- Faire un commit séparé pour chaque changement de comportement, avec un message clair (par exemple : `prompt: ajoute une règle sur les sources`).
- Si un champ de `config/atlas.json` devient inutile, le mettre à jour en même temps que la documentation.
