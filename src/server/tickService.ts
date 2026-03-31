import { type Server } from 'socket.io';
import type { PlayerMovementState } from './MovementManager';
import type { ScreenBounds, ScreenManager } from './ScreenManager';
import {
  EMPTY_ROOM_TTL_MS,
  GOBLIN_GIANT_LANCE_SPEED,
  GOBLIN_GIANT_SHOOT_COOLDOWN,
  MOB_SHOOT_COOLDOWN,
  HEART_SIZE,
  HEART_SPAWN_CHANCE_PER_TICK,
  HEART_TTL_TICKS,
  INVINCIBLE_DURATION_FRAMES,
  INVINCIBLE_SIZE,
  INVINCIBLE_SPAWN_CHANCE_PER_TICK,
  INVINCIBLE_TTL_TICKS,
  KILL_POINTS,
  LANCE_HEIGHT,
  LANCE_WIDTH,
  MAX_LIVES,
  SURVIVAL_SCORE_INTERVAL_MS,
} from './gameConfig';
import { computeDifficulty } from './gameUtils';
import type { RoomService } from './roomService';
import type { ScoreService } from './scoreService';
import type { GameRoom, HeartData, InvincibleData, LanceData, PlayerData } from './types';

interface StartGameTickOptions {
  io: Server;
  roomService: RoomService;
  scoreService: ScoreService;
  screenManager: ScreenManager;
}

interface PlayerStatePayload {
  username: string;
  x: number;
  y: number;
  width: number;
  height: number;
  lives: number;
  score: number;
  invincible: boolean;
  fireballs: ReturnType<PlayerData['fireballManager']['getFireballs']>;
}

function emitWaitingState(io: Server, room: GameRoom): void {
  io.to(room.id).emit('game:state', {
    waiting: true,
    players: {},
    enemies: [],
    lances: [],
    hearts: [],
    invincibles: [],
  });
}

function updateGoblinGiantLances(room: GameRoom, enemyStates: ReturnType<GameRoom['enemyManager']['getEnemies']>): void {
  for (const enemy of enemyStates) {
    if (enemy.type !== 'goblin_giant') continue;

    const cooldown = room.goblinGiantCooldowns.get(enemy.id) ?? 0;
    if (cooldown > 0) {
      room.goblinGiantCooldowns.set(enemy.id, cooldown - 1);
      continue;
    }

    const alivePlayers = [...room.players.values()].filter(player => player.lives > 0);
    if (alivePlayers.length === 0) continue;

    const targetPlayer = alivePlayers[Math.floor(Math.random() * alivePlayers.length)]!;
    const lanceX = enemy.x;
    const lanceY = enemy.y + enemy.height * 0.5;
    const targetX = targetPlayer.x + targetPlayer.width * 0.5;
    const targetY = targetPlayer.y + targetPlayer.height * 0.5;
    const dx = targetX - lanceX;
    const dy = targetY - lanceY;
    const distance = Math.hypot(dx, dy);

    if (distance > 0) {
      room.lances.push({
        x: lanceX,
        y: lanceY - LANCE_HEIGHT / 2,
        width: LANCE_WIDTH,
        height: LANCE_HEIGHT,
        speedX: (dx / distance) * GOBLIN_GIANT_LANCE_SPEED,
        speedY: (dy / distance) * GOBLIN_GIANT_LANCE_SPEED,
        angle: Math.atan2(dy, dx),
      });
    }

    room.goblinGiantCooldowns.set(enemy.id, GOBLIN_GIANT_SHOOT_COOLDOWN);
  }
}

export function updateMobLances(room: GameRoom, enemyStates: ReturnType<GameRoom['enemyManager']['getEnemies']>): void {
  for (const enemy of enemyStates) {
    if (enemy.type === 'goblin_giant') continue;

    const cooldown = room.mobShootCooldowns.get(enemy.id) ?? 0;
    if (cooldown > 0) {
      room.mobShootCooldowns.set(enemy.id, cooldown - 1);
      continue;
    }

    room.lances.push({
      x: enemy.x,
      y: enemy.y + enemy.height * 0.5 - LANCE_HEIGHT / 2,
      width: LANCE_WIDTH,
      height: LANCE_HEIGHT,
      speedX: room.currentLanceSpeedX,
      speedY: 0,
      angle: Math.PI,
    });

    room.mobShootCooldowns.set(enemy.id, MOB_SHOOT_COOLDOWN);
  }
}

function cleanupEnemyCooldowns(room: GameRoom, enemyStates: ReturnType<GameRoom['enemyManager']['getEnemies']>): void {
  const activeEnemyIds = new Set(enemyStates.map(enemy => enemy.id));
  for (const [enemyId] of room.goblinGiantCooldowns) {
    if (!activeEnemyIds.has(enemyId)) {
      room.goblinGiantCooldowns.delete(enemyId);
    }
  }
  for (const [enemyId] of room.mobShootCooldowns) {
    if (!activeEnemyIds.has(enemyId)) {
      room.mobShootCooldowns.delete(enemyId);
    }
  }
}

function maybeSpawnHeart(room: GameRoom, bounds: ScreenBounds): void {
  if (Math.random() >= HEART_SPAWN_CHANCE_PER_TICK) return;

  room.hearts.push({
    id: room.nextHeartId++,
    x: bounds.width - Math.random() * (bounds.width * 0.25),
    y: Math.random() * Math.max(0, bounds.height - HEART_SIZE),
    width: HEART_SIZE,
    height: HEART_SIZE,
    ttl: HEART_TTL_TICKS,
  });
}

function updateLances(room: GameRoom, bounds: ScreenBounds): void {
  for (const lance of room.lances) {
    lance.x += lance.speedX;
    if (lance.speedY !== undefined) {
      lance.y += lance.speedY;
    }
  }

  room.lances = room.lances.filter(
    lance =>
      lance.x + lance.width > 0 &&
      lance.x < bounds.width &&
      lance.y + lance.height > 0 &&
      lance.y < bounds.height
  );
}

function updatePickups(collection: HeartData[] | InvincibleData[], speedX: number): void {
  for (const item of collection) {
    item.x += speedX;
    item.ttl -= 1;
  }
}

function maybeSpawnInvincible(room: GameRoom, bounds: ScreenBounds): void {
  if (Math.random() >= INVINCIBLE_SPAWN_CHANCE_PER_TICK) return;

  room.invincibles.push({
    id: room.nextInvincibleId++,
    x: bounds.width - Math.random() * (bounds.width * 0.25),
    y: Math.random() * Math.max(0, bounds.height - INVINCIBLE_SIZE),
    width: INVINCIBLE_SIZE,
    height: INVINCIBLE_SIZE,
    ttl: INVINCIBLE_TTL_TICKS,
  });
}

function buildLanceEmitState(room: GameRoom): Array<Pick<LanceData, 'x' | 'y' | 'width' | 'height' | 'angle'>> {
  return room.lances.map(lance => ({
    x: lance.x,
    y: lance.y,
    width: lance.width,
    height: lance.height,
    angle: lance.angle,
  }));
}

function updatePlayerStateBeforeCollision(player: PlayerData, deltaMs: number): void {
  if (player.lives > 0) {
    player.survivalMsRemainder += deltaMs;
    if (player.survivalMsRemainder >= SURVIVAL_SCORE_INTERVAL_MS) {
      const survivalPoints = Math.floor(player.survivalMsRemainder / SURVIVAL_SCORE_INTERVAL_MS);
      player.score += survivalPoints;
      player.survivalMsRemainder %= SURVIVAL_SCORE_INTERVAL_MS;
    }
  }

  if (player.invincible) {
    player.invincibleTimer -= 1;
    if (player.invincibleTimer <= 0) {
      player.invincible = false;
    }
  }
}

function createPlayerMovementState(player: PlayerData): PlayerMovementState {
  return {
    x: player.x,
    y: player.y,
    width: player.width,
    height: player.height,
    speedX: player.speedX,
    speedY: player.speedY,
  };
}

function buildHeartCollisionState(room: GameRoom) {
  return room.hearts.map(heart => ({
    id: heart.id,
    x: heart.x,
    y: heart.y,
    width: heart.width,
    height: heart.height,
  }));
}

function buildInvincibleCollisionState(room: GameRoom) {
  return room.invincibles.map(invincible => ({
    id: invincible.id,
    x: invincible.x,
    y: invincible.y,
    width: invincible.width,
    height: invincible.height,
  }));
}

function processPlayers(
  room: GameRoom,
  bounds: ScreenBounds,
  deltaMs: number,
  scoreService: ScoreService
): Record<string, PlayerStatePayload> {
  const allRemovedLanceIndices = new Set<number>();
  const playerStates: Record<string, PlayerStatePayload> = {};

  for (const [playerId, player] of room.players) {
    const nextMovementState = player.movementManager.updatePlayer(
      createPlayerMovementState(player),
      player.pendingInput,
      bounds
    );
    player.x = nextMovementState.x;
    player.y = nextMovementState.y;
    player.speedX = nextMovementState.speedX;
    player.speedY = nextMovementState.speedY;

    updatePlayerStateBeforeCollision(player, deltaMs);

    const movementState = createPlayerMovementState(player);
    const fireballs = player.fireballManager.updateProjectiles(movementState, bounds);

    const lanceIndexTranslation: number[] = [];
    const lancesForCollision = room.lances.flatMap((lance, index) => {
      if (allRemovedLanceIndices.has(index)) return [];
      lanceIndexTranslation.push(index);
      return [{ x: lance.x, y: lance.y, width: lance.width, height: lance.height, angle: lance.angle }];
    });

    const result = room.collisionManager.checkCollisions(
      movementState,
      player.invincible,
      player.fireballManager.getFireballs(),
      room.enemyManager.getEnemies(),
      lancesForCollision,
      buildHeartCollisionState(room),
      buildInvincibleCollisionState(room),
      room.enemyManager
    );

    if (result.removedFireballIds.length > 0) {
      player.fireballManager.removeProjectilesByIds(result.removedFireballIds);
    }

    if (result.removedEnemyIds.length > 0) {
      room.enemyManager.removeEnemiesByIds(result.removedEnemyIds);
      player.score += result.removedEnemyIds.length * KILL_POINTS;
    }

    if (result.removedHeartIds.length > 0) {
      const removedHearts = new Set(result.removedHeartIds);
      room.hearts = room.hearts.filter(heart => !removedHearts.has(heart.id));
      player.lives = Math.min(player.lives + result.removedHeartIds.length, MAX_LIVES);
    }

    if (result.removedInvincibleIds.length > 0) {
      const removedInvincibles = new Set(result.removedInvincibleIds);
      room.invincibles = room.invincibles.filter(inv => !removedInvincibles.has(inv.id));
      player.invincible = true;
      player.invincibleTimer = INVINCIBLE_DURATION_FRAMES;
    }

    for (const localIdx of result.removedLanceIndices) {
      const originalIdx = lanceIndexTranslation[localIdx];
      if (originalIdx !== undefined) {
        allRemovedLanceIndices.add(originalIdx);
      }
    }

    if (result.playerHit && player.lives > 0) {
      player.lives -= 1;
      player.invincible = true;
      player.invincibleTimer = Math.max(player.invincibleTimer, 120);
      if (player.lives <= 0) {
        scoreService.savePlayerScore(room.id, player);
      }
    }

    playerStates[playerId] = {
      username: player.username,
      x: player.x,
      y: player.y,
      width: player.width,
      height: player.height,
      lives: player.lives,
      score: player.score,
      invincible: player.invincible,
      fireballs,
    };
  }

  if (allRemovedLanceIndices.size > 0) {
    room.lances = room.lances.filter((_, index) => !allRemovedLanceIndices.has(index));
  }

  return playerStates;
}

function emitRoomState(io: Server, room: GameRoom, playerStates: Record<string, PlayerStatePayload>): void {
  io.to(room.id).emit('game:state', {
    players: playerStates,
    enemies: room.enemyManager.getEnemies(),
    lances: buildLanceEmitState(room),
    hearts: room.hearts.map(heart => ({
      id: heart.id,
      x: Math.round(heart.x),
      y: Math.round(heart.y),
      width: heart.width,
      height: heart.height,
    })),
    invincibles: room.invincibles.map(invincible => ({
      id: invincible.id,
      x: Math.round(invincible.x),
      y: Math.round(invincible.y),
      width: invincible.width,
      height: invincible.height,
    })),
  });
}

export function startGameTick({
  io,
  roomService,
  scoreService,
  screenManager,
}: StartGameTickOptions): () => void {
  const intervalId = setInterval(() => {
    const now = Date.now();
    const bounds = screenManager.getBounds();

    for (const [roomId, room] of roomService.getRooms()) {
      if (room.players.size === 0 && now - room.createdAt > EMPTY_ROOM_TTL_MS) {
        roomService.removeRoom(roomId);
        roomService.publishLobbyRooms();
        continue;
      }

      if (!room.solo && room.players.size < 2) {
        emitWaitingState(io, room);
        continue;
      }

      const totalScore = [...room.players.values()].reduce((sum, player) => sum + player.score, 0);
      const elapsedMs = now - room.startedAt;
      const deltaMs = Math.max(0, now - room.lastTickAt);
      room.lastTickAt = now;

      const difficulty = computeDifficulty(elapsedMs, totalScore, room.difficultyScaling);
      room.enemyManager.setDynamicDifficulty(
        {
          minSpawnDelayMs: difficulty.enemySpawnMinMs,
          maxSpawnDelayMs: difficulty.enemySpawnMaxMs,
          speedMultiplier: difficulty.enemySpeedMultiplier,
        },
        now
      );

      room.currentLanceSpeedX = difficulty.lanceSpeedX;

      const enemyStates = room.enemyManager.updateEnemies(bounds, now);
      updateGoblinGiantLances(room, enemyStates);
      updateMobLances(room, enemyStates);
      cleanupEnemyCooldowns(room, enemyStates);

      maybeSpawnHeart(room, bounds);
      updateLances(room, bounds);
      updatePickups(room.hearts, room.currentLanceSpeedX);
      room.hearts = room.hearts.filter(heart => heart.ttl > 0 && heart.x + heart.width > 0);

      maybeSpawnInvincible(room, bounds);
      updatePickups(room.invincibles, room.currentLanceSpeedX);
      room.invincibles = room.invincibles.filter(invincible => invincible.ttl > 0 && invincible.x + invincible.width > 0);

      const playerStates = processPlayers(room, bounds, deltaMs, scoreService);
      const allDead = [...room.players.values()].every(player => player.lives <= 0);
      if (allDead && room.players.size > 0) {
        roomService.removeRoom(roomId);
        roomService.publishLobbyRooms();
      }

      emitRoomState(io, room, playerStates);
    }
  }, 1000 / 60);

  return () => clearInterval(intervalId);
}
