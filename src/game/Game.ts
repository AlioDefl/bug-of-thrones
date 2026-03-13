import { Player } from './Sprite/player';
import { Fireball } from './Sprite/fireball';
import { Enemy } from './Sprite/enemy';
import { Lance } from './Sprite/lance';
import { ParallaxLayer } from '../Sprite/parallaxLayer';
import { ServerMovementRuntime } from '../server/main';
import type { FireballState } from '../server/FireballManager';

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
	const fireRate = 30;
	let lanceCooldown = 0;
	const lanceRate = 90; // ~1.5s à 60fps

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
		useMouse = false; // bascule en mode clavier dès qu'une touche est pressée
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
		useMouse = true; // bascule en mode souris dès que la souris bouge
	}
	//deplacer coté server
	function spawnEnemy() {
		const targetHeight = spriteHeight;
		const ratio = enemyImage.naturalWidth / enemyImage.naturalHeight;
		const targetWidth = Math.round(targetHeight * ratio);

		const x = canvas.width;
		const y = Math.random() * (canvas.height - targetHeight);
		const speed = 2 + Math.random() * 2;

		const enemy = new Enemy(x, y, targetWidth, targetHeight, enemyImage, speed);
		enemies.push(enemy);
	}

	function scheduleNextSpawn() {
		const delay = 2000 + Math.random() * 1000;

		setTimeout(() => {
			if (!gameOver) {
				spawnEnemy();
				scheduleNextSpawn();
			}
		}, delay);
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
	//A déplacer coté server
	function checkCollisions() {
		const removedFireballIds: number[] = [];

		for (let i = fireballs.length - 1; i >= 0; i--) {
			for (let j = enemies.length - 1; j >= 0; j--) {
				if (fireballs[i].collidesWith(enemies[j])) {
					removedFireballIds.push(fireballs[i].id);
					fireballs.splice(i, 1);
					enemies.splice(j, 1);
					break;
				}
			}
		}

		if (removedFireballIds.length > 0) {
			serverMovementRuntime.removeProjectilesByIds(removedFireballIds);
		}

		for (let i = enemies.length - 1; i >= 0; i--) {
			if (player.collidesWith(enemies[i])) {
				player.hit();
				enemies.splice(i, 1);

				if (!player.isAlive()) {
					gameOver = true;
				}
			}
		}

		for (let i = lances.length - 1; i >= 0; i--) {
			if (player.collidesWith(lances[i])) {
				player.hit();
				lances.splice(i, 1);

				if (!player.isAlive()) {
					gameOver = true;
				}
			}
		}
	}
	// deplacer coté server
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

		for (const enemy of enemies) {
			enemy.update();
		}

		lanceCooldown--;
		if (lanceCooldown <= 0 && enemies.length > 0) {
			const shooter = enemies[Math.floor(Math.random() * enemies.length)];
			const lanceHeight = Math.round(spriteHeight * 0.4);
			const lanceWidth = Math.round(lanceHeight * 3);
			lances.push(new Lance(
				shooter.x,
				shooter.y + shooter.height * 0.5 - lanceHeight / 2,
				lanceWidth,
				lanceHeight,
				lanceImage
			));
			lanceCooldown = lanceRate;
		}

		for (const lance of lances) {
			lance.update();
		}

		checkCollisions();

		for (let i = fireballs.length - 1; i >= 0; i--) {
			if (fireballs[i].isOutOfScreen(canvas)) {
				fireballs.splice(i, 1);
			}
		}

		for (let i = lances.length - 1; i >= 0; i--) {
			if (lances[i].isOutOfScreen()) {
				lances.splice(i, 1);
			}
		}
		for (let i = enemies.length - 1; i >= 0; i--) {
			if (enemies[i].isOutOfScreen()) {
				enemies.splice(i, 1);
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

		requestAnimationFrame(render);
	}

	function init() {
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

		window.addEventListener('keydown', handleKeyDown);
		window.addEventListener('keyup', handleKeyUp);
		canvas.addEventListener('mousemove', handleMouseMove);

		setInterval(update, 1000 / 60);
		requestAnimationFrame(render);
		scheduleNextSpawn();
	}

	playerImage.addEventListener('load', init);
}
