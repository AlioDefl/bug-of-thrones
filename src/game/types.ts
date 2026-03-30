import type { FireballState, EnemyState, DifficultyLevel } from '../shared/types';

export type MovementMode = 'keyboard' | 'mouse';

export interface ServerPlayerState {
	username: string;
	x: number;
	y: number;
	width: number;
	height: number;
	lives: number;
	score: number;
	invincible: boolean;
	fireballs: FireballState[];
}

export interface ServerGameState {
	waiting?: boolean;
	players: Record<string, ServerPlayerState>;
	enemies: EnemyState[];
	lances: Array<{ x: number; y: number; width: number; height: number; angle?: number }>;
	hearts: Array<{ id: number; x: number; y: number; width: number; height: number }>;
	invincibles: Array<{ id: number; x: number; y: number; width: number; height: number }>;
}

export interface StartGameOptions {
	roomId?: string;
	solo?: boolean;
	difficulty?: DifficultyLevel;
}

export interface GameRuntimeState {
	modeShootAuto: boolean;
	movementMode: MovementMode;
	mySocketId: string | null;
	joinedRoomId: string | null;
	serverGameState: ServerGameState | null;
	matchStarted: boolean;
	gameOver: boolean;
	isPaused: boolean;
	connectionIssueHandled: boolean;
	mouseX: number;
	mouseY: number;
}
