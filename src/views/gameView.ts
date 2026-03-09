import { startGame } from '../game/Game';

let gameStarted = false;

export function mountGameView() {
	if (gameStarted) return;

	gameStarted = true;
	startGame();
}