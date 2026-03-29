export interface GameDom {
	gameView: HTMLElement;
	canvas: HTMLCanvasElement;
	context: CanvasRenderingContext2D;
	pauseMenu: HTMLElement | null;
	gameoverMenu: HTMLElement | null;
	waitingOverlay: HTMLElement | null;
	waitingRoomCode: HTMLElement | null;
	gameoverScore: HTMLElement | null;
	resumeButton: HTMLButtonElement | null;
	quitButton: HTMLButtonElement | null;
	retryButton: HTMLButtonElement | null;
	mainmenuButton: HTMLButtonElement | null;
	modeAutoInput: HTMLInputElement | null;
	moveModeMouseInput: HTMLInputElement | null;
}

export interface GameMenuHandlers {
	onResume: () => void;
	onQuit: () => void;
	onRetry: () => void;
	onMainMenu: () => void;
}

export function getGameDom(): GameDom | null {
	const gameView = document.querySelector<HTMLElement>('#game-view');
	const canvas = document.querySelector<HTMLCanvasElement>('#gameCanvas');
	if (!gameView || !canvas) return null;

	const context = canvas.getContext('2d');
	if (!context) return null;

	return {
		gameView,
		canvas,
		context,
		pauseMenu: document.querySelector<HTMLElement>('#pause-menu'),
		gameoverMenu: document.querySelector<HTMLElement>('#gameover-menu'),
		waitingOverlay: document.querySelector<HTMLElement>('#waiting-overlay'),
		waitingRoomCode: document.querySelector<HTMLElement>('#waiting-room-code'),
		gameoverScore: document.querySelector<HTMLElement>('#gameover-score'),
		resumeButton: document.querySelector<HTMLButtonElement>('#resume-button'),
		quitButton: document.querySelector<HTMLButtonElement>('#quit-button'),
		retryButton: document.querySelector<HTMLButtonElement>('#retry-button'),
		mainmenuButton: document.querySelector<HTMLButtonElement>('#mainmenu-button'),
		modeAutoInput: document.querySelector<HTMLInputElement>('#mode-auto'),
		moveModeMouseInput: document.querySelector<HTMLInputElement>('#move-mode-mouse'),
	};
}

export function initializeGameUi(dom: GameDom): void {
	dom.gameView.classList.remove('hidden');
	setPauseMenuVisible(dom, false);
	setGameOverVisible(dom, { visible: false, score: 0 });
	setWaitingOverlayVisible(dom, false);
}

export function setPauseMenuVisible(dom: GameDom, isVisible: boolean): void {
	dom.pauseMenu?.classList.toggle('hidden', !isVisible);
}

export function setGameOverVisible(dom: GameDom, options: { visible: boolean; score: number }): void {
	dom.gameoverMenu?.classList.toggle('hidden', !options.visible);
	if (dom.gameoverScore) {
		dom.gameoverScore.textContent = options.visible ? `Score final : ${options.score}` : '';
	}
}

export function setWaitingOverlayVisible(dom: GameDom, isVisible: boolean): void {
	dom.waitingOverlay?.classList.toggle('hidden', !isVisible);
}

export function setWaitingRoomCode(dom: GameDom, roomId: string): void {
	if (dom.waitingRoomCode) {
		dom.waitingRoomCode.textContent = roomId;
	}
}

export function hideGameView(dom: GameDom): void {
	dom.gameView.classList.add('hidden');
}

export function bindGameMenuButtons(
	dom: GameDom,
	handlers: GameMenuHandlers,
	signal: AbortSignal
): void {
	dom.resumeButton?.addEventListener('click', handlers.onResume, { signal });
	dom.quitButton?.addEventListener('click', handlers.onQuit, { signal });
	dom.retryButton?.addEventListener('click', handlers.onRetry, { signal });
	dom.mainmenuButton?.addEventListener('click', handlers.onMainMenu, { signal });
}
