import { Sprite } from './sprite.ts';

export class Enemy extends Sprite {
  id: number;
  speed: number;

  constructor(
    id: number,
    x: number,
    y: number,
    width: number,
    height: number,
    image: HTMLImageElement,
    speed: number
  ) {
    super(x, y, width, height, image);
    this.id = id;
    this.speed = speed;
  }

  draw(context: CanvasRenderingContext2D): void {
    context.save();
    context.translate(this.x + this.width / 2, this.y + this.height / 2);
    context.scale(-1, 1);
    context.drawImage(this.image, -this.width / 2, -this.height / 2, this.width, this.height);
    context.restore();
  }

  update(): void {
    this.x -= this.speed;
  }

  isOutOfScreen(): boolean {
    return this.x + this.width < 0;
  }
}
