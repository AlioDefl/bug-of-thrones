import { Sprite } from './sprite';

export class Player extends Sprite {
  speedX: number;
  speedY: number;
  acceleration: number;
  friction: number;
  maxSpeed: number;

  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    image: HTMLImageElement
  ) {
    super(x, y, width, height, image);

    this.speedX = 0;
    this.speedY = 0;
    this.acceleration = 0.4;
    this.friction = 0.9;
    this.maxSpeed = 5;
  }

  update(keys: Record<string, boolean>, canvas: HTMLCanvasElement): void {
    if (keys['ArrowLeft'] || keys['q']) {
      this.speedX -= this.acceleration;
    }

    if (keys['ArrowRight'] || keys['d']) {
      this.speedX += this.acceleration;
    }

    if (keys['ArrowUp'] || keys['z']) {
      this.speedY -= this.acceleration;
    }

    if (keys['ArrowDown'] || keys['s']) {
      this.speedY += this.acceleration;
    }

    this.speedX *= this.friction;
    this.speedY *= this.friction;

    if (this.speedX > this.maxSpeed) this.speedX = this.maxSpeed;
    if (this.speedX < -this.maxSpeed) this.speedX = -this.maxSpeed;
    if (this.speedY > this.maxSpeed) this.speedY = this.maxSpeed;
    if (this.speedY < -this.maxSpeed) this.speedY = -this.maxSpeed;

    this.x += this.speedX;
    this.y += this.speedY;

    if (this.x < 0) {
      this.x = 0;
      this.speedX = 0;
    }

    if (this.y < 0) {
      this.y = 0;
      this.speedY = 0;
    }

    if (this.x + this.width > canvas.width) {
      this.x = canvas.width - this.width;
      this.speedX = 0;
    }

    if (this.y + this.height > canvas.height) {
      this.y = canvas.height - this.height;
      this.speedY = 0;
    }
  }
}