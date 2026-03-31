import { type Server, type Socket } from 'socket.io';
import { WORLD_HEIGHT, type LobbyRoomSummary } from '../shared/types';
import { CollisionManager } from './CollisionManager';
import { EnemyManager } from './EnemyManager';
import { FireballManager } from './FireballManager';
import {
  ENEMY_TEMPLATES,
  FIREBALL_SIZE,
  FIRE_RATE,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  SPAWN_POSITIONS,
} from './gameConfig';
import { BASE_LANCE_SPEED_X, computeDifficulty, difficultyLevelToScaling } from './gameUtils';
import type { DifficultyLevel } from '../shared/types';
import { createNeutralMovementInput, MovementManager } from './MovementManager';
import type { ScoreService } from './scoreService';
import type { GameRoom, PlayerData } from './types';

export interface RoomService {
  createAndRegisterRoom(now?: number, solo?: boolean, difficultyLevel?: DifficultyLevel): GameRoom;
  getRoomOfSocket(socketId: string): GameRoom | null;
  publishLobbyRooms(target?: Socket): void;
  joinRoom(socket: Socket, roomId: string, username: string): JoinRoomResult;
  leaveCurrentRoom(socket: Socket): void;
  getRooms(): Map<string, GameRoom>;
  removeRoom(roomId: string): void;
}

export type JoinRoomResult =
  | { ok: true }
  | { ok: false; message: string };

export function createRoomService(io: Server, scoreService: ScoreService): RoomService {
  const rooms = new Map<string, GameRoom>();
  const socketToRoomId = new Map<string, string>();
  let nextRoomId = 1;

  function createRoomId(): string {
    const roomId = `room-${String(nextRoomId).padStart(4, '0')}`;
    nextRoomId += 1;
    return roomId;
  }

  function buildLobbyRoomSummary(room: GameRoom): LobbyRoomSummary {
    return {
      id: room.id,
      playerCount: room.players.size,
      createdAt: room.createdAt,
    };
  }

  function getLobbyRoomList(): LobbyRoomSummary[] {
    return [...rooms.values()]
      .filter(room => !room.solo && room.players.size > 0)
      .map(buildLobbyRoomSummary)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  function createRoom(now = Date.now(), solo = false, difficultyLevel: DifficultyLevel = 'normal'): GameRoom {
    const difficultyScaling = difficultyLevelToScaling(difficultyLevel);
    const enemyManager = new EnemyManager();
    enemyManager.setTemplates(ENEMY_TEMPLATES);

    const initialDifficulty = computeDifficulty(0, 0, difficultyScaling);
    enemyManager.setDynamicDifficulty(
      {
        minSpawnDelayMs: initialDifficulty.enemySpawnMinMs,
        maxSpawnDelayMs: initialDifficulty.enemySpawnMaxMs,
        speedMultiplier: initialDifficulty.enemySpeedMultiplier,
      },
      now
    );

    return {
      id: createRoomId(),
      solo,
      difficultyLevel,
      difficultyScaling,
      createdAt: now,
      startedAt: now,
      lastTickAt: now,
      players: new Map(),
      lances: [],
      currentLanceSpeedX: BASE_LANCE_SPEED_X,
      hearts: [],
      nextHeartId: 1,
      invincibles: [],
      nextInvincibleId: 1,
      goblinGiantCooldowns: new Map(),
      mobShootCooldowns: new Map(),
      enemyManager,
      collisionManager: new CollisionManager(),
    };
  }

  function createPlayer(socketId: string, username: string, spawn: { x: number; y: number }): PlayerData {
    const movementManager = new MovementManager();
    const fireballManager = new FireballManager();
    fireballManager.setConfig(FIRE_RATE, FIREBALL_SIZE);

    return {
      id: socketId,
      username,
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
      pendingInput: createNeutralMovementInput(),
      fireballManager,
      score: 0,
      survivalMsRemainder: 0,
      scoreSaved: false,
    };
  }

  function publishLobbyRooms(target?: Socket): void {
    const roomsList = getLobbyRoomList();
    if (target) {
      target.emit('lobby:rooms', roomsList);
      return;
    }

    io.emit('lobby:rooms', roomsList);
  }

  function getRoomOfSocket(socketId: string): GameRoom | null {
    const roomId = socketToRoomId.get(socketId);
    if (!roomId) return null;
    return rooms.get(roomId) ?? null;
  }

  function leaveCurrentRoom(socket: Socket): void {
    const roomId = socketToRoomId.get(socket.id);
    if (!roomId) return;

    const room = rooms.get(roomId);
    socketToRoomId.delete(socket.id);
    socket.leave(roomId);

    if (!room) {
      publishLobbyRooms();
      return;
    }

    const player = room.players.get(socket.id);
    if (player) {
      scoreService.savePlayerScore(room.id, player);
    }

    room.players.delete(socket.id);
    io.to(room.id).emit('player_left', { id: socket.id });

    if (room.players.size === 0) {
      removeRoom(room.id);
    }

    publishLobbyRooms();
  }

  function joinRoom(socket: Socket, roomId: string, username: string): JoinRoomResult {
    const room = rooms.get(roomId);
    if (!room) {
      return { ok: false, message: 'Partie introuvable ou déjà terminée.' };
    }

    if (room.solo && room.players.size > 0) {
      return { ok: false, message: 'Cette partie solo est privee.' };
    }

    if (room.players.size >= 2) {
      return { ok: false, message: 'Cette partie est complete (2 joueurs maximum).' };
    }

    leaveCurrentRoom(socket);

    socket.join(room.id);
    const spawnIndex = room.players.size % SPAWN_POSITIONS.length;
    const spawn = SPAWN_POSITIONS[spawnIndex] ?? { x: 200, y: WORLD_HEIGHT - PLAYER_HEIGHT - 50 };
    const player = createPlayer(socket.id, username, spawn);

    room.players.set(socket.id, player);
    socketToRoomId.set(socket.id, room.id);

    if (room.players.size === 2) {
      room.startedAt = Date.now();
      room.lastTickAt = Date.now();
    }

    io.to(room.id).emit('player_joined', { id: socket.id });
    socket.emit('game:joined', { roomId: room.id });
    publishLobbyRooms();

    return { ok: true };
  }

  function createAndRegisterRoom(now = Date.now(), solo = false, difficultyLevel: DifficultyLevel = 'normal'): GameRoom {
    const room = createRoom(now, solo, difficultyLevel);
    rooms.set(room.id, room);
    return room;
  }

  function removeRoom(roomId: string): void {
    rooms.delete(roomId);
  }

  function getRooms(): Map<string, GameRoom> {
    return rooms;
  }

  return {
    createAndRegisterRoom,
    getRoomOfSocket,
    publishLobbyRooms,
    joinRoom,
    leaveCurrentRoom,
    getRooms,
    removeRoom,
  };
}
