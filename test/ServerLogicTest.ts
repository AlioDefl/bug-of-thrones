import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CollisionManager } from '../src/server/CollisionManager';
import { FireballManager } from '../src/server/FireballManager';
import { MovementManager } from '../src/server/MovementManager';
import { EnemyManager } from '../src/server/EnemyManager';

const BOUNDS = { width: 1920, height: 1080 };

// ─── TEST 1 ──────────────────────────────────────────────────────────────────
test('Joueur invincible : non touché par un ennemi au contact', () => {
  const cm = new CollisionManager();
  const result = cm.checkCollisions(
    { x: 100, y: 100, width: 50, height: 50, speedX: 0, speedY: 0 },
    true, // invincible
    [],
    [{ id: 1, type: 'grunt', x: 110, y: 110, width: 40, height: 40, speed: 2, hp: 4, maxHp: 4, hitFlash: false }],
    [],
    [],
  );
  assert.strictEqual(result.playerHit, false, 'playerHit doit être false quand le joueur est invincible');
  assert.strictEqual(result.removedEnemyIds.length, 0, "L'ennemi ne doit pas être retiré par contact sans fireball");
});

// ─── TEST 2 ──────────────────────────────────────────────────────────────────
test('Joueur invincible : non touché par une lance', () => {
  const cm = new CollisionManager();
  const result = cm.checkCollisions(
    { x: 100, y: 100, width: 50, height: 50, speedX: 0, speedY: 0 },
    true, // invincible
    [],
    [],
    [{ x: 110, y: 110, width: 40, height: 40 }],
    [],
  );
  assert.strictEqual(result.playerHit, false, 'playerHit doit être false quand le joueur est invincible');
  assert.strictEqual(result.removedLanceIndices.length, 0, 'La lance ne doit pas être consommée');
});

// ─── TEST 3 ──────────────────────────────────────────────────────────────────
test('Fireball : ennemi à 2 HP survit au premier tir, meurt au second', () => {
  const em = new EnemyManager();
  em.setTemplates([{
    type: 'tough',
    weight: 1,
    width: 50,
    height: 50,
    hp: 2,
    minSpeed: 1,
    maxSpeed: 1,
    behavior: { update() {} },
  }]);

  // Premier appel : planifie le spawn
  em.updateEnemies(BOUNDS, 0);
  // Deuxième appel à t=10s : le délai de spawn (~2-3s) est dépassé, spawn garanti
  const enemies = em.updateEnemies(BOUNDS, 10_000);
  assert.strictEqual(enemies.length, 1, 'Un ennemi doit avoir spawné');

  const enemy = enemies[0]!;
  const cm = new CollisionManager();
  const playerFarAway = { x: -500, y: -500, width: 10, height: 10, speedX: 0, speedY: 0 };

  // Première fireball : HP 2 → 1, l'ennemi survit
  const fb1 = { id: 1, x: enemy.x + 10, y: enemy.y + 10, width: 30, height: 30, speedX: 8, speedY: 0 };
  const result1 = cm.checkCollisions(playerFarAway, false, [fb1], em.getEnemies(), [], [], [], em);
  assert.strictEqual(result1.removedEnemyIds.length, 0, "L'ennemi doit survivre à HP=1");
  assert.ok(result1.removedFireballIds.includes(1), 'La fireball doit être consommée');

  // Deuxième fireball : HP 1 → 0, l'ennemi est tué
  const fb2 = { id: 2, x: enemy.x + 10, y: enemy.y + 10, width: 30, height: 30, speedX: 8, speedY: 0 };
  const result2 = cm.checkCollisions(playerFarAway, false, [fb2], em.getEnemies(), [], [], [], em);
  assert.ok(result2.removedEnemyIds.includes(enemy.id), "L'ennemi doit être retiré à HP=0");
});

// ─── TEST 4 ──────────────────────────────────────────────────────────────────
test('FireballManager mode click : direction correcte vers la cible', () => {
  const fm = new FireballManager();
  fm.setConfig(1, 20); // fireRate=1 frame, size=20px
  fm.setFireMode('click');

  // Cible à droite et en bas du joueur
  fm.queueClickShot(600, 500);
  const player = { x: 100, y: 200, width: 50, height: 50, speedX: 0, speedY: 0 };
  const fireballs = fm.updateProjectiles(player, BOUNDS);

  assert.strictEqual(fireballs.length, 1, 'Une seule fireball doit être créée');
  assert.ok(fireballs[0]!.speedX > 0, 'La fireball doit aller vers la droite (cible à droite)');
  assert.ok(fireballs[0]!.speedY > 0, 'La fireball doit descendre (cible en bas)');

  // Norme de la vitesse = projectileSpeed (8)
  const norm = Math.hypot(fireballs[0]!.speedX, fireballs[0]!.speedY);
  assert.ok(Math.abs(norm - 8) < 0.01, `La norme doit être 8 (obtenu: ${norm.toFixed(3)})`);
});

// ─── TEST 5 ──────────────────────────────────────────────────────────────────
test('CollisionManager : bonus invincibilité ramassé quand le joueur le touche', () => {
  const cm = new CollisionManager();
  const player = { x: 100, y: 100, width: 50, height: 50, speedX: 0, speedY: 0 };
  const inv = { id: 7, x: 110, y: 110, width: 40, height: 40 };

  const result = cm.checkCollisions(player, false, [], [], [], [], [inv]);
  assert.ok(result.removedInvincibleIds.includes(7), 'Le bonus doit être ramassé (id présent dans removedInvincibleIds)');
  assert.strictEqual(result.playerHit, false, 'Ramasser un bonus ne doit pas blesser le joueur');
});

// ─── TEST 6 ──────────────────────────────────────────────────────────────────
test('CollisionManager : bonus invincibilité non ramassé quand le joueur est loin', () => {
  const cm = new CollisionManager();
  const player = { x: 0, y: 0, width: 50, height: 50, speedX: 0, speedY: 0 };
  const inv = { id: 8, x: 500, y: 500, width: 40, height: 40 };

  const result = cm.checkCollisions(player, false, [], [], [], [], [inv]);
  assert.strictEqual(result.removedInvincibleIds.length, 0, 'Le bonus ne doit pas être ramassé à distance');
});

// ─── TEST 7 ──────────────────────────────────────────────────────────────────
test('MovementManager : joueur bloqué aux 4 bords', () => {
  const mm = new MovementManager();
  const bounds = { width: 800, height: 600 };
  const size = { width: 50, height: 50 };

  // Bord gauche : position hors écran, vitesse vers la gauche
  const left = mm.updatePlayer(
    { x: -100, y: 300, speedX: -10, speedY: 0, ...size },
    { left: true, right: false, up: false, down: false },
    bounds,
  );
  assert.ok(left.x >= 0, `Ne doit pas sortir à gauche (x=${left.x})`);

  // Bord droit : position hors écran, vitesse vers la droite
  const right = mm.updatePlayer(
    { x: 900, y: 300, speedX: 10, speedY: 0, ...size },
    { left: false, right: true, up: false, down: false },
    bounds,
  );
  assert.ok(right.x + size.width <= bounds.width, `Ne doit pas sortir à droite (x=${right.x})`);

  // Bord haut : position hors écran, vitesse vers le haut
  const top = mm.updatePlayer(
    { x: 300, y: -100, speedX: 0, speedY: -10, ...size },
    { left: false, right: false, up: true, down: false },
    bounds,
  );
  assert.ok(top.y >= 0, `Ne doit pas sortir en haut (y=${top.y})`);

  // Bord bas : position hors écran, vitesse vers le bas
  const bottom = mm.updatePlayer(
    { x: 300, y: 700, speedX: 0, speedY: 10, ...size },
    { left: false, right: false, up: false, down: true },
    bounds,
  );
  assert.ok(bottom.y + size.height <= bounds.height, `Ne doit pas sortir en bas (y=${bottom.y})`);
});

// ─── TEST 8 ──────────────────────────────────────────────────────────────────
test('Lance multi : une lance consommée par P1 ne touche pas P2 dans le même tick', () => {
  const cm = new CollisionManager();
  const lance = { x: 200, y: 200, width: 60, height: 20 };

  const p1 = { x: 200, y: 200, width: 50, height: 50, speedX: 0, speedY: 0 };
  const p2 = { x: 200, y: 200, width: 50, height: 50, speedX: 0, speedY: 0 };

  // Tick P1 : voit la lance → elle le touche
  const allRemovedLanceIndices = new Set<number>();
  const lanceSnapshot = [lance];

  const r1 = cm.checkCollisions(p1, false, [], [], lanceSnapshot, []);
  assert.strictEqual(r1.removedLanceIndices.length, 1, 'P1 doit être touché par la lance');
  assert.strictEqual(r1.playerHit, true, 'P1 doit perdre une vie');

  for (const idx of r1.removedLanceIndices) allRemovedLanceIndices.add(idx);

  // Tick P2 : lances filtrées selon allRemovedLanceIndices (comportement du serveur corrigé)
  const activeLanceMap: number[] = [];
  const activeLances = lanceSnapshot.flatMap((l, i) => {
    if (allRemovedLanceIndices.has(i)) return [];
    activeLanceMap.push(i);
    return [l];
  });

  const r2 = cm.checkCollisions(p2, false, [], [], activeLances, []);
  assert.strictEqual(r2.removedLanceIndices.length, 0, 'La lance déjà consommée ne doit pas toucher P2');
  assert.strictEqual(r2.playerHit, false, 'P2 ne doit pas perdre une vie');
});

// ─── TEST 10 ─────────────────────────────────────────────────────────────────
test('Multi : deux joueurs au même endroit, un seul ramasse le cœur', () => {
  const cm = new CollisionManager();
  const heart = { id: 1, x: 200, y: 200, width: 40, height: 40 };
  let hearts = [heart];
  const p1 = { x: 200, y: 200, width: 50, height: 50, speedX: 0, speedY: 0 };
  const p2 = { x: 200, y: 200, width: 50, height: 50, speedX: 0, speedY: 0 };

  const r1 = cm.checkCollisions(p1, false, [], [], [], hearts);
  if (r1.removedHeartIds.length > 0) {
    hearts = hearts.filter(h => !r1.removedHeartIds.includes(h.id));
  }
  const r2 = cm.checkCollisions(p2, false, [], [], [], hearts);

  assert.strictEqual(r1.removedHeartIds.length, 1, 'P1 ramasse le cœur');
  assert.strictEqual(r2.removedHeartIds.length, 0, 'P2 ne peut pas ramasser le même cœur');
});

// ─── TEST 9 ──────────────────────────────────────────────────────────────────
// Reproduit fidèlement la formule de index.ts:666-671
// SURVIVAL_SCORE_INTERVAL_MS = 1000, points = floor(remainder / 1000), modulo conservé
function applySurvivalScore(score: number, remainder: number, deltaMs: number) {
  remainder += deltaMs;
  if (remainder >= 1000) {
    score += Math.floor(remainder / 1000);
    remainder %= 1000;
  }
  return { score, remainder };
}

test('Score survie : +1 pt/s, modulo du reste conservé entre les ticks', () => {
  // Cas 1 : 2 500 ms d'un coup → 2 pts, 500 ms de reste
  const c1 = applySurvivalScore(0, 0, 2500);
  assert.strictEqual(c1.score, 2, '2 500 ms → 2 pts');
  assert.strictEqual(c1.remainder, 500, 'Reste 500 ms');

  // Cas 2 : exactement 1 000 ms → 1 pt, reste = 0
  const c2 = applySurvivalScore(0, 0, 1000);
  assert.strictEqual(c2.score, 1, '1 000 ms → 1 pt');
  assert.strictEqual(c2.remainder, 0, 'Reste 0 ms');

  // Cas 3 : 999 ms → 0 pt (seuil non atteint), reste = 999
  const c3 = applySurvivalScore(0, 0, 999);
  assert.strictEqual(c3.score, 0, '999 ms → 0 pt');
  assert.strictEqual(c3.remainder, 999, 'Reste 999 ms');

  // Cas 4 : deux ticks consécutifs de 600 ms → 1 pt au second tick
  const t1 = applySurvivalScore(0, 0, 600);
  assert.strictEqual(t1.score, 0, 'Tick 1 (600 ms) → 0 pt');
  const t2 = applySurvivalScore(t1.score, t1.remainder, 600);
  assert.strictEqual(t2.score, 1, 'Tick 2 (600 ms) → 1 pt cumulé');
  assert.strictEqual(t2.remainder, 200, 'Reste 200 ms après 1 200 ms cumulées');
});
