import { ParallaxLayer } from '../Sprite/parallaxLayer';
import { getSessionToken } from '../utils/session.ts';
import { io } from 'socket.io-client';
import { WORLD_WIDTH, WORLD_HEIGHT } from '../shared/types';
import { createGameInput } from './input';
import { createGameRenderer, type GameRenderAssets } from './renderer';
import { createGameSocket } from './socket';
import type { GameRuntimeState, StartGameOptions } from './types';
import {
	bindGameMenuButtons,
	getGameDom,
	hideGameView,
	initializeGameUi,
	setGameOverVisible,
	setPauseMenuVisible,
	setWaitingOverlayVisible,
	setWaitingRoomCode,
} from './ui';

import playerImgSrc from './img/sprite/dragon.png';
import fireballImgSrc from './img/sprite/fireball.png';
import enemyImgSrc from './img/sprite/heros.png';
import goblinGiantImgSrc from './img/sprite/geant_goblin.png';
import oiseauImgSrc from './img/sprite/oiseau.png';
import pegaseImgSrc from './img/sprite/pegase.png';
import lanceImgSrc from './img/lance.png';
import heartImgSrc from './img/coeur.png';
import invincibleImgSrc from './img/sprite/invicible.png';
import montagneImgSrc from './img/background/montagne.png';
import chateauImgSrc from './img/background/chateau.png';
import sapinsImgSrc from './img/background/sapins.png';
import solImgSrc from './img/background/sol.png';

interface GameImages extends GameRenderAssets {
	montagneImage: HTMLImageElement;
	chateauImage: HTMLImageElement;
	sapinsImage: HTMLImageElement;
	solImage: HTMLImageElement;
}

function createGameImages(): GameImages {
	const images: GameImages = {
		playerImage: new Image(),
		enemyImage: new Image(),
		goblinGiantImage: new Image(),
		oiseauImage: new Image(),
		pegaseImage: new Image(),
		fireballImage: new Image(),
		lanceImage: new Image(),
		heartImage: new Image(),
		invincibleImage: new Image(),
		montagneImage: new Image(),
		chateauImage: new Image(),
		sapinsImage: new Image(),
		solImage: new Image(),
	};

	images.playerImage.src = playerImgSrc;
	images.enemyImage.src = enemyImgSrc;
	images.goblinGiantImage.src = goblinGiantImgSrc;
	images.oiseauImage.src = oiseauImgSrc;
	images.pegaseImage.src = pegaseImgSrc;
	images.fireballImage.src = fireballImgSrc;
	images.lanceImage.src = lanceImgSrc;
	images.heartImage.src = heartImgSrc;
	images.invincibleImage.src = invincibleImgSrc;
	images.montagneImage.src = montagneImgSrc;
	images.chateauImage.src = chateauImgSrc;
	images.sapinsImage.src = sapinsImgSrc;
	images.solImage.src = solImgSrc;

	return images;
}

function createParallaxLayers(images: GameImages, canvasHeight: number): ParallaxLayer[] {
	return [
		new ParallaxLayer({ image: images.montagneImage, speed: 0.3, y: 0, height: canvasHeight }),
		new ParallaxLayer({ image: images.chateauImage, speed: 0.8, y: 0, height: canvasHeight }),
		new ParallaxLayer({ image: images.sapinsImage, speed: 1.5, y: 0, height: canvasHeight }),
		new ParallaxLayer({ image: images.solImage, speed: 2, y: 0, height: canvasHeight }),
	];
}

export function startGame(options: StartGameOptions = {}): void {
	const requestedRoomId = options.roomId ?? '';
	const soloMode = options.solo ?? false;
	const difficulty = options.difficulty ?? 'normal';
	const restartOptions: StartGameOptions = requestedRoomId
		? { roomId: requestedRoomId, solo: soloMode }
		: { solo: soloMode, difficulty };
	const username = getSessionToken().trim();
	const socketServerUrl = `${window.location.protocol}//${window.location.hostname}:3001`;
	const domEl = getGameDom();
	if (!domEl) return;
	const dom = domEl;

	const socket = io(socketServerUrl, { autoConnect: false });
	const eventController = new AbortController();
	const { signal } = eventController;

	initializeGameUi(dom);
	dom.canvas.width = window.innerWidth;
	dom.canvas.height = window.innerHeight;

	const scaleX = dom.canvas.width / WORLD_WIDTH;
	const scaleY = dom.canvas.height / WORLD_HEIGHT;
	const state: GameRuntimeState = {
		modeShootAuto: false,
		movementMode: 'keyboard',
		mySocketId: null,
		joinedRoomId: null,
		serverGameState: null,
		matchStarted: false,
		gameOver: false,
		isPaused: false,
		connectionIssueHandled: false,
		mouseX: 0,
		mouseY: 0,
	};

	let updateIntervalId: number | null = null;
	let renderFrameId: number | null = null;
	let joinTimeoutId: number | null = null;

	const images = createGameImages();
	const layers = createParallaxLayers(images, dom.canvas.height);
	const renderer = createGameRenderer({
		canvas: dom.canvas,
		context: dom.context,
		scaleX,
		scaleY,
		state,
		layers,
		assets: images,
	});

	const input = createGameInput({
		canvas: dom.canvas,
		modeAutoInput: dom.modeAutoInput,
		moveModeMouseInput: dom.moveModeMouseInput,
		state,
		scaleX,
		scaleY,
		onPauseToggle: isPaused => {
			setPauseMenuVisible(dom, isPaused);
		},
		onClickShoot: (x, y) => {
			socket.emit('player:click', { x, y });
		},
	});

	function clearJoinTimeout(): void {
		if (joinTimeoutId !== null) {
			clearTimeout(joinTimeoutId);
			joinTimeoutId = null;
		}
	}

	function stopLoops(): void {
		if (updateIntervalId !== null) {
			clearInterval(updateIntervalId);
			updateIntervalId = null;
		}

		if (renderFrameId !== null) {
			cancelAnimationFrame(renderFrameId);
			renderFrameId = null;
		}
	}

	function cleanup(): void {
		eventController.abort();
		clearJoinTimeout();
		stopLoops();
		input.unmount();
		setPauseMenuVisible(dom, false);
		setWaitingOverlayVisible(dom, false);
		setGameOverVisible(dom, { visible: false, score: 0 });
		hideGameView(dom);
	}

	function handleConnectionIssue(message: string): void {
		if (state.connectionIssueHandled) return;
		state.connectionIssueHandled = true;
		alert(message);
		cleanup();
		socket.disconnect();
		window.location.reload();
	}

	function handleRoomInterrupted(message: string): void {
		if (state.connectionIssueHandled) return;
		state.connectionIssueHandled = true;
		alert(message);
		cleanup();
		socket.emit('game:leaveRoom');
		socket.disconnect();
		window.location.reload();
	}

	const gameSocket = createGameSocket({
		socket,
		state,
		requestedRoomId,
		soloMode,
		username,
		difficulty,
		onConnectionIssue: handleConnectionIssue,
		onRoomInterrupted: handleRoomInterrupted,
		onWaitingChange: isWaiting => {
			setWaitingOverlayVisible(dom, !soloMode && isWaiting);
		},
		onJoinedRoom: roomId => {
			if (!soloMode) {
				setWaitingRoomCode(dom, roomId);
				setWaitingOverlayVisible(dom, true);
			}
		},
		scheduleJoinTimeout: () => {
			clearJoinTimeout();
			joinTimeoutId = window.setTimeout(() => {
				if (state.joinedRoomId === null) {
					handleConnectionIssue('Le serveur de jeu ne répond pas.');
				}
			}, 5000);
		},
		clearJoinTimeout,
	});

	bindGameMenuButtons(
		dom,
		{
			onResume: () => {
				state.isPaused = false;
				setPauseMenuVisible(dom, false);
			},
			onQuit: () => {
				socket.emit('game:leaveRoom');
				cleanup();
				socket.disconnect();
				window.location.reload();
			},
			onRetry: () => {
				socket.emit('game:leaveRoom');
				cleanup();
				socket.disconnect();
				startGame(restartOptions);
			},
			onMainMenu: () => {
				cleanup();
				socket.emit('game:leaveRoom');
				socket.once('disconnect', () => {
					window.location.reload();
				});
				socket.disconnect();
			},
		},
		signal
	);

	function update(): void {
		if (state.gameOver || state.isPaused) return;

		renderer.updateLayers();

		if (state.joinedRoomId === null) return;
		if (state.mySocketId === null) state.mySocketId = socket.id ?? null;

		const shootModeChanged = input.syncControlSettings();
		if (shootModeChanged) {
			socket.emit('player:modifyShootMode', { modeShootAuto: state.modeShootAuto });
		}

		socket.emit('player:input', input.getMovementPayload());

		if (state.serverGameState && state.mySocketId) {
			const myState = state.serverGameState.players[state.mySocketId];
			if (myState !== undefined && myState.lives <= 0) {
				state.gameOver = true;
				state.isPaused = false;
				stopLoops();
				input.unmount();
				setPauseMenuVisible(dom, false);
				setGameOverVisible(dom, { visible: true, score: myState.score });
			}
		}
	}

	function renderFrame(): void {
		renderer.render();
		renderFrameId = requestAnimationFrame(renderFrame);
	}

	function init(): void {
		input.mount();
		updateIntervalId = window.setInterval(update, 1000 / 60);
		renderFrameId = requestAnimationFrame(renderFrame);
		gameSocket.connect();
	}

	if (images.playerImage.complete) {
		init();
	} else {
		images.playerImage.addEventListener('load', init, { once: true });
		images.playerImage.addEventListener('error', init, { once: true });
	}
}
