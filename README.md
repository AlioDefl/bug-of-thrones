# Bug of Thrones

Shoot'em up multijoueur en temps réel. Deux joueurs défendent un château contre des vagues d'ennemis de plus en plus rapides. Développé en TypeScript avec une architecture client / serveur / shared strictement séparée.

---

## Sommaire

1. [Architecture](#architecture)
2. [Structure des fichiers](#structure-des-fichiers)
3. [Lancer le projet](#lancer-le-projet)
4. [État Réel Du Projet](#état-réel-du-projet)
5. [Diagrammes séquence WebSocket](#diagrammes-séquence-websocket)
6. [Mécanique de jeu](#mécanique-de-jeu)
7. [Tests](#tests)
8. [Difficultés rencontrées & améliorations possibles](#difficultés-rencontrées--améliorations-possibles)

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        NAVIGATEUR                           │
│                                                             │
│  src/main.ts ──► Router de vues (login / home / game / lb) │
│                                                             │
│  src/views/          src/game/                              │
│  ├── loginView       ├── Game.ts        (orchestration)     │
│  ├── homeView        ├── input.ts       (capture inputs)    │
│  ├── leaderboardView ├── socket.ts      (events réseau)     │
│  ├── gameView        ├── renderer.ts    (Canvas 2D)         │
│  └── creditsView     ├── ui.ts          (menus / overlays)  │
│                      └── types.ts       (runtime client)    │
│                                                             │
│  src/shared/types.ts  (WORLD_WIDTH, LobbyRoomSummary, …)   │
└─────────────────────┬───────────────────────────────────────┘
                      │  WebSocket (Socket.IO port 3001)
┌─────────────────────▼───────────────────────────────────────┐
│                        SERVEUR Node.js                      │
│                                                             │
│  src/server/index.ts   ← bootstrap + assemblage services    │
│  ├── socketHandlers.ts ← events Socket.IO                   │
│  ├── tickService.ts    ← tick 60 FPS autoritaire            │
│  ├── roomService.ts    ← rooms / join / leave / lobby       │
│  ├── scoreService.ts   ← leaderboard SQLite                 │
│  ├── gameConfig.ts     ← constantes gameplay                │
│  ├── gameUtils.ts      ← difficulté / sanitation            │
│  ├── MovementManager   ← physique joueur                    │
│  ├── FireballManager   ← projectiles (auto / clic)          │
│  ├── EnemyManager      ← ennemis / difficulté               │
│  └── CollisionManager  ← collisions / pickups / dégâts      │
└─────────────────────────────────────────────────────────────┘
```

### Principe fondamental

Le serveur est **autoritaire** : toute la logique de jeu (physique, collisions, spawn, score) est calculée côté serveur. Le client est un **rendu pur** : il envoie les inputs et affiche l'état reçu. Cette séparation interdit la triche et simplifie la synchronisation multijoueur.

### Flux de données

```
Client                          Serveur (60 FPS)
  │                                   │
  │── player:input ──────────────────►│ socketHandlers: sanitize + store input
  │                                   │ MovementManager.updatePlayer()
  │                                   │ FireballManager.updateProjectiles()
  │                                   │ EnemyManager.updateEnemies()
  │                                   │ CollisionManager.checkCollisions()
  │◄─────────────────── game:state ───│ io.to(roomId).emit(...)
  │                                   │
```

---

## Structure des fichiers

```
bug-of-thrones/
├── src/
│   ├── main.ts                   # Point d'entrée client (routage vues)
│   ├── shared/
│   │   └── types.ts              # Types partagés client ↔ serveur
│   ├── game/
│   │   ├── Game.ts               # Orchestrateur runtime client
│   │   ├── input.ts              # Capture clavier / souris
│   │   ├── socket.ts             # Gestion des events Socket.IO client
│   │   ├── renderer.ts           # Rendu Canvas à partir de l'état serveur
│   │   ├── ui.ts                 # Menus / overlays / boutons
│   │   ├── types.ts              # Runtime state du client
│   │   ├── img/                  # Assets (sprites, backgrounds)
│   │   └── Sprite/
│   │       └── parallaxLayer.ts  # Couches de fond en parallaxe
│   ├── server/
│   │   ├── index.ts              # Bootstrap du serveur Socket.IO
│   │   ├── socketHandlers.ts     # Handlers réseau
│   │   ├── tickService.ts        # Boucle autoritaire 60 FPS
│   │   ├── roomService.ts        # Gestion des rooms
│   │   ├── scoreService.ts       # Sauvegarde / leaderboard
│   │   ├── gameConfig.ts         # Constantes gameplay
│   │   ├── gameUtils.ts          # Difficulté / utilitaires
│   │   ├── types.ts              # Types internes serveur
│   │   ├── MovementManager.ts    # Physique du joueur
│   │   ├── FireballManager.ts    # Projectiles (auto / clic)
│   │   ├── EnemyManager.ts       # Spawn et comportements ennemis
│   │   ├── EnemyType.ts          # Interfaces MobState, MobTemplate
│   │   ├── CollisionManager.ts   # Détection AABB
│   │   ├── ScreenManager.ts      # Dimensions du monde
│   │   └── db.ts                 # Persistance SQLite (leaderboard)
│   ├── views/
│   │   ├── loginView.ts          # Saisie du pseudo
│   │   ├── homeView.ts           # Lobby + liste des rooms
│   │   ├── gameView.ts           # Montage de la vue jeu
│   │   ├── leaderboardView.ts    # Tableau des meilleurs scores
│   │   └── creditsView.ts        # Page crédits (contributeurs)
│   ├── utils/
│   │   ├── session.ts            # localStorage (pseudo)
│   │   └── viewManager.ts        # Affichage/masquage des sections HTML
│   └── styles/main.css
├── test/
│   ├── CollisionTest.ts          # Collision joueur/ennemi (existant)
│   ├── MovementTest.ts           # Déplacement clavier (existant)
│   ├── FireballTest.ts           # Création de fireball (existant)
│   ├── ServerLogicTest.ts        # 10 tests : invincibilité, HP, bonus, direction, bounds, lance multi, cœur multi
│   ├── GameUtilsTest.ts          # computeDifficulty, sanitizeUsername
│   ├── RoomServiceTest.ts        # Room solo privée, suppression room vide
│   ├── SocketIntegrationTest.ts  # Waiting screen, déconnexion partenaire, room solo lobby
│   └── DbTest.ts                 # 2 tests : SQLite save + top scores
├── index.html
├── package.json
├── tsconfig.json
├── Dockerfile
└── podman-compose.yml
```

---

## Lancer le projet

### Prérequis

- Node.js ≥ 20
- npm ≥ 9

### En local

```bash
npm install

# Terminal 1 – serveur de jeu (port 3001)
npm run server

# Terminal 2 – client Vite (port 8000)
npm run start
```

Ou en une seule commande :

```bash
npm run full:start
```

Accès : `http://localhost:8000`

### Avec Podman (image tout-en-un)

```bash
podman machine start
podman build -t bug-of-thrones .
podman run --rm -p 0.0.0.0:8000:8000 -p 0.0.0.0:3001:3001 bug-of-thrones
```

### Tests

```bash
npm test          # exécution unique
npm run test:watch  # mode watch
```

---

## État Réel Du Projet

### Livré et montrable

- Solo jouable de bout en bout sur le même modèle serveur que le multijoueur.
- Rooms multijoueur à 2 joueurs avec création, join, attente avant démarrage et retour propre si le partenaire quitte.
- Leaderboard SQLite consultable côté client.
- Architecture client / server / shared réellement séparée.
- Simulation serveur autoritaire : le client envoie des snapshots d'inputs, le serveur applique le mouvement dans son tick.

### Partiellement livré

- Multijoueur "stable" pour une démo à 2 joueurs, mais sans interpolation client ni reprise d'une partie en cours.
- Gestion des rooms limitée volontairement à 2 joueurs.
- Fin de partie globale gérée implicitement par suppression de room quand tous les joueurs sont morts, sans event `game:over` dédié.

### Non livré / à ne pas sur-vendre en soutenance

- Pas de collision joueur/joueur.
- Pas d'authentification réelle.
- Pas de CI/CD GitLab.
- Pas de rejoin, mode spectateur ou matchmaking avancé.

---

## Diagrammes séquence WebSocket

### 1. Connexion au lobby

```mermaid
sequenceDiagram
    participant C as Client (homeView)
    participant S as Serveur

    C->>S: connect (Socket.IO)
    S-->>C: lobby:rooms [ {id, playerCount, createdAt}, … ]
    C->>S: lobby:list
    S-->>C: lobby:rooms [ … ] (liste actualisée)
```

### 2. Créer et rejoindre une partie

```mermaid
sequenceDiagram
    participant C1 as Client 1
    participant C2 as Client 2
    participant S  as Serveur

    C1->>S: game:createAndJoin { username: "alice" }
    S-->>C1: game:joined { roomId: "room-0001" }
    S-->>C1: lobby:rooms (liste mise à jour)

    C2->>S: game:joinRoom { roomId: "room-0001", username: "bob" }
    S-->>C2: game:joined { roomId: "room-0001" }
    S-->>C1: player_joined { id: <socketId C2> }
    S-->>C2: lobby:rooms (liste mise à jour)
```

Les rooms solo utilisent aussi `game:createAndJoin`, mais avec `{ solo: true }`. Elles sont privées : elles ne remontent pas dans le lobby public et un second joueur ne peut pas les rejoindre.

### 3. Boucle de jeu temps réel (60 FPS)

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Serveur (setInterval 16ms)

    loop Chaque frame client (~16ms)
        C->>S: player:input { left, right, up, down, useMouse, mouseX, mouseY }
    end

    loop Chaque tick serveur (~16ms)
        S->>S: Lecture du dernier input stocké par joueur
        S->>S: MovementManager.updatePlayer()
        S->>S: FireballManager.updateProjectiles()
        S->>S: EnemyManager.updateEnemies()
        S->>S: CollisionManager.checkCollisions()
        S->>S: Mise à jour scores (survie + kills)
        S-->>C: game:state { players, enemies, lances, hearts, invincibles }
    end
```

### 4. Tir en mode clic

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Serveur

    C->>S: player:modifyShootMode { modeShootAuto: false }
    Note over C: Le joueur clique sur le canvas
    C->>S: player:click { x: 850, y: 400 }
    Note over S: FireballManager.queueClickShot(850, 400)
    S-->>C: game:state (fireball orientée vers (850, 400))
```

### 5. Game over et sauvegarde du score

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Serveur
    participant DB as SQLite

    S->>S: player.lives atteint 0
    S->>DB: saveScore { username, score, roomId }
    S-->>C: game:state { players: { lives: 0, … } }
    Note over C: Détecte lives=0, affiche menu Game Over
    C->>S: game:leaveRoom
    S->>S: leaveCurrentRoom() → room.players.delete()
    C->>S: disconnect
```

### 6. Consultation du leaderboard

```mermaid
sequenceDiagram
    participant C as Client (leaderboardView)
    participant S as Serveur
    participant DB as SQLite

    C->>S: connect (nouveau socket)
    C->>S: leaderboard:list
    S->>DB: SELECT … ORDER BY score DESC LIMIT 10
    DB-->>S: [ {username, score, roomId, finishedAt}, … ]
    S-->>C: leaderboard:top [ … ]
    Note over C: Affichage du tableau
    C->>S: disconnect (retour au lobby)
```

---

## Mécanique de jeu

### Ennemis

| Type | Poids relatif | HP | Comportement |
|------|--------------|-----|--------------|
| `grunt` (pégase) | 55 | 4 | Déplacement linéaire |
| `scout` (héros) | 30 | 2 | Déplacement rapide linéaire |
| `waver` (oiseau) | 15 | 5 | Trajectoire sinusoïdale |
| `goblin_giant` | 20 | 6 | Marche au sol + tire des lances |

### Progression de la difficulté

La difficulté est calculée à chaque tick en fonction du temps écoulé (60 %) et du score total (40 %). Elle fait évoluer :

- le délai de spawn (1 900–2 800 ms → 550–1 000 ms)
- le multiplicateur de vitesse (×1,0 → ×2,3)
- la cadence et la vitesse des lances des géants

### Bonus

| Bonus | Apparition | Effet |
|-------|-----------|-------|
| Cœur | ~1 toutes les 170 s | +1 vie |
| Invincibilité | ~1 toutes les 110 s | 30 s d'invincibilité |

### Scoring

- **+25 points** par ennemi tué
- **+1 point** par seconde de survie
- Score sauvegardé en SQLite à la mort ou à la déconnexion

---

## Tests

```
npm test
```

30 tests automatisés couvrant :

| Fichier | Ce qui est testé |
|---------|-----------------|
| `CollisionTest.ts` | Collision AABB joueur/ennemi |
| `MovementTest.ts` | Déplacement clavier avec inertie |
| `FireballTest.ts` | Création de fireball en mode auto |
| `RoomServiceTest.ts` | Rooms solo privées, suppression immédiate d'une room vide |
| `ServerLogicTest.ts` | Invincibilité (ennemi + lance), HP multi-tirs, bonus invincibilité, direction clic, clamping bounds, lance multi-joueur, cœur multi-joueurs, score survie |
| `GameUtilsTest.ts` | `computeDifficulty` (bornes, clamp), `sanitizeUsername` (valide, vide, non-string, trop long) |
| `SocketIntegrationTest.ts` | Waiting screen, score sauvegardé à la déconnexion, room solo masquée du lobby, join refusé sur room solo, déconnexion partenaire |
| `DbTest.ts` | Persistance SQLite (save + top N) |

Note : dans un environnement restreint qui interdit `listen()` sur un port local, les tests d'intégration Socket.IO sont automatiquement ignorés.

---

## Difficultés rencontrées & améliorations possibles

### Difficultés

**Synchronisation client/serveur à 60 FPS**
Le client envoie les inputs dans un `setInterval`, mais le serveur n'applique plus le mouvement directement à la réception du paquet : il stocke le dernier input puis l'utilise dans son tick autoritaire. Cela rend la simulation plus cohérente, mais l'affichage client reste sans interpolation. En conditions réseau dégradées, on verra encore du jitter.

**Gestion de la déconnexion d'un partenaire**
Quand un joueur quitte une room à 2, le client restant reçoit maintenant une interruption claire et revient proprement au lobby. Le flux est stable pour la démo, mais il n'existe pas de reprise de partie ni de remplacement à chaud du partenaire.

**Architecture `shared/` tardive**
Les types `LobbyRoomSummary`, `LeaderboardEntry` et les constantes `WORLD_WIDTH/HEIGHT` ont été dupliqués entre client et serveur pendant une grande partie du développement. La création de `src/shared/types.ts` a corrigé cela, mais illustre l'importance de définir les contrats d'interface en premier.

### Améliorations possibles

- **Interpolation côté client** : lisser le mouvement des entités entre deux frames serveur pour éliminer le jitter réseau.
- **Event `game:over` dédié** : aujourd'hui, la room est supprimée quand tous les joueurs sont morts. Un event global explicite rendrait la fin de partie plus propre à consommer côté client.
- **Limite de room configurable** : actuellement fixée à 2, pourrait être paramétrée pour des parties à N joueurs avec autant de positions de spawn.
- **Rejoindre une partie en cours** : aujourd'hui un joueur qui rejoint une room existante spawne avec 3 vies, même si la partie dure depuis 5 minutes. Une logique de "spectateur" ou de respawn pénalisé serait plus cohérente.
- **Authentification réelle** : le pseudo est simplement stocké en localStorage sans validation serveur. Un token de session signé éviterait l'usurpation d'identité dans le leaderboard.
- **CI/CD** : aucun pipeline GitLab CI n'est configuré. Ajouter une étape `npm test` sur chaque merge request garantirait la non-régression.
