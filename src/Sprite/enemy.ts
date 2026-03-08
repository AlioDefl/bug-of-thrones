import { Sprite } from "./sprite";
export class Enemy extends Sprite {
  speed: number;

  constructor(x: number, y: number, speed: number) {
    super(x, y);
    this.speed = speed;
  }

  update() {
    this.y += this.speed;
  }
}