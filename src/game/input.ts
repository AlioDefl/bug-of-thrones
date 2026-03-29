import type { GameRuntimeState } from './types';

interface MovementPayload {
	left: boolean;
	right: boolean;
	up: boolean;
	down: boolean;
	useMouse: boolean;
	mouseX: number;
	mouseY: number;
}

interface CreateGameInputOptions {
	canvas: HTMLCanvasElement;
	modeAutoInput: HTMLInputElement | null;
	moveModeMouseInput: HTMLInputElement | null;
	state: GameRuntimeState;
	scaleX: number;
	scaleY: number;
	onPauseToggle: (isPaused: boolean) => void;
	onClickShoot: (x: number, y: number) => void;
}

export function createGameInput({
	canvas,
	modeAutoInput,
	moveModeMouseInput,
	state,
	scaleX,
	scaleY,
	onPauseToggle,
	onClickShoot,
}: CreateGameInputOptions) {
	const keys: Record<string, boolean> = {};

	function clearKeys(): void {
		for (const key of Object.keys(keys)) {
			keys[key] = false;
		}
	}

	function handleKeyDown(event: KeyboardEvent): void {
		if (event.key === 'Escape') {
			state.isPaused = !state.isPaused;
			onPauseToggle(state.isPaused);
			return;
		}

		if (state.movementMode !== 'keyboard') return;
		keys[event.key] = true;
	}

	function handleKeyUp(event: KeyboardEvent): void {
		if (state.movementMode !== 'keyboard') return;
		keys[event.key] = false;
	}

	function handleMouseMove(event: MouseEvent): void {
		if (state.movementMode !== 'mouse') return;
		state.mouseX = event.clientX;
		state.mouseY = event.clientY;
	}

	function handleClick(event: MouseEvent): void {
		if (state.gameOver || state.isPaused || state.modeShootAuto) return;

		const rect = canvas.getBoundingClientRect();
		const canvasX = (event.clientX - rect.left) * (canvas.width / rect.width);
		const canvasY = (event.clientY - rect.top) * (canvas.height / rect.height);

		onClickShoot(canvasX / scaleX, canvasY / scaleY);
	}

	function mount(): void {
		window.addEventListener('keydown', handleKeyDown);
		window.addEventListener('keyup', handleKeyUp);
		canvas.addEventListener('mousemove', handleMouseMove);
		canvas.addEventListener('click', handleClick);
	}

	function unmount(): void {
		window.removeEventListener('keydown', handleKeyDown);
		window.removeEventListener('keyup', handleKeyUp);
		canvas.removeEventListener('mousemove', handleMouseMove);
		canvas.removeEventListener('click', handleClick);
	}

	function syncControlSettings(): boolean {
		const nextModeShootAuto = modeAutoInput?.checked ?? false;
		const nextMovementMode = moveModeMouseInput?.checked ? 'mouse' : 'keyboard';

		if (nextMovementMode !== state.movementMode) {
			state.movementMode = nextMovementMode;
			clearKeys();
		}

		const shootModeChanged = nextModeShootAuto !== state.modeShootAuto;
		state.modeShootAuto = nextModeShootAuto;
		return shootModeChanged;
	}

	function getMovementPayload(): MovementPayload {
		return {
			left: Boolean(keys['ArrowLeft'] || keys['q']),
			right: Boolean(keys['ArrowRight'] || keys['d']),
			up: Boolean(keys['ArrowUp'] || keys['z']),
			down: Boolean(keys['ArrowDown'] || keys['s']),
			useMouse: state.movementMode === 'mouse',
			mouseX: state.mouseX / scaleX,
			mouseY: state.mouseY / scaleY,
		};
	}

	return {
		mount,
		unmount,
		syncControlSettings,
		getMovementPayload,
	};
}
