import {
  MovementManager,
  type MovementInput,
  type PlayerMovementState,
} from './MovementManager';
import { ScreenManager } from './ScreenManager';
import { Enemy } from '../game/Sprite/enemy';
export class ServerMovementRuntime {
  enemies: Enemy[] = [];
  private readonly movementManager = new MovementManager();
  private readonly screenManager = new ScreenManager();

  setScreenSize(width: number, height: number): void {
    this.screenManager.setSize(width, height);
  }

  updatePlayer(player: PlayerMovementState, input: MovementInput): PlayerMovementState {
    return this.movementManager.updatePlayer(
      player,
      input,
      this.screenManager.getBounds()
    );
  }
}
