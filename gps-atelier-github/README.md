# GPS Atelier

Appli web pour trouver un emplacement dans l'atelier et voir le chemin pour y aller (piéton ou engin).

**Ce dépôt ne contient aucun plan.** L'appli s'ouvre vide. Le plan arrive seulement quand on importe le *document du plan* (fichier `.gpsatelier`), qui reste sur l'ordinateur de la personne et n'est jamais envoyé sur GitHub.

## Utilisation

1. Ouvrez l'appli (GitHub Pages ou `index.html` via un petit serveur local).
2. Cliquez sur **Importer le document du plan** et choisissez votre fichier `.gpsatelier`.
3. Le plan est gardé dans le navigateur de ce PC : il est encore là à la prochaine ouverture.

## Partager des modifications

Menu **Fichier** :

- **Exporter mes modifications** : petit fichier avec vos emplacements, zones et passages (sans le plan). Votre collègue l'importe : vos ajouts s'ajoutent aux siens.
- **Exporter le plan complet** : le plan + vos modifications, pour quelqu'un qui n'a encore rien.
- **Importer un document** : choisissez « Ajouter à mes données » (recommandé) ou « Remplacer mes données ».
- **Retirer le plan de ce PC** : efface le plan et les données de ce navigateur.

Les suppressions ne se transmettent pas lors d'un ajout : seuls les nouveaux éléments et les éléments modifiés sont transmis.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | L'appli (vide, sans plan) |
| `source/app_template.html` | Le code de l'appli |
| `source/boot.js` | Démarrage, import / export du document du plan |
| `source/build.py` | Recrée `index.html` à partir des deux fichiers ci-dessus |

## Modifier l'appli

1. Modifiez `source/app_template.html` ou `source/boot.js`.
2. Lancez `python source/build.py`.
3. Enregistrez sur GitHub (commit + push).

`.gitignore` empêche d'envoyer par erreur un plan (`.gpsatelier`, `.dwg`, `.pdf`, images).
