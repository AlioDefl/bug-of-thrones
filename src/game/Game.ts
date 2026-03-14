import { Player } from './Sprite/player';
import { Fireball } from './Sprite/fireball';
import { Enemy } from './Sprite/enemy';
import { Lance } from './Sprite/lance';
import { ParallaxLayer } from '../Sprite/parallaxLayer';
import { ServerMovementRuntime } from '../server/main';
import type { FireballState } from '../server/FireballManager';
import type { EnemyState } from '../server/EnemyManager';
import { io } from 'socket.io-client';

import playerImgSrc from './img/sprite/dragon.png';
import fireballImgSrc from './img/sprite/fireball.png';
import enemyImgSrc from './img/sprite/heros.png';
import lanceImgSrc from './img/lance.png';
import montagneImgSrc from './img/background/montagne.png';
import chateauImgSrc from './img/background/chateau.png';
import sapinsImgSrc from './img/background/sapins.png';
import solImgSrc from './img/background/sol.png';

export function startGame() {
	const canvas = document.querySelector<HTMLCanvasElement>('#gameCanvas')!;
	const context = canvas.getContext('2d')!;

	canvas.width = window.innerWidth;
	canvas.height = window.innerHeight;

	const keys: Record<string, boolean> = {};
	const serverMovementRuntime = new ServerMovementRuntime();
	const socket = io('http://localhost:3001');

	const playerImage = new Image();
	const enemyImage = new Image();
	const fireballImage = new Image();
	const lanceImage = new Image();
	const montagneImage = new Image();
	const chateauImage = new Image();
	const sapinsImage = new Image();
	const solImage = new Image();

	playerImage.src = playerImgSrc;
	enemyImage.src = enemyImgSrc;
	fireballImage.src = fireballImgSrc;
	lanceImage.src = lanceImgSrc;
	montagneImage.src = montagneImgSrc;
	chateauImage.src = chateauImgSrc;
	sapinsImage.src = sapinsImgSrc;
	solImage.src = solImgSrc;

	let player: Player;
	let fireballs: Fireball[] = [];
	let lances: Lance[] = [];
	let enemies: Enemy[] = [];
	const layers: ParallaxLayer[] = [];
	let gameOver = false;
	let isPaused = false;
	let updateIntervalId: number | null = null;
	let renderFrameId: number | null = null;
	const fireRate = 30;
	let lanceCooldown = 0;
	const lanceRate = 90;

	// mode de contrôle
	let useMouse = false;
	let mouseX = 0;
	let mouseY = 0;

	// Taille des sprites proportionnelle au canvas
	const playerHeight = Math.round(canvas.height * 0.22);
	const spriteHeight = Math.round(canvas.height * 0.08);
	const fireballSize = Math.round(spriteHeight * 0.5);

	function handleKeyDown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			isPaused = !isPaused;
			togglePauseMenu();
			return;
		}

		keys[event.key] = true;
		useMouse = false;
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
		keys[event.key] = false;
	}

	function handleMouseMove(event: MouseEvent) {
		mouseX = event.clientX;
		mouseY = event.clientY;
		useMouse = true;
	}

	function syncFireballs(serverFireballs: ReadonlyArray<FireballState>) {
		const knownFireballs = new Map<number, Fireball>();

		for (const fireball of fireballs) {
			knownFireballs.set(fireball.id, fireball);
		}

		const nextFireballs: Fireball[] = [];
		for (const serverFireball of serverFireballs) {
			const existingFireball = knownFireballs.get(serverFireball.id);
			if (existingFireball) {
				existingFireball.x = serverFireball.x;
				existingFireball.y = serverFireball.y;
				existingFireball.width = serverFireball.width;
				existingFireball.height = serverFireball.height;
				existingFireball.speedX = serverFireball.speedX;
				nextFireballs.push(existingFireball);
				continue;
			}

			nextFireballs.push(
				new Fireball(
					serverFireball.id,
					serverFireball.x,
					serverFireball.y,
					serverFireball.width,
					serverFireball.height,
					fireballImage,
					serverFireball.speedX
				)
			);
		}

		fireballs = nextFireballs;
	}

	function syncEnemies(serverEnemies: ReadonlyArray<EnemyState>) {
		const knownEnemies = new Map<number, Enemy>();

		for (const enemy of enemies) {
			knownEnemies.set(enemy.id, enemy);
		}

		const nextEnemies: Enemy[] = [];
		for (const serverEnemy of serverEnemies) {
			const existingEnemy = knownEnemies.get(serverEnemy.id);
			if (existingEnemy) {
				existingEnemy.x = serverEnemy.x;
				existingEnemy.y = serverEnemy.y;
				existingEnemy.width = serverEnemy.width;
				existingEnemy.height = serverEnemy.height;
				existingEnemy.speed = serverEnemy.speed;
				nextEnemies.push(existingEnemy);
				continue;
			}

			nextEnemies.push(
				new Enemy(
					serverEnemy.id,
					serverEnemy.x,
					serverEnemy.y,
					serverEnemy.width,
					serverEnemy.height,
					enemyImage,
					serverEnemy.speed
				)
			);
		}

		enemies = nextEnemies;
	}

	function checkCollisions() {
		// Collisions calculées côté serveur avec hitbox réduites
		const lanceStates = lances.map((l) => ({ x: l.x, y: l.y, width: l.width, height: l.height }));

		const result = serverMovementRuntime.checkCollisions(
			{ x: player.x, y: player.y, width: player.width, height: player.height, speedX: player.speedX, speedY: player.speedY },
			player.invincible,
			lanceStates
		);

		// Supprimer les fireballs touchées
		if (result.removedFireballIds.length > 0) {
			const idsToRemove = new Set(result.removedFireballIds);
			fireballs = fireballs.filter((f) => !idsToRemove.has(f.id));
			serverMovementRuntime.removeProjectilesByIds(result.removedFireballIds);
		}

		// Supprimer les ennemis touchés
		if (result.removedEnemyIds.length > 0) {
			const idsToRemove = new Set(result.removedEnemyIds);
			enemies = enemies.filter((e) => !idsToRemove.has(e.id));
			serverMovementRuntime.removeEnemiesByIds(result.removedEnemyIds);
		}

		// Supprimer les lances touchées
		if (result.removedLanceIndices.length > 0) {
			const indicesToRemove = new Set(result.removedLanceIndices);
			lances = lances.filter((_, i) => !indicesToRemove.has(i));
		}

		// Le joueur a été touché
		if (result.playerHit) {
			player.hit();
			if (!player.isAlive()) {
				gameOver = true;
				// Arrêter l'update mais garder le render pour afficher "GAME OVER"
				if (updateIntervalId !== null) {
					clearInterval(updateIntervalId);
					updateIntervalId = null;
				}
				window.removeEventListener('keydown', handleKeyDown);
				window.removeEventListener('keyup', handleKeyUp);
				canvas.removeEventListener('mousemove', handleMouseMove);
				socket.disconnect();
			}
		}
	}

	function update() {
		if (gameOver || isPaused) return;

		if (player.invincible) {
			player.invincibleTimer--;
			if (player.invincibleTimer <= 0) {
				player.invincible = false;
			}
		}

		const playerState = {
			x: player.x,
			y: player.y,
			width: player.width,
			height: player.height,
			speedX: player.speedX,
			speedY: player.speedY,
		};

		const serverFireballs = serverMovementRuntime.updateProjectiles(playerState);
		syncFireballs(serverFireballs);

		const serverEnemies = serverMovementRuntime.updateEnemies();
		syncEnemies(serverEnemies);

		for (const layer of layers) {
			layer.update();
		}

		const nextPlayerState = serverMovementRuntime.updatePlayer(
			playerState,
			{
				left: Boolean(keys['ArrowLeft'] || keys['q']),
				right: Boolean(keys['ArrowRight'] || keys['d']),
				up: Boolean(keys['ArrowUp'] || keys['z']),
				down: Boolean(keys['ArrowDown'] || keys['s']),
				useMouse,
				mouseX,
				mouseY,
			}
		);

		player.x = nextPlayerState.x;
		player.y = nextPlayerState.y;
		player.speedX = nextPlayerState.speedX;
		player.speedY = nextPlayerState.speedY;

		lanceCooldown--;
		if (lanceCooldown <= 0 && enemies.length > 0) {
			const shooter = enemies[Math.floor(Math.random() * enemies.length)];
			const lanceHeight = Math.round(spriteHeight * 0.4);
			const lanceWidth = Math.round(lanceHeight * 3);
			lances.push(
				new Lance(
					shooter.x,
					shooter.y + shooter.height * 0.5 - lanceHeight / 2,
					lanceWidth,
					lanceHeight,
					lanceImage
				)
			);
			lanceCooldown = lanceRate;
		}

		for (const lance of lances) {
			lance.update();
		}

		checkCollisions();

		for (let i = lances.length - 1; i >= 0; i--) {
			if (lances[i].isOutOfScreen()) {
				lances.splice(i, 1);
			}
		}
	}

	function drawUI() {
		context.fillStyle = '#fff';
		context.font = '20px monospace';
		context.textAlign = 'start';
		context.fillText('Vies: ' + '❤️'.repeat(player.lives), 10, 30);

		if (gameOver) {
			context.fillStyle = 'rgba(0, 0, 0, 0.6)';
			context.fillRect(0, 0, canvas.width, canvas.height);

			context.fillStyle = 'red';
			context.font = '48px Arial';
			context.textAlign = 'center';
			context.fillText('GAME OVER', canvas.width / 2, canvas.height / 2);
		}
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
		socket.disconnect();
	}

	function render() {
		context.clearRect(0, 0, canvas.width, canvas.height);

		for (const layer of layers) {
			layer.draw(context, canvas.width);
		}

		player.draw(context);

		for (const fireball of fireballs) {
			fireball.draw(context);
		}

		for (const lance of lances) {
			lance.draw(context);
		}

		for (const enemy of enemies) {
			enemy.draw(context);
		}

		drawUI();

		renderFrameId = requestAnimationFrame(render);
	}

	function init() {
		socket.emit('connexion', {
			token: localStorage.getItem('session_token'),
		});
		const targetHeight = playerHeight;
		const ratio = playerImage.naturalWidth / playerImage.naturalHeight;
		const targetWidth = Math.round(targetHeight * ratio);
		const resumeButton = document.getElementById('resume-button');
		resumeButton?.addEventListener('click', () => {
			isPaused = false;
			togglePauseMenu();
		});

		const quitButton = document.getElementById('quit-button');
		quitButton?.addEventListener('click', () => {
			cleanup();
			window.location.reload();
		});

		// Background qui bouge, couvrent tout le canvas
		layers.push(new ParallaxLayer({ image: montagneImage, speed: 0.3, y: 0, height: canvas.height }));
		layers.push(new ParallaxLayer({ image: chateauImage, speed: 0.8, y: 0, height: canvas.height }));
		layers.push(new ParallaxLayer({ image: sapinsImage, speed: 1.5, y: 0, height: canvas.height }));
		layers.push(new ParallaxLayer({ image: solImage, speed: 2, y: 0, height: canvas.height }));

		player = new Player(
			canvas.width / 2 - targetWidth / 2,
			canvas.height - 100,
			targetWidth,
			targetHeight,
			playerImage
		);
		serverMovementRuntime.setScreenSize(canvas.width, canvas.height);
		serverMovementRuntime.setProjectileConfig(fireRate, fireballSize);
		const enemyRatio =
			enemyImage.naturalHeight > 0
				? enemyImage.naturalWidth / enemyImage.naturalHeight
				: 1;
		const safeEnemyRatio = Number.isFinite(enemyRatio) && enemyRatio > 0 ? enemyRatio : 1;
		const enemyWidth = Math.round(spriteHeight * safeEnemyRatio);
		serverMovementRuntime.setEnemyConfig(enemyWidth, spriteHeight);

		window.addEventListener('keydown', handleKeyDown);
		window.addEventListener('keyup', handleKeyUp);
		canvas.addEventListener('mousemove', handleMouseMove);

		updateIntervalId = window.setInterval(update, 1000 / 60);
		renderFrameId = requestAnimationFrame(render);
	}

	playerImage.addEventListener('load', init);
}
