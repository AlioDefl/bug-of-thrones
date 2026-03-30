import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MovementManager, sanitizeMovementInput } from '../src/server/MovementManager';

test('MovementManager : joueur se déplace à droite', () => {
  const manager = new MovementManager();
  const next = manager.updatePlayer(
    { x: 100, y: 100, width: 50, height: 50, speedX: 0, speedY: 0 },
    { left: false, right: true, up: false, down: false },
    { width: 800, height: 600 },
  );
  assert.ok(next.x > 100, `x doit avoir avancé (x=${next.x})`);
  assert.strictEqual(next.y, 100, 'y ne doit pas changer');
});

test('sanitizeMovementInput : valeurs invalides corrigées', () => {
  const sanitizedInput = sanitizeMovementInput({
    left: true,
    right: 'true',
    up: false,
    down: 1,
    useMouse: true,
    mouseX: Infinity,
    mouseY: 320,
  });

  assert.deepStrictEqual(sanitizedInput, {
    left: true,
    right: false,
    up: false,
    down: false,
    useMouse: true,
    mouseX: 0,
    mouseY: 320,
  });
});
