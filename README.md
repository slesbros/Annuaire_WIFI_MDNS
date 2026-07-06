# Annuaire

Carnet de contacts avec comptes séparés : chaque personne sur le réseau local crée son propre compte et ne voit que ses propres contacts.

## Installation

```bash
npm install
npm start
```

Le serveur démarre sur http://localhost:3000 et affiche aussi une adresse
accessible depuis le réseau local (ex: http://192.168.1.x:3000), utilisable
par n'importe quel appareil connecté au même wifi.

## Accès via Bonjour (sans taper d'IP)

Au démarrage, le serveur annonce automatiquement `http://annuaire.local:3000`
sur le réseau local via Bonjour/mDNS. N'importe quel appareil du même wifi
(Mac, iPhone, iPad, la plupart des Android/Linux, Windows avec Bonjour
installé) peut donc taper directement `annuaire.local:3000` dans son
navigateur au lieu de l'adresse IP.

Pour changer le nom annoncé (ex: `maison.local` au lieu de `annuaire.local`) :

```bash
MDNS_NAME=maison npm start
```

Note : Bonjour/mDNS ne fonctionne qu'avec le suffixe `.local` — les
extensions `.home` ou `.lan` nécessiteraient un vrai serveur DNS local
(sur le routeur), ce que Bonjour ne fait pas.

## Fonctionnement des comptes

- Chaque personne crée un compte via l'onglet "Créer un compte" sur la page de connexion.
- Les identifiants sont stockés avec un hash bcrypt (jamais en clair).
- La session est maintenue par cookie (7 jours), stockée côté serveur.
- Les contacts sont toujours filtrés par `user_id` : un compte ne peut ni voir
  ni modifier ni supprimer les contacts d'un autre compte.
- La base de données SQLite est créée automatiquement dans `data/annuaire.db`
  au premier démarrage.
