import { io } from 'socket.io-client';
import { hasSession } from '../utils/session.ts';
import { showView } from '../utils/viewManager.ts';
import { mountHomeView } from './homeView.ts';
import { mountLoginView } from './loginView.ts';
import type { LeaderboardEntry } from '../shared/types';

let leaderboardSocket: ReturnType<typeof io> | null = null;
let leaderboardViewEventController: AbortController | null = null;

function disconnectLeaderboardSocket() {
	if (!leaderboardSocket) return;
	leaderboardSocket.disconnect();
	leaderboardSocket = null;
}

function createMessageElement(message: string): HTMLParagraphElement {
	const paragraph = document.createElement('p');
	paragraph.className = 'rooms-empty';
	paragraph.textContent = message;
	return paragraph;
}

export function mountLeaderboardView() {
	if (!hasSession()) {
		disconnectLeaderboardSocket();
		showView('login-view');
		mountLoginView();
		return;
	}

	const leaderboardView = document.querySelector<HTMLElement>('#leaderboard-view');
	if (!leaderboardView) return;
	leaderboardViewEventController?.abort();
	leaderboardViewEventController = new AbortController();
	const { signal } = leaderboardViewEventController;

	const content = leaderboardView.querySelector<HTMLElement>('#leaderboard-content');
	const refreshButton = leaderboardView.querySelector<HTMLButtonElement>('#leaderboard-refresh-button');
	const backButton = leaderboardView.querySelector<HTMLButtonElement>('#leaderboard-back-button');
	let pendingRequestTimeout: number | null = null;

	const renderMessage = (message: string) => {
		if (!content) return;
		content.replaceChildren(createMessageElement(message));
	};

	const renderScores = (entries: LeaderboardEntry[]) => {
		if (!content) return;
		if (pendingRequestTimeout !== null) {
			clearTimeout(pendingRequestTimeout);
			pendingRequestTimeout = null;
		}

		if (entries.length === 0) {
			renderMessage('Aucun score enregistré pour le moment.');
			return;
		}

		const formatDate = new Intl.DateTimeFormat('fr-FR', {
			day: '2-digit',
			month: '2-digit',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
		});

		const table = document.createElement('table');
		table.className = 'leaderboard-table';

		const thead = document.createElement('thead');
		const headerRow = document.createElement('tr');
		for (const label of ['#', 'Pseudo', 'Score', 'Date']) {
			const th = document.createElement('th');
			th.textContent = label;
			headerRow.append(th);
		}
		thead.append(headerRow);

		const tbody = document.createElement('tbody');
		for (const [index, entry] of entries.entries()) {
			const row = document.createElement('tr');

			const rankCell = document.createElement('td');
			rankCell.textContent = String(index + 1);

			const usernameCell = document.createElement('td');
			usernameCell.textContent = entry.username;

			const scoreCell = document.createElement('td');
			scoreCell.textContent = String(entry.score);

			const dateCell = document.createElement('td');
			dateCell.textContent = formatDate.format(entry.finishedAt);

			row.append(rankCell, usernameCell, scoreCell, dateCell);
			tbody.append(row);
		}

		table.append(thead, tbody);
		content.replaceChildren(table);
	};

	const requestScores = () => {
		if (pendingRequestTimeout !== null) {
			clearTimeout(pendingRequestTimeout);
		}
		pendingRequestTimeout = window.setTimeout(() => {
			renderMessage('Impossible de charger les scores. Clique sur Actualiser.');
		}, 4000);
		leaderboardSocket?.emit('leaderboard:list');
	};

	refreshButton?.addEventListener('click', requestScores, { signal });
	backButton?.addEventListener(
		'click',
		() => {
			disconnectLeaderboardSocket();
			showView('home-view');
			mountHomeView();
		},
		{ signal }
	);

	disconnectLeaderboardSocket();
	const socketServerUrl = `${window.location.protocol}//${window.location.hostname}:3001`;
	leaderboardSocket = io(socketServerUrl);

	leaderboardSocket.on('connect', requestScores);
	leaderboardSocket.on('leaderboard:top', (entries: LeaderboardEntry[]) => {
		renderScores(entries);
	});
	leaderboardSocket.on('connect_error', () => {
		if (pendingRequestTimeout !== null) {
			clearTimeout(pendingRequestTimeout);
			pendingRequestTimeout = null;
		}
		renderMessage('Connexion au serveur impossible.');
	});
}
