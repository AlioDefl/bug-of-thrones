import { Player } from './Sprite/player';
import { Fireball } from './Sprite/fireball';
import { Enemy } from './Sprite/enemy';
import { ParallaxLayer } from '../Sprite/parallaxLayer';

import playerImgSrc from './img/dragon.png';
import fireballImgSrc from './img/fireball.png';
import enemyImgSrc from './img/heros.png';
import montagneImgSrc from '../img/montagne.png';
import chateauImgSrc from '../img/chateau.png';
import sapinsImgSrc from '../img/sapins.png';
import solImgSrc from '../img/sol.png';

export function startGame() {
	const canvas = document.querySelector<HTMLCanvasElement>('#gameCanvas')!;
	const context = canvas.getContext('2d')!;

	canvas.width = window.innerWidth;
	canvas.height = window.innerHeight;

	const keys: Record<string, boolean> = {};

	const playerImage = new Image();
	const enemyImage = new Image();
	const fireballImage = new Image();
	const montagneImage = new Image();
	const chateauImage = new Image();
	const sapinsImage = new Image();
	const solImage = new Image();

	playerImage.src = playerImgSrc;
	enemyImage.src = enemyImgSrc;
	fireballImage.src = fireballImgSrc;
	montagneImage.src = montagneImgSrc;
	chateauImage.src = chateauImgSrc;
	sapinsImage.src = sapinsImgSrc;
	solImage.src = solImgSrc;

	let player: Player;
	let fireballs: Fireball[] = [];
	let enemies: Enemy[] = [];
	const layers: ParallaxLayer[] = [];
	let gameOver = false;
	let isPaused = false;
	let fireCooldown = 0;
	const fireRate = 30; // ~500ms à 60fps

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

	function checkCollisions() {
		for (let i = fireballs.length - 1; i >= 0; i--) {
			for (let j = enemies.length - 1; j >= 0; j--) {
				if (fireballs[i].collidesWith(enemies[j])) {
					fireballs.splice(i, 1);
					enemies.splice(j, 1);
					break;
				}
			}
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
	}

	function update() {
		if (gameOver || isPaused) return;

		fireCooldown--;
		if (fireCooldown <= 0) {
			const fireball = new Fireball(
				player.x + player.width * 0.60,
				player.y + player.height * 0.45 - fireballSize / 2,
				fireballSize,
				fireballSize,
				fireballImage
			);
			fireballs.push(fireball);
			fireCooldown = fireRate;
		}

		for (const layer of layers) {
			layer.update();
		}

		player.update(keys, canvas);

		for (const fireball of fireballs) {
			fireball.update();
		}

		for (const enemy of enemies) {
			enemy.update();
		}

		checkCollisions();

		for (let i = fireballs.length - 1; i >= 0; i--) {
			if (fireballs[i].isOutOfScreen(canvas)) {
				fireballs.splice(i, 1);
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

		// Layers parallax superposées, couvrent tout le canvas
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

		window.addEventListener('keydown', handleKeyDown);
		window.addEventListener('keyup', handleKeyUp);

		setInterval(update, 1000 / 60);
		requestAnimationFrame(render);
		scheduleNextSpawn();
	}

	playerImage.addEventListener('load', init);
}

