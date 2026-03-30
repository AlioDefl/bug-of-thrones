import { showView } from '../utils/viewManager.ts';
import { mountGameView } from './gameView.ts';
import { hasSession } from '../utils/session.ts';
import { mountLoginView } from './loginView.ts';
import { mountLeaderboardView } from './leaderboardView.ts';
import { mountCreditsView } from './creditsView.ts';
import { io } from 'socket.io-client';
import { parseDifficultyLevel, type LobbyRoomSummary } from '../shared/types';

let lobbySocket: ReturnType<typeof io> | null = null;
let homeViewEventController: AbortController | null = null;

function disconnectLobbySocket() {
	if (!lobbySocket) return;
	lobbySocket.disconnect();
	lobbySocket = null;
}

function createRoomsMessage(message: string): HTMLParagraphElement {
	const paragraph = document.createElement('p');
	paragraph.className = 'rooms-empty';
	paragraph.textContent = message;
	return paragraph;
}

export function mountHomeView() {
	if (!hasSession()) {
		showView('login-view');
		mountLoginView();
		return;
	}

	homeViewEventController?.abort();
	homeViewEventController = new AbortController();
	const { signal } = homeViewEventController;

	const socketServerUrl = `${window.location.protocol}//${window.location.hostname}:3001`;

	const homeView = document.querySelector<HTMLElement>('#home-view');
	if (!homeView) return;

	const difficultySelect = document.querySelector<HTMLSelectElement>('#difficulty-select');

	function getSelectedDifficulty() {
		return parseDifficultyLevel(difficultySelect?.value);
	}

	function launchGame(roomId?: string, solo = false) {
		if (!hasSession()) {
			disconnectLobbySocket();
			showView('login-view');
			mountLoginView();
			return;
		}

		disconnectLobbySocket();
		showView('game-view');
		mountGameView(roomId, solo, getSelectedDifficulty());
	}

	const roomsList = document.querySelector<HTMLElement>('#rooms-list');
	if (!roomsList) return;

	const formatDate = new Intl.DateTimeFormat('fr-FR', {
		day: '2-digit',
		month: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
	});

	const renderRooms = (rooms: LobbyRoomSummary[]) => {
		if (rooms.length === 0) {
			roomsList.replaceChildren(createRoomsMessage('Aucune partie ouverte. Créez-en une.'));
			return;
		}

		const rows = rooms.map((room) => {
			const row = document.createElement('div');
			row.className = 'room-row';

			const meta = document.createElement('div');
			meta.className = 'room-meta';

			const roomId = document.createElement('strong');
			roomId.textContent = room.id;

			const roomDetails = document.createElement('span');
			roomDetails.textContent = `${room.playerCount} joueur(s) • ${formatDate.format(room.createdAt)}`;

			const joinButton = document.createElement('button');
			joinButton.className = 'join-room-button';
			joinButton.dataset.roomId = room.id;
			joinButton.textContent = 'Rejoindre';

			meta.append(roomId, roomDetails);
			row.append(meta, joinButton);
			return row;
		});

		roomsList.replaceChildren(...rows);
	};

	const soloButton = document.querySelector<HTMLButtonElement>('#solo-button');
	if (soloButton instanceof HTMLButtonElement) {
		soloButton.addEventListener('click', () => {
			launchGame(undefined, true);
		}, { signal });
	}

	const createRoomButton = document.querySelector<HTMLButtonElement>('#create-room-button');
	if (createRoomButton instanceof HTMLButtonElement) {
		createRoomButton.addEventListener('click', () => {
			launchGame();
		}, { signal });
	}

	const refreshRoomsButton = document.querySelector<HTMLButtonElement>('#refresh-rooms-button');
	if (refreshRoomsButton instanceof HTMLButtonElement) {
		refreshRoomsButton.addEventListener('click', () => {
			lobbySocket?.emit('lobby:list');
		}, { signal });
	}

	const leaderboardButton = document.querySelector<HTMLButtonElement>('#leaderboard-button');
	if (leaderboardButton instanceof HTMLButtonElement) {
		leaderboardButton.addEventListener('click', () => {
			disconnectLobbySocket();
			showView('leaderboard-view');
			mountLeaderboardView();
		}, { signal });
	}

	const creditsButton = document.querySelector<HTMLButtonElement>('#credits-button');
	if (creditsButton instanceof HTMLButtonElement) {
		creditsButton.addEventListener('click', () => {
			disconnectLobbySocket();
			showView('credits-view');
			mountCreditsView();
		}, { signal });
	}

	roomsList.addEventListener('click', event => {
		const target = event.target as HTMLElement | null;
		const joinButton = target?.closest<HTMLButtonElement>('.join-room-button');
		if (!joinButton) return;

		const roomId = joinButton.dataset.roomId;
		if (!roomId) return;
		launchGame(roomId);
	}, { signal });

	disconnectLobbySocket();
	lobbySocket = io(socketServerUrl);

	lobbySocket.on('connect', () => {
		lobbySocket?.emit('lobby:list');
	});

	lobbySocket.on('lobby:rooms', (rooms: LobbyRoomSummary[]) => {
		renderRooms(rooms);
	});

	lobbySocket.on('connect_error', () => {
		roomsList.replaceChildren(createRoomsMessage('Connexion serveur impossible.'));
	});

}
