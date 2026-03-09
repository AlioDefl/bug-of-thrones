import { showView } from '../utils/viewManager';
import { mountGameView } from './gameView';

export function mountHomeView(): void {
	const homeView = document.getElementById('home-view');
	if (!homeView) return;

	homeView.innerHTML = `
    <h1>Bug of Thrones</h1>
    <button id="play-button">Jouer</button>
    <button id="leaderboard-button">Leaderboard</button>
    <button id="credits-button">Crédits</button>
  `;

	const playButton = document.getElementById('play-button');
	playButton?.addEventListener('click', () => {
		showView('game-view');
		mountGameView();
	});
}