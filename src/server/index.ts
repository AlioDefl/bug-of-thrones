import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { MovementManager, type MovementInput, type PlayerMovementState } from './MovementManager';
import { FireballManager } from './FireballManager';
import { EnemyManager, type EnemyTemplate } from './EnemyManager';
import { CollisionManager } from './CollisionManager';
import { ScreenManager } from './ScreenManager';

const PORT = Number(process.env.PORT ?? 3001);

const WORLD_WIDTH = 1920;
const WORLD_HEIGHT = 1080;
const SPRITE_HEIGHT = Math.round(WORLD_HEIGHT * 0.15);
const PLAYER_HEIGHT = Math.round(WORLD_HEIGHT * 0.22);
const PLAYER_WIDTH = Math.round(PLAYER_HEIGHT * 1.4);
const FIREBALL_SIZE = Math.round(SPRITE_HEIGHT * 0.5);
const FIRE_RATE = 30;
const LANCE_RATE = 200;
const LANCE_SPEED_X = -5;
const LANCE_HEIGHT = Math.round(SPRITE_HEIGHT * 0.5);
const LANCE_WIDTH = Math.round(LANCE_HEIGHT * 3);
const KILL_POINTS = 100;
const ENEMY_TEMPLATES: EnemyTemplate[] = [
  {
    type: 'grunt',
    weight: 55,
    width: SPRITE_HEIGHT,
    height: SPRITE_HEIGHT,
    minSpeed: 2,
    maxSpeed: 3.2,
    behavior: {
      update(mob, context) {
        mob.x -= mob.speed * context.deltaFrames;
      },
    },
  },
  {
    type: 'scout',
    weight: 30,
    width: Math.round(SPRITE_HEIGHT * 0.78),
    height: Math.round(SPRITE_HEIGHT * 0.78),
    minSpeed: 3.4,
    maxSpeed: 5,
    behavior: {
      update(mob, context) {
        mob.x -= mob.speed * context.deltaFrames;
      },
    },
  },
  {
    type: 'waver',
    weight: 15,
    width: Math.round(SPRITE_HEIGHT * 1.2),
    height: Math.round(SPRITE_HEIGHT * 1.2),
    minSpeed: 1.8,
    maxSpeed: 2.8,
    behavior: {
      update(mob, context) {
        mob.x -= mob.speed * context.deltaFrames;
        const amplitude = Math.max(20, mob.height * 0.5);
        mob.y = mob.baseY + Math.sin(mob.ageMs / 240) * amplitude;
      },
    },
  },
];

// Coeur (pickup)
interface HeartData {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  ttl: number; // ticks restants
}

const HEART_SPAWN_CHANCE_PER_TICK = 0.0001; // très rare (~0.15% par tick)
const HEART_TTL_TICKS = 60 * 8; // dure 8 secondes si tick à 60 FPS
const HEART_SIZE = Math.round(SPRITE_HEIGHT * 0.35);

let SPAWN_POSITIONS = [
  { x: 200, y: WORLD_HEIGHT - PLAYER_HEIGHT - 50 },
  { x: 450, y: WORLD_HEIGHT - PLAYER_HEIGHT - 50 },
];

const screenManager = new ScreenManager();
screenManager.setSize(WORLD_WIDTH, WORLD_HEIGHT);

const enemyManager = new EnemyManager();
enemyManager.setTemplates(ENEMY_TEMPLATES);

const collisionManager = new CollisionManager();

interface LanceData {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PlayerData {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  speedX: number;
  speedY: number;
  lives: number;
  invincible: boolean;
  invincibleTimer: number;
  movementManager: MovementManager;
  fireballManager: FireballManager;
  score : number;
}

const players = new Map<string, PlayerData>();
let lances: LanceData[] = [];
let lanceCooldown = LANCE_RATE;
let hearts: HeartData[] = [];
let nextHeartId = 1;

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Socket.IO server running');
});

const io = new Server(httpServer, {
  cors: { origin: 'http://localhost:8000' },
});

io.on('connection', (socket) => {
  console.log(`[socket] connected: ${socket.id}`);

  const spawnIndex = players.size % SPAWN_POSITIONS.length;
  const spawn = SPAWN_POSITIONS[spawnIndex]!;

  const movementManager = new MovementManager();
  const fireballManager = new FireballManager();
  fireballManager.setConfig(FIRE_RATE, FIREBALL_SIZE);

  const playerData: PlayerData = {
    id: socket.id,
    x: spawn.x,
    y: spawn.y,
    width: PLAYER_WIDTH,
    height: PLAYER_HEIGHT,
    speedX: 0,
    speedY: 0,
    lives: 3,
    invincible: false,
    invincibleTimer: 0,
    movementManager,
    fireballManager,
    score : 0,
  };

  players.set(socket.id, playerData);
  io.emit('player_joined', { id: socket.id });

  socket.on('player:input', (input: MovementInput) => {
    const p = players.get(socket.id);
    if (!p || p.lives <= 0) return;

    const state: PlayerMovementState = {
      x: p.x, y: p.y,
      width: p.width, height: p.height,
      speedX: p.speedX, speedY: p.speedY,
    };
    const next = p.movementManager.updatePlayer(state, input, screenManager.getBounds());
    p.x = next.x;
    p.y = next.y;
    p.speedX = next.speedX;
    p.speedY = next.speedY;
  });

  socket.on('disconnect', () => {
    console.log(`[socket] disconnected: ${socket.id}`);
    players.delete(socket.id);
    io.emit('player_left', { id: socket.id });
  });
  socket.on('player:modifyShootMode', (data) => {
      const p = players.get(socket.id);
      if (!p || p.lives <= 0) return;
      p.fireballManager.setFireMode(data.modeShootAuto ? 'auto' : 'click');

  });
  socket.on('player:click', ({ x, y }: { x: number; y: number }) => {
    const p = players.get(socket.id);
    if (!p || p.lives <= 0) return;
    p.fireballManager.queueClickShot(x, y);
});

});

setInterval(() => {
  const bounds = screenManager.getBounds();
  const enemyStates = enemyManager.updateEnemies(bounds);

  // Spawn rare de coeur aléatoire
  if (Math.random() < HEART_SPAWN_CHANCE_PER_TICK) {
    // spawn quelque part à droite (comme les ennemis) mais pas forcément sur le sol
    const x = bounds.width - Math.random() * (bounds.width * 0.25);
    const y = Math.random() * Math.max(0, bounds.height - HEART_SIZE);
    hearts.push({ id: nextHeartId++, x, y, width: HEART_SIZE, height: HEART_SIZE, ttl: HEART_TTL_TICKS });
  }

  lanceCooldown--;
  if (lanceCooldown <= 0 && enemyStates.length > 0) {
    const shooter = enemyStates[Math.floor(Math.random() * enemyStates.length)]!;
    lances.push({
      x: shooter.x,
      y: shooter.y + shooter.height * 0.5 - LANCE_HEIGHT / 2,
      width: LANCE_WIDTH,
      height: LANCE_HEIGHT,
    });
    lanceCooldown = LANCE_RATE;
  }

  for (const lance of lances) {
    lance.x += LANCE_SPEED_X;
  }
  lances = lances.filter(l => l.x + l.width > 0);

  // Met à jour la position des coeurs et filtre ceux expirés ou hors-écran
  for (const h of hearts) {
    h.x += LANCE_SPEED_X; // déplace les coeurs comme les lances
    h.ttl--;
  }
  hearts = hearts.filter(h => h.ttl > 0 && h.x + h.width > 0);

  const lanceStates = lances.map(l => ({ x: l.x, y: l.y, width: l.width, height: l.height }));

  const allRemovedLanceIndices = new Set<number>();
  const playerStates: Record<string, object> = {};

  for (const [id, p] of players) {
    if (p.invincible) {
      p.invincibleTimer--;
      if (p.invincibleTimer <= 0) p.invincible = false;
    }

    const state: PlayerMovementState = {
      x: p.x, y: p.y,
      width: p.width, height: p.height,
      speedX: p.speedX, speedY: p.speedY,
    };

    const fireballs = p.fireballManager.updateProjectiles(state, bounds);

    const result = collisionManager.checkCollisions(
      state,
      p.invincible,
      p.fireballManager.getFireballs(),
      enemyManager.getEnemies(),
      lanceStates,
      hearts.map(h => ({ id: h.id, x: h.x, y: h.y, width: h.width, height: h.height }))
    );

    if (result.removedFireballIds.length > 0) {
      p.fireballManager.removeProjectilesByIds(result.removedFireballIds);
    }
    if (result.removedEnemyIds.length > 0) {
      enemyManager.removeEnemiesByIds(result.removedEnemyIds);
      p.score += result.removedEnemyIds.length * KILL_POINTS;
    }
    if (result.removedHeartIds.length > 0) {
      // retirer les coeurs
      const removed = new Set(result.removedHeartIds);
      hearts = hearts.filter(h => !removed.has(h.id));
      // donner une vie pour chaque coeur ramassé
      p.lives += result.removedHeartIds.length;
    }
    for (const idx of result.removedLanceIndices) {
      allRemovedLanceIndices.add(idx);
    }
    if (result.playerHit && p.lives > 0) {
      p.lives--;
      p.invincible = true;
      p.invincibleTimer = 120;
    }

    playerStates[id] = {
      x: p.x, y: p.y,
      width: p.width, height: p.height,
      lives: p.lives,
      score: p.score,
      invincible: p.invincible,
      fireballs,
    };
  }

  if (allRemovedLanceIndices.size > 0) {
    lances = lances.filter((_, i) => !allRemovedLanceIndices.has(i));
  }

  io.emit('game:state', {
    players: playerStates,
    enemies: enemyStates,
    lances: lanceStates,
    hearts: hearts.map(h => ({ id: h.id, x: Math.round(h.x), y: Math.round(h.y), width: h.width, height: h.height })),
  });
}, 1000 / 60);

httpServer.listen(PORT, () => {
  console.log(`[socket] server listening on http://localhost:${PORT}`);
});
