# 📚 Suivi de thèse & bibliographie

Application web personnelle pour **suivre l'avancement de la rédaction d'une thèse** et **gérer sa bibliothèque de sources**, pensée pour les doctorant·es et chercheur·es en **sociologie du langage / sociolinguistique**.

Elle réunit dans un seul endroit ce qui est habituellement éclaté entre un traitement de texte, un tableur de suivi et Zotero :

- **Suivi de rédaction** — chapitres avec objectif de mots, compteur d'avancement, statut (plan / brouillon / révision / final) et échéances.
- **Bibliothèque de sources** — répertoire typé pour distinguer *littérature théorique*, *données de terrain*, *corpus* et *méthodologie* ; statut de lecture, concepts/mots-clés, notes.
- **Génération de bibliographie** — sortie formatée **APA (7e)** ou **ISO 690** (usage courant en SHS françaises), copiable-collable dans Word / LibreOffice.
- **Interopérabilité Zotero** — import et export **BibTeX (.bib)** et **RIS (.ris)**.
- **Tableau de bord** — progression globale, répartition des chapitres et des sources.

## Pile technique

- **Backend** : Node.js + Express, base de données **SQLite** (fichier unique, aucun serveur externe).
- **Frontend** : application monopage en JavaScript standard (aucune étape de compilation).

## Démarrage

```bash
npm install
npm start
```

Puis ouvrir <http://localhost:3000>.

Variables d'environnement facultatives :

| Variable  | Défaut          | Rôle                                    |
|-----------|-----------------|-----------------------------------------|
| `PORT`    | `3000`          | Port d'écoute du serveur                |
| `DB_PATH` | `data/these.db` | Emplacement du fichier SQLite           |

La base est créée automatiquement au premier lancement dans `data/`.

## Tests

```bash
npm test
```

Les tests couvrent le parsing/génération BibTeX et RIS ainsi que le formatage des citations.

## Modèle de données

- **chapters** : titre, description, objectif/compteur de mots, statut, échéance, ordre.
- **sources** : type, titre, auteur·es, année, revue/ouvrage hôte, éditeur, lieu, volume/numéro/pages, DOI/URL, thème, concepts, statut de lecture, statut de citation, notes, clé BibTeX.
- **chapter_sources** : rattachement des sources aux chapitres (relation N–N).

## Workflow suggéré (Word / LibreOffice)

1. Gérez et lisez vos références dans l'application (ou importez-les depuis Zotero via `.bib`/`.ris`).
2. Rédigez vos chapitres dans Word/LibreOffice et mettez à jour le compteur de mots et le statut ici.
3. Marquez « Cité » les sources effectivement mobilisées.
4. Dans l'onglet **Bibliographie**, choisissez le style, cochez éventuellement « Sources citées uniquement », puis **Copier** vers votre document.

## Note sur les outils du domaine

Cette application ne remplace pas **Zotero** (capture des références, PDF annotés, plugin de citation Word), avec lequel elle s'interface via BibTeX/RIS. Elle apporte la couche que Zotero ne couvre pas : le **pilotage de la rédaction** relié à l'**état de vos sources**, avec une typologie adaptée à la socio du langage (littérature / terrain / corpus).
