import { Sprite } from './sprite.ts';

export class Enemy extends Sprite {
  id: number;
  speed: number;
  shootCooldown: number;
  shootRate: number;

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
    this.shootRate = 120 + Math.floor(Math.random() * 120); // entre 2s et 4s à 60fps
    this.shootCooldown = this.shootRate;
  }

  readyToShoot(): boolean {
    this.shootCooldown--;
    if (this.shootCooldown <= 0) {
      this.shootCooldown = this.shootRate;
      return true;
    }
    return false;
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
