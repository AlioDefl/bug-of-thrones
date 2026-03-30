import { io } from 'socket.io-client';
import type { GameRuntimeState, ServerGameState } from './types';

type GameSocket = ReturnType<typeof io>;

interface CreateGameSocketOptions {
	socket: GameSocket;
	state: GameRuntimeState;
	requestedRoomId: string;
	soloMode: boolean;
	username: string;
	difficulty: string;
	onConnectionIssue: (message: string) => void;
	onRoomInterrupted: (message: string) => void;
	onWaitingChange: (isWaiting: boolean) => void;
	onJoinedRoom: (roomId: string) => void;
	scheduleJoinTimeout: () => void;
	clearJoinTimeout: () => void;
}

export function createGameSocket({
	socket,
	state,
	requestedRoomId,
	soloMode,
	username,
	difficulty,
	onConnectionIssue,
	onRoomInterrupted,
	onWaitingChange,
	onJoinedRoom,
	scheduleJoinTimeout,
	clearJoinTimeout,
}: CreateGameSocketOptions) {
	function connect(): void {
		socket.on('connect', () => {
			state.mySocketId = socket.id ?? null;
			scheduleJoinTimeout();

			if (requestedRoomId) {
				socket.emit('game:joinRoom', { roomId: requestedRoomId, username });
			} else {
				socket.emit('game:createAndJoin', { username, solo: soloMode, difficulty });
			}
		});

		socket.on('game:joined', (payload: { roomId?: string }) => {
			const roomId = typeof payload?.roomId === 'string' ? payload.roomId : '';
			if (!roomId) return;

			state.joinedRoomId = roomId;
			clearJoinTimeout();
			onJoinedRoom(roomId);
		});

		socket.on('game:joinError', (payload: { message?: string }) => {
			onConnectionIssue(payload?.message ?? 'Impossible de rejoindre cette partie.');
		});

		socket.on('connect_error', () => {
			onConnectionIssue('Connexion au serveur de jeu impossible (port 3001).');
		});

		socket.on('game:state', (serverGameState: ServerGameState) => {
			const isWaiting = Boolean(serverGameState.waiting);
			if (!isWaiting) {
				state.matchStarted = true;
			}

			if (!soloMode && isWaiting && state.matchStarted) {
				onRoomInterrupted('Votre partenaire a quitté la partie.');
				return;
			}

			state.serverGameState = serverGameState;
			onWaitingChange(isWaiting);
		});

		socket.on('player_left', () => {
			if (!soloMode && state.matchStarted) {
				onRoomInterrupted('Votre partenaire a quitté la partie.');
			}
		});

		socket.connect();
	}

	return {
		connect,
	};
}
