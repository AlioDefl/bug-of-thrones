import { startGame } from '../game/Game';

export function mountGameView(roomId?: string, solo = false) {
	startGame({ roomId, solo });
}
