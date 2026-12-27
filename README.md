# Appartement T2 en 3D

Maquette 3D d'un T2 à meubler dans le navigateur, sur ordinateur et sur téléphone : ajout de meubles et d'électroménager, dimensions réglables au centimètre, plusieurs versions, visite à hauteur d'œil, ensoleillement selon l'heure.

## Lancer en local

Node 22 ou plus, aucune dépendance à installer.

```bash
npm start
```

Puis ouvrir http://localhost:3000. Tests : `npm test`.

## Organisation

- `public/plan.js` : murs, ouvertures et pièces, en mètres
- `public/meubles.js` : catalogue et formes des meubles
- `public/app.js` : affichage, gestes, versions
- `public/serveur.js` : enregistrement partagé entre appareils
- `server.js` : fichiers statiques et aménagements

## Déploiement

Le `Dockerfile` écoute sur le port 3000. Les aménagements sont dans `/app/data` : ce dossier doit être un volume persistant, sinon ils disparaissent à chaque déploiement. `/sante` répond 200 quand l'application tourne.

L'application est sans connexion : tout visiteur voit et modifie les mêmes aménagements. L'état d'avant la première modification de chaque jour est gardé 14 jours dans `/app/data/copies`. Pour revenir en arrière, remplacer `amenagements.json` par une de ces copies.
