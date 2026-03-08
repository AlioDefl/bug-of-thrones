import { Sprite } from './sprite';

export class Enemy extends Sprite {
  speed: number;

  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    image: HTMLImageElement,
    speed: number
  ) {
    super(x, y, width, height, image);
    this.speed = speed;
  }

  update(): void {
    // Déplacement de droite vers la gauche
    this.x -= this.speed;
  }

  isOutOfScreen(): boolean {
    return this.x + this.width < 0;
  }
}
