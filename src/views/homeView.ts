import { showView } from '../utils/viewManager.ts';
import { mountGameView } from './gameView.ts';
import { hasSession } from '../utils/session.ts';
import { mountLoginView } from './loginView.ts';

export function mountHomeView() {
	if (!hasSession()) {
		showView('login-view');
		mountLoginView();
		return;
	}

	const homeView = document.getElementById('home-view');
	if (!homeView) return;

	homeView.innerHTML = `
    <div class="home-container">
      <div class="home-window">

        <h1 class="game-title">Bug of Thrones</h1>

        <div class="home-buttons">
          <button id="play-button">Jouer</button>
          <button id="leaderboard-button">Leaderboard</button>
          <button id="credits-button">Crédits</button>
        </div>

      </div>
    </div>
  `;

	const playButton = document.getElementById('play-button');
	playButton?.addEventListener('click', () => {
		if (!hasSession()) {
			showView('login-view');
			mountLoginView();
			return;
		}

		showView('game-view');
		mountGameView();
	});
}
