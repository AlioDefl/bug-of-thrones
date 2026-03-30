import { startGame } from '../game/Game';
import type { DifficultyLevel } from '../shared/types';

export function mountGameView(roomId?: string, solo = false, difficulty?: DifficultyLevel) {
	startGame({ roomId, solo, difficulty });
}
