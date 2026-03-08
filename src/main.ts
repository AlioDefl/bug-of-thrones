import { Player } from './Sprite/player';
import { Fireball } from './Sprite/fireball';

import heroImg from './img/dragon.png';
import fireballImg from './img/fireball.avif';

const canvas = document.querySelector<HTMLCanvasElement>('#gameCanvas')!;
const context = canvas.getContext('2d')!;

const keys: Record<string, boolean> = {};

const playerImage = new Image();
playerImage.src = heroImg;

const fireballImage = new Image();
fireballImage.src = fireballImg;

const fireballs: Fireball[] = [];

let player: Player | null = null;

window.addEventListener('keydown', (event: KeyboardEvent) => {
  keys[event.key] = true;

  if ((event.code === 'Space' || event.key === ' ') && player) {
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
  player = new Player(
    canvas.width / 2 - 32,
    canvas.height - 100,
    64,
    64,
    playerImage
  );

  startGame();
});

function update(): void {
  if (!player) return;

  player.update(keys, canvas);

  for (const fireball of fireballs) {
    fireball.update();
  }

  for (let i = fireballs.length - 1; i >= 0; i--) {
    if (fireballs[i].isOutOfScreen(canvas)) {
		fireballs.splice(i, 1);
		}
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

  requestAnimationFrame(render);
}

function startGame(): void {
  setInterval(update, 1000 / 60);
  requestAnimationFrame(render);
}