import { before, test } from 'node:test';
import assert from 'node:assert/strict';

// Doit être positionné avant l'import dynamique du module db,
// car DB_PATH est évalué au chargement du module.
process.env['DB_PATH'] = ':memory:';

type DbModule = typeof import('../src/server/db.ts');
let dbModule: DbModule | null = null;

function getDbModule(): DbModule {
  if (dbModule === null) {
    throw new Error('Le module DB n’a pas été initialisé.');
  }
  return dbModule;
}

before(() => {
  return import('../src/server/db.ts').then((module) => {
    dbModule = module;
    module.connectDb();
  });
});

test('DB : saveScore enregistre un score récupérable via getTopScores', () => {
  const { saveScore, getTopScores } = getDbModule();
  saveScore({ username: 'alice', score: 1500, roomId: 'room-test' });
  saveScore({ username: 'bob',   score: 800,  roomId: 'room-test' });
  saveScore({ username: 'carol', score: 2000, roomId: 'room-test' });

  const top = getTopScores(10);

  assert.strictEqual(top.length, 3, '3 scores doivent être présents');
  assert.strictEqual(top[0]!.username, 'carol', 'Le meilleur score doit être en premier');
  assert.strictEqual(top[0]!.score, 2000, 'Le score de carol doit être 2000');
  assert.strictEqual(top[1]!.username, 'alice', 'Le deuxième score doit être alice');
  assert.strictEqual(top[2]!.username, 'bob',   'Le troisième score doit être bob');
});

test('DB : getTopScores respecte la limite demandée', () => {
  const { getTopScores } = getDbModule();
  // La base contient déjà 3 scores (du test précédent, même instance en mémoire)
  const top1 = getTopScores(1);
  assert.strictEqual(top1.length, 1, 'getTopScores(1) doit retourner exactement 1 entrée');
  assert.strictEqual(top1[0]!.username, 'carol', 'Le seul résultat doit être le meilleur score');
});
