import {
  MovementManager,
  type MovementInput,
  type PlayerMovementState,
} from './MovementManager';
import { ScreenManager } from './ScreenManager';

export class ServerMovementRuntime {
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
