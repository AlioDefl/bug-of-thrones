export const WORLD_WIDTH = 1920;
export const WORLD_HEIGHT = 1080;

export interface LobbyRoomSummary {
  id: string;
  playerCount: number;
  createdAt: number;
}

export interface LeaderboardEntry {
  username: string;
  score: number;
  roomId: string;
  finishedAt: number;
}

export interface FireballState {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speedX: number;
  speedY: number;
}

export interface EnemyState {
  id: number;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  hp: number;
  maxHp: number;
  hitFlash: boolean;
}
