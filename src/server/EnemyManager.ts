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
    private enemies:EnemyState[] = [];
    private nextEnemyId = 1;
    spawnEnemy(boundsWidth: number, boundsHeight: number, w: number, h: number) {
        this.enemies.push({
            id:this.nextEnemyId++,
            x: boundsWidth,
            y: boundsHeight,
            width:w,
            height: h,
            speed: 2 + Math.random() * 2
        });
        
    }
}