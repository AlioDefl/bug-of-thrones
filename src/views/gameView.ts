import { startGame } from '../game/Game';

let gameStarted = false;

export function mountGameView(roomId?: string) {
	if (gameStarted) return;

	gameStarted = true;
	startGame({ roomId });
}
