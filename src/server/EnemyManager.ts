import { Enemy } from "../game/Sprite/enemy";
export interface EnemyState {
    id:number;
    x:number;
    y:number;
    width:number;
    height:number;
    speed:number;
}
export class EnemyManager {
    private enemies:EnemyState[];
    private nextEnemyId = 1;
    spawnEnemy(boundsWidth: number, boundsHeight: number, w: number, h: number) {
        this.enemies.push(
            id:this.nextEnemyId++,
            x: boundsWidth,
            y: boundsHeight,
            width:w,
            height: h,
            speed = 2 + Math.random() * 2;
        )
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
}