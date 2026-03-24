import { ParallaxLayer } from '../Sprite/parallaxLayer';
import type { FireballState } from '../server/FireballManager';
import type { EnemyState } from '../server/EnemyManager';
import { io } from 'socket.io-client';

import playerImgSrc from './img/sprite/dragon.png';
import fireballImgSrc from './img/sprite/fireball.png';
import enemyImgSrc from './img/sprite/heros.png';
import lanceImgSrc from './img/lance.png';
import heartImgSrc from './img/coeur.png';
import montagneImgSrc from './img/background/montagne.png';
import chateauImgSrc from './img/background/chateau.png';
import sapinsImgSrc from './img/background/sapins.png';
import solImgSrc from './img/background/sol.png';

const WORLD_WIDTH = 1920;
const WORLD_HEIGHT = 1080;
let modeShootAuto = false;
let movementMode: 'keyboard' | 'mouse' = 'keyboard';

interface ServerPlayerState {
	x: number;
	y: number;
	width: number;
	height: number;
	lives: number;
	invincible: boolean;
	fireballs: FireballState[];
}

interface ServerGameState {
	players: Record<string, ServerPlayerState>;
	enemies: EnemyState[];
	lances: Array<{ x: number; y: number; width: number; height: number }>;
	hearts: Array<{ id: number; x: number; y: number; width: number; height: number }>;
}

interface StartGameOptions {
	roomId?: string;
}

export function startGame(options: StartGameOptions = {}) {
	const requestedRoomId = options.roomId ?? '';
	const socketServerUrl = `${window.location.protocol}//${window.location.hostname}:3001`;
	const canvas = document.querySelector<HTMLCanvasElement>('#gameCanvas')!;
	const context = canvas.getContext('2d')!;

	canvas.width = window.innerWidth;
	canvas.height = window.innerHeight;

	const scaleX = canvas.width / WORLD_WIDTH;
	const scaleY = canvas.height / WORLD_HEIGHT;

	const keys: Record<string, boolean> = {};
	const socket = io(socketServerUrl);

	let mySocketId: string | null = null;
	let joinedRoomId: string | null = null;
	let serverGameState: ServerGameState | null = null;
	let gameOver = false;
	let isPaused = false;
	let updateIntervalId: number | null = null;
	let renderFrameId: number | null = null;
	let pendingAction: 'retry' | 'mainmenu' | null = null;

	let mouseX = 0;
	let mouseY = 0;

	const playerImage = new Image();
	const enemyImage = new Image();
	const fireballImage = new Image();
	const lanceImage = new Image();
	const heartImage = new Image();
	const montagneImage = new Image();
	const chateauImage = new Image();
	const sapinsImage = new Image();
	const solImage = new Image();

	playerImage.src = playerImgSrc;
	enemyImage.src = enemyImgSrc;
	fireballImage.src = fireballImgSrc;
	lanceImage.src = lanceImgSrc;
	heartImage.src = heartImgSrc;
	montagneImage.src = montagneImgSrc;
	chateauImage.src = chateauImgSrc;
	sapinsImage.src = sapinsImgSrc;
	solImage.src = solImgSrc;

	const layers: ParallaxLayer[] = [];

	function handleKeyDown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			isPaused = !isPaused;
			togglePauseMenu();
			return;
		}
		if (movementMode !== 'keyboard') return;
		keys[event.key] = true;
	}

	function togglePauseMenu() {
		const pauseMenu = document.getElementById('pause-menu');
		if (!pauseMenu) return;
		if (isPaused) {
			pauseMenu.classList.remove('hidden');
		} else {
			pauseMenu.classList.add('hidden');
		}
	}

	function handleKeyUp(event: KeyboardEvent) {
		if (movementMode !== 'keyboard') return;
		keys[event.key] = false;
	}

	function handleMouseMove(event: MouseEvent) {
		if (movementMode !== 'mouse') return;
		mouseX = event.clientX;
		mouseY = event.clientY;
	}

	function update() {
		if (gameOver || isPaused) return;
		if (joinedRoomId === null) return;

		if (mySocketId === null) mySocketId = socket.id ?? null;

		const modeAuto = document.querySelector<HTMLInputElement>('#mode-auto')?.checked ?? false;
		const nextMovementMode = document.querySelector<HTMLInputElement>('#move-mode-mouse')?.checked
			? 'mouse'
			: 'keyboard';

		if (nextMovementMode !== movementMode) {
			movementMode = nextMovementMode;
			for (const key of Object.keys(keys)) {
				keys[key] = false;
			}
		}
		
		if (modeAuto !== modeShootAuto) {
			modeShootAuto = modeAuto;
			socket.emit('player:modifyShootMode', { modeShootAuto});
		}
		
		socket.emit('player:input', {
			left: Boolean(keys['ArrowLeft'] || keys['q']),
			right: Boolean(keys['ArrowRight'] || keys['d']),
			up: Boolean(keys['ArrowUp'] || keys['z']),
			down: Boolean(keys['ArrowDown'] || keys['s']),
			useMouse: movementMode === 'mouse',
			mouseX: mouseX / scaleX,
			mouseY: mouseY / scaleY,
		});

		for (const layer of layers) {
			layer.update();
		}

		if (serverGameState && mySocketId) {
			const myState = serverGameState.players[mySocketId];
			if (myState !== undefined && myState.lives <= 0) {
				gameOver = true;
				if (updateIntervalId !== null) {
					clearInterval(updateIntervalId);
					updateIntervalId = null;
				}
				window.removeEventListener('keydown', handleKeyDown);
				window.removeEventListener('keyup', handleKeyUp);
				canvas.removeEventListener('mousemove', handleMouseMove);
				canvas.removeEventListener('click', handleCLick);
				toggleGameOverMenu();
				socket.disconnect();
			}
		}
	}

	function toggleGameOverMenu() {
		const gameoverMenu = document.getElementById('gameover-menu');
		if (!gameoverMenu) return;
		if (gameOver) {
			gameoverMenu.classList.remove('hidden');
		} else {
			gameoverMenu.classList.add('hidden');
		}
	}

	function drawUI() {
		context.fillStyle = '#fff';
		context.font = '20px monospace';
		context.textAlign = 'start';

		if (serverGameState !== null && mySocketId !== null) {
			const myState = serverGameState.players[mySocketId];
			const lives = myState?.lives ?? 0;
			context.fillText('Vies: ' + '❤️'.repeat(Math.max(0, lives)), 10, 30);

			let yOffset = 60;
			let playerNum = 2;
			for (const [id, pState] of Object.entries(serverGameState.players)) {
				if (id !== mySocketId) {
					context.fillText(`P${playerNum} Vies: ` + '❤️'.repeat(Math.max(0, pState.lives)), 10, yOffset);
					yOffset += 30;
					playerNum++;
				}
			}
		}
	}

	function render() {
		context.clearRect(0, 0, canvas.width, canvas.height);

		for (const layer of layers) {
			layer.draw(context, canvas.width);
		}

		if (serverGameState !== null) {
			for (const [id, pState] of Object.entries(serverGameState.players)) {
				const sx = Math.round(pState.x * scaleX);
				const sy = Math.round(pState.y * scaleY);
				const sw = Math.round(pState.width * scaleX);
				const sh = Math.round(pState.height * scaleY);

				if (!pState.invincible || Math.floor(Date.now() / 100) % 2 === 0) {
					context.drawImage(playerImage, sx, sy, sw, sh);
				}

				if (id !== mySocketId) {
					context.fillStyle = '#ffff00';
					context.font = '14px monospace';
					context.textAlign = 'center';
					context.fillText('P2', sx + sw / 2, sy - 5);
					context.textAlign = 'start';
				}

				for (const fb of pState.fireballs) {
					context.drawImage(
						fireballImage,
						Math.round(fb.x * scaleX), Math.round(fb.y * scaleY),
						Math.round(fb.width * scaleX), Math.round(fb.height * scaleY),
					);
				}
			}

			for (const enemy of serverGameState.enemies) {
				context.drawImage(
					enemyImage,
					Math.round(enemy.x * scaleX), Math.round(enemy.y * scaleY),
					Math.round(enemy.width * scaleX), Math.round(enemy.height * scaleY),
				);
			}

			for (const lance of serverGameState.lances) {
				context.drawImage(
					lanceImage,
					Math.round(lance.x * scaleX), Math.round(lance.y * scaleY),
					Math.round(lance.width * scaleX), Math.round(lance.height * scaleY),
				);
			}

			for (const heart of serverGameState.hearts) {
				context.drawImage(
					heartImage,
					Math.round(heart.x * scaleX), Math.round(heart.y * scaleY),
					Math.round(heart.width * scaleX), Math.round(heart.height * scaleY),
				);
			}
		}

		drawUI();

		renderFrameId = requestAnimationFrame(render);
	}
	function handleCLick(event : MouseEvent) {
		if (gameOver || isPaused) return;
		if(modeShootAuto) return;
		const rect = canvas.getBoundingClientRect();
		
		const canvasX = (event.clientX - rect.left)* (canvas.width / rect.width);
		const canvasY = (event.clientY - rect.top)* (canvas.height / rect.height);
		
		const worldX = canvasX / scaleX;
		const worldY = canvasY / scaleY;

		socket.emit('player:click', { x: worldX, y: worldY });
	}

	function cleanup() {
		if (updateIntervalId !== null) {
			clearInterval(updateIntervalId);
			updateIntervalId = null;
		}
		if (renderFrameId !== null) {
			cancelAnimationFrame(renderFrameId);
			renderFrameId = null;
		}
		window.removeEventListener('keydown', handleKeyDown);
		window.removeEventListener('keyup', handleKeyUp);
		canvas.removeEventListener('mousemove', handleMouseMove);
		canvas.removeEventListener('click', handleCLick);

		// Masquer le menu de game over et le canvas
		const gameoverMenu = document.getElementById('gameover-menu');
		if (gameoverMenu) {
			gameoverMenu.classList.add('hidden');
		}
		const gameView = document.getElementById('game-view');
		if (gameView) {
			gameView.classList.add('hidden');
		}
	}

	function init() {
		socket.on('connect', () => {
			mySocketId = socket.id ?? null;
			if (requestedRoomId) {
				socket.emit('game:joinRoom', { roomId: requestedRoomId });
			} else {
				socket.emit('game:createAndJoin');
			}
		});

		socket.on('game:joined', (payload: { roomId?: string }) => {
			const roomId = typeof payload?.roomId === 'string' ? payload.roomId : '';
			if (!roomId) return;
			joinedRoomId = roomId;
		});

		socket.on('game:joinError', (payload: { message?: string }) => {
			const message = payload?.message ?? 'Impossible de rejoindre cette partie.';
			alert(message);
			cleanup();
			window.location.reload();
		});

		socket.on('game:state', (state: ServerGameState) => {
			serverGameState = state;
		});

		const resumeButton = document.getElementById('resume-button');
		resumeButton?.addEventListener('click', () => {
			isPaused = false;
			togglePauseMenu();
		});

		const quitButton = document.getElementById('quit-button');
		quitButton?.addEventListener('click', () => {
			socket.emit('game:leaveRoom');
			cleanup();
			window.location.reload();
		});

		const retryButton = document.getElementById('retry-button');
		retryButton?.addEventListener('click', () => {
			pendingAction = 'retry';
			cleanup();
			socket.emit('game:leaveRoom');
			socket.disconnect();
			setTimeout(() => {
				if (pendingAction === 'retry') {
					pendingAction = null;
					startGame();
				}
			}, 500);
		});

		const mainmenuButton = document.getElementById('mainmenu-button');
		mainmenuButton?.addEventListener('click', () => {
			cleanup();
			socket.emit('game:leaveRoom');
			socket.disconnect();
			setTimeout(() => {
				window.location.reload();
			}, 100);
		});

		socket.on('disconnect', () => {
			if (pendingAction === 'retry') {
				pendingAction = null;
				startGame();
			}
		});

		layers.push(new ParallaxLayer({ image: montagneImage, speed: 0.3, y: 0, height: canvas.height }));
		layers.push(new ParallaxLayer({ image: chateauImage, speed: 0.8, y: 0, height: canvas.height }));
		layers.push(new ParallaxLayer({ image: sapinsImage, speed: 1.5, y: 0, height: canvas.height }));
		layers.push(new ParallaxLayer({ image: solImage, speed: 2, y: 0, height: canvas.height }));

		window.addEventListener('keydown', handleKeyDown);
		window.addEventListener('keyup', handleKeyUp);
		canvas.addEventListener('mousemove', handleMouseMove);

		updateIntervalId = window.setInterval(update, 1000 / 60);
		renderFrameId = requestAnimationFrame(render);
		if(!modeShootAuto)canvas.addEventListener('click', handleCLick);
	}

	playerImage.addEventListener('load', init);
}
