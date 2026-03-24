import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { MovementManager, type MovementInput, type PlayerMovementState } from './MovementManager';
import { FireballManager } from './FireballManager';
import { EnemyManager } from './EnemyManager';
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

const SPAWN_POSITIONS = [
  { x: 200, y: WORLD_HEIGHT - PLAYER_HEIGHT - 50 },
  { x: 450, y: WORLD_HEIGHT - PLAYER_HEIGHT - 50 },
];

const screenManager = new ScreenManager();
screenManager.setSize(WORLD_WIDTH, WORLD_HEIGHT);

const enemyManager = new EnemyManager();
enemyManager.setConfig(SPRITE_HEIGHT, SPRITE_HEIGHT);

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
    );

    if (result.removedFireballIds.length > 0) {
      p.fireballManager.removeProjectilesByIds(result.removedFireballIds);
    }
    if (result.removedEnemyIds.length > 0) {
      enemyManager.removeEnemiesByIds(result.removedEnemyIds);
      p.score += result.removedEnemyIds.length * KILL_POINTS;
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
  });
}, 1000 / 60);

httpServer.listen(PORT, () => {
  console.log(`[socket] server listening on http://localhost:${PORT}`);
});
