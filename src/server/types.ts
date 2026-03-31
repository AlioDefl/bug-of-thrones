import type { DifficultyLevel } from '../shared/types';
import type { FireballManager } from './FireballManager';
import type { EnemyManager } from './EnemyManager';
import type { CollisionManager } from './CollisionManager';
import type { MovementInput, MovementManager } from './MovementManager';

export interface HeartData {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  ttl: number;
}

export interface InvincibleData {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  ttl: number;
}

export interface LanceData {
  x: number;
  y: number;
  width: number;
  height: number;
  speedX: number;
  speedY?: number;
  angle?: number;
}

export interface PlayerData {
  id: string;
  username: string;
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
  pendingInput: MovementInput;
  fireballManager: FireballManager;
  score: number;
  survivalMsRemainder: number;
  scoreSaved: boolean;
}

export interface GameRoom {
  id: string;
  solo: boolean;
  difficultyLevel: DifficultyLevel;
  difficultyScaling: number;
  createdAt: number;
  startedAt: number;
  lastTickAt: number;
  players: Map<string, PlayerData>;
  lances: LanceData[];
  currentLanceSpeedX: number;
  hearts: HeartData[];
  nextHeartId: number;
  invincibles: InvincibleData[];
  nextInvincibleId: number;
  goblinGiantCooldowns: Map<number, number>;
  mobShootCooldowns: Map<number, number>;
  enemyManager: EnemyManager;
  collisionManager: CollisionManager;
}

export interface JoinRoomPayload {
  roomId: string;
  username?: string;
}

export interface CreateAndJoinPayload {
  username?: string;
  solo?: boolean;
  difficulty?: DifficultyLevel;
}
