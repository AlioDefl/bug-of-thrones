import { Sprite } from './sprite.ts';

export class Fireball extends Sprite {
  speedX: number;

  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    image: HTMLImageElement
  ) {
    super(x, y, width, height, image);
    this.speedX = 8;
  }

  update(): void {
    this.x += this.speedX;
  }

  isOutOfScreen(canvas: HTMLCanvasElement): boolean {
  return this.x > canvas.width;
}
}