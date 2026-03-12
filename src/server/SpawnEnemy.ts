import { Enemy } from "../game/Sprite/enemy";
export function spawnEnemy(canvas: HTMLCanvasElement, enemyImage: HTMLImageElement,enemies: Enemy[]) {
    const targetHeight = Math.round(canvas.height * 0.22);
	const spriteHeight = Math.round(canvas.height * 0.08);
	const fireballSize = Math.round(spriteHeight * 0.5);

    const ratio = enemyImage.naturalWidth / enemyImage.naturalHeight;
    const targetWidth = Math.round(targetHeight * ratio);

    const x = canvas.width;
    const y = Math.random() * (canvas.height - targetHeight);
    const speed = 2 + Math.random() * 2;

    const enemy = new Enemy(x, y, targetWidth, targetHeight, enemyImage, speed);
    enemies.push(enemy);
}