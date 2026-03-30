import type { ParallaxLayer } from '../Sprite/parallaxLayer';
import type { GameRuntimeState } from './types';

export interface GameRenderAssets {
	playerImage: HTMLImageElement;
	enemyImage: HTMLImageElement;
	goblinGiantImage: HTMLImageElement;
	oiseauImage: HTMLImageElement;
	pegaseImage: HTMLImageElement;
	fireballImage: HTMLImageElement;
	lanceImage: HTMLImageElement;
	heartImage: HTMLImageElement;
	invincibleImage: HTMLImageElement;
}

interface CreateGameRendererOptions {
	canvas: HTMLCanvasElement;
	context: CanvasRenderingContext2D;
	scaleX: number;
	scaleY: number;
	state: GameRuntimeState;
	layers: ParallaxLayer[];
	assets: GameRenderAssets;
}

export function createGameRenderer({
	canvas,
	context,
	scaleX,
	scaleY,
	state,
	layers,
	assets,
}: CreateGameRendererOptions) {
	const offscreen = document.createElement('canvas');
	const offscreenContext = offscreen.getContext('2d');
	function updateLayers(): void {
		for (const layer of layers) {
			layer.update();
		}
	}

	function drawUI(): void {
		context.fillStyle = '#fff';
		context.font = '20px monospace';
		context.textAlign = 'start';

		if (state.serverGameState !== null && state.mySocketId !== null) {
			const myState = state.serverGameState.players[state.mySocketId];
			const lives = myState?.lives ?? 0;
			const score = myState?.score ?? 0;
			const scoreText = `Score: ${score}`;
			context.fillText(scoreText, 10, 30);
			const scoreWidth = context.measureText(scoreText).width;
			context.fillText('Vies: ' + '❤️'.repeat(Math.max(0, lives)), 10 + scoreWidth + 24, 30);

			let yOffset = 60;
			for (const [id, playerState] of Object.entries(state.serverGameState.players)) {
				if (id !== state.mySocketId) {
					context.fillText(
						`${playerState.username}: ` + '❤️'.repeat(Math.max(0, playerState.lives)),
						10,
						yOffset
					);
					yOffset += 30;
				}
			}
		}
	}

	function render(): void {
		context.clearRect(0, 0, canvas.width, canvas.height);

		for (const layer of layers) {
			layer.draw(context, canvas.width);
		}

		if (state.serverGameState !== null) {
			for (const [id, playerState] of Object.entries(state.serverGameState.players)) {
				const sx = Math.round(playerState.x * scaleX);
				const sy = Math.round(playerState.y * scaleY);
				const sw = Math.round(playerState.width * scaleX);
				const sh = Math.round(playerState.height * scaleY);

				if (!playerState.invincible || Math.floor(Date.now() / 100) % 2 === 0) {
					context.drawImage(assets.playerImage, sx, sy, sw, sh);
				}

				if (id !== state.mySocketId) {
					context.fillStyle = '#ffff00';
					context.font = '14px monospace';
					context.textAlign = 'center';
					context.fillText(playerState.username, sx + sw / 2, sy - 5);
					context.textAlign = 'start';
				}

				for (const fireball of playerState.fireballs) {
					context.drawImage(
						assets.fireballImage,
						Math.round(fireball.x * scaleX),
						Math.round(fireball.y * scaleY),
						Math.round(fireball.width * scaleX),
						Math.round(fireball.height * scaleY)
					);
				}
			}

			for (const enemy of state.serverGameState.enemies) {
				const enemyImage =
					enemy.type === 'goblin_giant'
						? assets.goblinGiantImage
						: enemy.type === 'waver'
							? assets.oiseauImage
							: enemy.type === 'grunt'
								? assets.pegaseImage
								: assets.enemyImage;
				const ex = Math.round(enemy.x * scaleX);
				const ey = Math.round(enemy.y * scaleY);
				const ew = Math.round(enemy.width * scaleX);
				const eh = Math.round(enemy.height * scaleY);
				const shouldMirror = enemy.type !== 'grunt' && enemy.type !== 'waver';

				if (enemy.hitFlash) {
					if (!offscreenContext) {
						if (shouldMirror) {
							context.save();
							context.translate(ex + ew / 2, ey + eh / 2);
							context.scale(-1, 1);
							context.drawImage(enemyImage, -ew / 2, -eh / 2, ew, eh);
							context.restore();
						} else {
							context.drawImage(enemyImage, ex, ey, ew, eh);
						}
					} else {
						if (offscreen.width !== ew) offscreen.width = ew;
						if (offscreen.height !== eh) offscreen.height = eh;
						offscreenContext.clearRect(0, 0, ew, eh);

						if (shouldMirror) {
							offscreenContext.save();
							offscreenContext.translate(ew / 2, eh / 2);
							offscreenContext.scale(-1, 1);
							offscreenContext.drawImage(enemyImage, -ew / 2, -eh / 2, ew, eh);
							offscreenContext.restore();
						} else {
							offscreenContext.drawImage(enemyImage, 0, 0, ew, eh);
						}

						offscreenContext.globalCompositeOperation = 'source-atop';
						offscreenContext.fillStyle = 'rgba(255, 0, 0, 0.45)';
						offscreenContext.fillRect(0, 0, ew, eh);
						offscreenContext.globalCompositeOperation = 'source-over';

						context.drawImage(offscreen, ex, ey);
					}
				} else if (shouldMirror) {
					context.save();
					context.translate(ex + ew / 2, ey + eh / 2);
					context.scale(-1, 1);
					context.drawImage(enemyImage, -ew / 2, -eh / 2, ew, eh);
					context.restore();
				} else {
					context.drawImage(enemyImage, ex, ey, ew, eh);
				}

				if (enemy.hp < enemy.maxHp) {
					const barWidth = ew;
					const barHeight = Math.max(4, Math.round(4 * scaleY));
					const barX = ex;
					const barY = ey - barHeight - 2;
					const fillWidth = Math.round(barWidth * (enemy.hp / enemy.maxHp));

					context.fillStyle = '#550000';
					context.fillRect(barX, barY, barWidth, barHeight);
					context.fillStyle = '#e03030';
					context.fillRect(barX, barY, fillWidth, barHeight);
				}
			}

			for (const lance of state.serverGameState.lances) {
				const lx = Math.round(lance.x * scaleX);
				const ly = Math.round(lance.y * scaleY);
				const lw = Math.round(lance.width * scaleX);
				const lh = Math.round(lance.height * scaleY);

				if (lance.angle !== undefined) {
					context.save();
					context.translate(lx + lw / 2, ly + lh / 2);
					context.rotate(lance.angle + Math.PI);
					context.drawImage(assets.lanceImage, -lw / 2, -lh / 2, lw, lh);
					context.restore();
				} else {
					context.drawImage(assets.lanceImage, lx, ly, lw, lh);
				}
			}

			for (const heart of state.serverGameState.hearts) {
				context.drawImage(
					assets.heartImage,
					Math.round(heart.x * scaleX),
					Math.round(heart.y * scaleY),
					Math.round(heart.width * scaleX),
					Math.round(heart.height * scaleY)
				);
			}

			for (const invincible of state.serverGameState.invincibles) {
				context.drawImage(
					assets.invincibleImage,
					Math.round(invincible.x * scaleX),
					Math.round(invincible.y * scaleY),
					Math.round(invincible.width * scaleX),
					Math.round(invincible.height * scaleY)
				);
			}
		}

		drawUI();
	}

	return {
		updateLayers,
		render,
	};
}
