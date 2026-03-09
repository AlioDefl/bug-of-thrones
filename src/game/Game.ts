import { Player } from './Sprite/player';
import { Fireball } from './Sprite/fireball';
import { Enemy } from './Sprite/enemy';

import playerImgSrc from './img/dragon.png';
import fireballImgSrc from './img/fireball.png';
import enemyImgSrc from './img/heros.png';

export function startGame() {
	const canvas = document.querySelector<HTMLCanvasElement>('#gameCanvas')!;
	const context = canvas.getContext('2d')!;

	canvas.width = window.innerWidth;
	canvas.height = window.innerHeight;

	const keys: Record<string, boolean> = {};

	const playerImage = new Image();
	const enemyImage = new Image();
	const fireballImage = new Image();

	playerImage.src = playerImgSrc;
	enemyImage.src = enemyImgSrc;
	fireballImage.src = fireballImgSrc;

	let player: Player;
	let fireballs: Fireball[] = [];
	let enemies: Enemy[] = [];
	let gameOver = false;
	let isPaused = false;

	function handleKeyDown(event: KeyboardEvent) {

		if (event.key === 'Escape') {
			isPaused = !isPaused;
			togglePauseMenu();
			return;
		}

		keys[event.key] = true;

		if ((event.code === 'Space' || event.key === ' ') && !gameOver) {
			const fireball = new Fireball(
				player.x + player.width,
				player.y + player.height / 2 - 16,
				32,
				32,
				fireballImage
			);
			fireballs.push(fireball);
		}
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
		const targetHeight = 64;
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
		const targetHeight = 64;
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

