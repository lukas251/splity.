# Splity

Découpe une vidéo longue en clips prêts à poster, sur l'iPhone, sans réencodage.

## Voir l'app tout de suite (Windows)

    npm install
    npm run web

L'aperçu montre les vrais écrans dans le navigateur. Il n'écrit pas de clips et ses prix sont des exemples.

## Le tester gratuitement sur ton iPhone (sans Mac ni compte Apple payant)

1. Mets le projet dans un dépôt GitHub privé, branche `main`.
2. Onglet Actions > « Version de test iPhone » : GitHub compile l'app. Télécharge `Splity-iPhone`, puis dézippe `Splity.ipa`.
3. Sur le PC, installe iTunes (version du site d'Apple, pas du Microsoft Store) et Sideloadly (sideloadly.io).
4. Branche l'iPhone, glisse `Splity.ipa` dans Sideloadly et lance l'installation avec ton compte Apple.
5. Sur l'iPhone : Réglages > Confidentialité et sécurité > Mode développeur, puis Réglages > Général > VPN et gestion de l'appareil > fais confiance à ton compte.

L'app marche 7 jours, puis il faut la réinstaller. Dans cette version, Splity Pro s'active sans payer.

## L'installer avec un compte Apple Developer

Il faut un compte Apple Developer (payant) et un compte Expo (gratuit).
Splity a son propre module Swift : il ne tourne pas dans Expo Go.

    npm install -g eas-cli
    $env:EAS_NO_VCS=1      # PowerShell, seulement si Git n'est pas installé
    eas login
    eas build:configure
    eas device:create
    eas build --platform ios --profile preview

La dernière commande donne un lien à ouvrir sur l'iPhone.

## À tester sur l'iPhone en premier

1. Une vidéo filmée avec l'iPhone, coupée en 60 s : lis la fin d'une partie puis le début de la suivante.
2. Une vidéo 4K de 30 minutes (prévois au moins deux fois sa taille en espace libre).
3. Une vidéo reçue sur WhatsApp et un enregistrement d'écran.
4. « Tout enregistrer dans Photos » : l'ordre des clips.
5. Annuler en pleine découpe, puis recommencer.

## Avant l'App Store

1. Remplis `contactEmail` et `privacyUrl` dans `src/config.ts`. `npm run check:release` vérifie.
2. Change `bundleIdentifier` dans `app.json` si tu en veux un autre (il est définitif après la publication).
3. Dans App Store Connect, crée les achats :
   - `splity.pro.weekly` : abonnement, 1 semaine
   - `splity.pro.yearly` : abonnement, 1 an, dans le même groupe
   - `splity.pro.lifetime` : achat non consommable
4. `npm run build:store`, puis `eas submit --platform ios`.

## Comment la découpe marche

Sans réencodage, un clip ne peut commencer proprement que sur une image clé. Splity recule donc chaque
coupe jusqu'à l'image clé précédente. Une partie peut faire 59,4 s au lieu de 60, mais jamais plus que la
limite, et la suivante reprend exactement au même endroit. Si l'image clé est trop loin (plus de 3 s ou
20 % de la partie), Splity coupe au temps exact.

## Le code

- `src/core` : calcul des coupes, quota, historique, textes. Testé par `npm test`.
- `modules/splity-cutter/ios` : la découpe en Swift (AVFoundation) et l'enregistrement dans Photos.
- `src/native` : lien avec le Swift et l'App Store. Les fichiers `.web.ts` servent à l'aperçu.
- `src/app` : les écrans.
