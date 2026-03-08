import { Player } from './Sprite/player';
import { Fireball } from './Sprite/fireball';
import { Enemy } from './Sprite/enemy';

import heroImg from './img/dragon.png';
import fireballImg from './img/fireball.png';
import enemyImg from './img/heros.png';

const canvas = document.querySelector<HTMLCanvasElement>('#gameCanvas')!;
const context = canvas.getContext('2d')!;

const keys: Record<string, boolean> = {};

const playerImage = new Image();
playerImage.src = heroImg;

const fireballImage = new Image();
fireballImage.src = fireballImg;

const enemyImage = new Image();
enemyImage.src = enemyImg;

const fireballs: Fireball[] = [];
const enemies: Enemy[] = [];

let player: Player | null = null;
let gameOver = false;

window.addEventListener('keydown', (event: KeyboardEvent) => {
  keys[event.key] = true;

  if ((event.code === 'Space' || event.key === ' ') && player && !gameOver) {
    const fireball = new Fireball(
		player.x + player.width,
		player.y + player.height / 2 - 16,
		32,
		32,
		fireballImage
	);
    fireballs.push(fireball);
  }
});

window.addEventListener('keyup', (event: KeyboardEvent) => {
  keys[event.key] = false;
});

playerImage.addEventListener('load', () => {
  const targetHeight = 64;
  const ratio = playerImage.naturalWidth / playerImage.naturalHeight;
  const targetWidth = Math.round(targetHeight * ratio);

  player = new Player(
    canvas.width / 2 - targetWidth / 2,
    canvas.height - 100,
    targetWidth,
    targetHeight,
    playerImage
  );

  startGame();
});

function spawnEnemy(): void {
  const targetHeight = 64;
  const ratio = enemyImage.naturalWidth / enemyImage.naturalHeight;
  const targetWidth = Math.round(targetHeight * ratio);

  // Spawn ennemies
  const x = canvas.width;
  const y = Math.random() * (canvas.height - targetHeight);
  const speed = 2 + Math.random() * 2;

  enemies.push(new Enemy(x, y, targetWidth, targetHeight, enemyImage, speed));
}

function checkCollisions(): void {
  if (!player) return;

  // Collision fireball <-> enemy
  for (let i = fireballs.length - 1; i >= 0; i--) {
    const fb = fireballs[i];
    const fbCenterX = fb.x + fb.width / 2;
    const fbCenterY = fb.y + fb.height / 2;

    for (let j = enemies.length - 1; j >= 0; j--) {
      const en = enemies[j];
      const enCenterX = en.x + en.width / 2;
      const enCenterY = en.y + en.height / 2;

      const dx = fbCenterX - enCenterX;
      const dy = fbCenterY - enCenterY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 20) {
        fireballs.splice(i, 1);
        enemies.splice(j, 1);
        break;
      }
    }
  }

  // Collision player <-> enemy (centre à centre)
  const plCenterX = player.x + player.width / 2;
  const plCenterY = player.y + player.height / 2;

  for (let i = enemies.length - 1; i >= 0; i--) {
    const en = enemies[i];
    const enCenterX = en.x + en.width / 2;
    const enCenterY = en.y + en.height / 2;

    const dx = plCenterX - enCenterX;
    const dy = plCenterY - enCenterY;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 30) {
      player.hit();
      enemies.splice(i, 1);
      if (!player.isAlive()) {
        gameOver = true;
      }
    }
  }
}

function update(): void {
  if (!player || gameOver) return;

  player.update(keys, canvas);

  for (const fireball of fireballs) {
    fireball.update();
  }

  for (const enemy of enemies) {
    enemy.update();
  }

  checkCollisions();

  // Nettoyage 
  for (let i = fireballs.length - 1; i >= 0; i--) {
    if (fireballs[i].isOutOfScreen(canvas)) {
      fireballs.splice(i, 1);
    }
  }

  // Nettoyage 
  for (let i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].isOutOfScreen()) {
      enemies.splice(i, 1);
    }
  }
}

function drawUI(): void {
  if (!player) return;

 
  context.fillStyle = '#fff';
  context.font = '20px monospace';
  context.textAlign = 'start';
  context.fillText('Vies: ' + '❤️'.repeat(player.lives), 10, 30);

  if (gameOver) {
    context.fillStyle = 'rgba(0, 0, 0, 0.6)';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#ff4444';
    context.font = 'bold 48px monospace';
    context.textAlign = 'center';
    context.fillText('GAME OVER', canvas.width / 2, canvas.height / 2);
    context.textAlign = 'start';
  }
}

function render(): void {
  context.clearRect(0, 0, canvas.width, canvas.height);

  if (player) {
    player.draw(context);
  }

  for (const fireball of fireballs) {
    fireball.draw(context);
  }

  for (const enemy of enemies) {
    enemy.draw(context);
  }

  drawUI();

  requestAnimationFrame(render);
}

function startGame(): void {
  setInterval(update, 1000 / 60);
  requestAnimationFrame(render);

  // Spawn un ennemi toutes les 2 à 3 secondes
  function scheduleNextSpawn(): void {
    const delay = 2000 + Math.random() * 1000;
    window.setTimeout(() => {
      if (!gameOver) {
        spawnEnemy();
      }
      scheduleNextSpawn();
    }, delay);
  }
  scheduleNextSpawn();
}
