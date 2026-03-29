import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as ioc } from 'socket.io-client';
import type { LobbyRoomSummary } from '../src/shared/types';

process.env['DB_PATH'] = ':memory:';

type ServerModule = typeof import('../src/server/index.ts');
type DbModule = typeof import('../src/server/db.ts');

let setupGame: ServerModule['setupGame'] | null = null;
let getTopScores: DbModule['getTopScores'] | null = null;
let httpServer: ReturnType<typeof createServer> | null = null;
let testIo: Server | null = null;
let stopGame: (() => void) | null = null;
let port = 0;
const HOST = '127.0.0.1';
const clients: Array<ReturnType<typeof ioc>> = [];
let listenFailure: Error | null = null;
let serverListening = false;

function getSetupGame(): ServerModule['setupGame'] {
  if (setupGame === null) {
    throw new Error('Le module serveur n’a pas été initialisé.');
  }
  return setupGame;
}

function getTopScoresFn(): DbModule['getTopScores'] {
  if (getTopScores === null) {
    throw new Error('Le module DB n’a pas été initialisé.');
  }
  return getTopScores;
}

before(() => {
  return import('../src/server/index.ts')
    .then((serverModule) => {
      setupGame = serverModule.setupGame;
      return import('../src/server/db.ts');
    })
    .then((dbModule) => {
      getTopScores = dbModule.getTopScores;
      dbModule.connectDb();

      httpServer = createServer();
      testIo = new Server(httpServer, { cors: { origin: true } });
      stopGame = getSetupGame()(testIo);

      return new Promise<void>((resolve) => {
        const handleListenError = (error: Error) => {
          listenFailure = error;
          resolve();
        };

        httpServer!.once('error', handleListenError);
        httpServer!.listen(0, HOST, () => {
          serverListening = true;
          httpServer!.removeListener('error', handleListenError);
          port = (httpServer!.address() as AddressInfo).port;
          resolve();
        });
      });
    });
});

function createClient() {
  const client = ioc(`http://${HOST}:${port}`, { autoConnect: false });
  clients.push(client);
  return client;
}

function waitForDelay(delayMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}

function skipIfSocketServerUnavailable(context: { skip: (message?: string) => void }): boolean {
  if (!listenFailure) return false;

  context.skip(`Socket integration disabled in this environment: ${listenFailure.message}`);
  return true;
}

function waitForEvent<T>(
  socket: ReturnType<typeof ioc>,
  event: string,
  timeoutMs = 2000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for "${event}"`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

after(() => {
  stopGame?.();

  for (const client of clients) {
    client.disconnect();
  }

  const closeIo = testIo
    ? new Promise<void>((resolve) => {
        testIo!.close(() => resolve());
      })
    : Promise.resolve();

  return closeIo.then(() => {
    if (!httpServer || !serverListening) return;

    return new Promise<void>((resolve, reject) => {
      httpServer!.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  });
});

// ─── TEST 1 ──────────────────────────────────────────────────────────────────
test('Waiting : 1 joueur → game:state avec waiting=true', (context) => {
  if (skipIfSocketServerUnavailable(context)) return;

  const client = createClient();
  const connected = waitForEvent(client, 'connect');
  client.connect();

  return connected
    .then(() => {
      client.emit('game:createAndJoin', { username: 'alice' });
      return waitForEvent<{ waiting?: boolean }>(client, 'game:state');
    })
    .then((state) => {
      assert.strictEqual(state.waiting, true, 'waiting doit être true avec 1 seul joueur');
    })
    .finally(() => {
      client.disconnect();
    });
});

// ─── TEST 2 ──────────────────────────────────────────────────────────────────
test('Disconnect : score sauvegardé en base quand un joueur quitte', (context) => {
  if (skipIfSocketServerUnavailable(context)) return;

  const p1 = createClient();
  const p2 = createClient();
  const p1Connected = waitForEvent(p1, 'connect');
  const p2Connected = waitForEvent(p2, 'connect');

  p1.connect();
  p2.connect();

  return p1Connected
    .then(() => p2Connected)
    .then(() => {
      p1.emit('game:createAndJoin', { username: 'bob' });
      return waitForEvent<{ roomId: string }>(p1, 'game:joined');
    })
    .then((joined) => {
      p2.emit('game:joinRoom', { roomId: joined.roomId, username: 'carol' });
      return waitForEvent(p2, 'game:joined');
    })
    .then(() => waitForDelay(100))
    .then(() => {
      p1.emit('game:leaveRoom');
      return waitForDelay(200);
    })
    .then(() => {
      const scores = getTopScoresFn()(10);
      const saved = scores.find((s) => s.username === 'bob');
      assert.ok(saved !== undefined, 'Le score de bob doit être sauvegardé en base');
    })
    .finally(() => {
      p1.disconnect();
      p2.disconnect();
    });
});

test('Lobby : une room solo ne remonte pas dans la liste publique', (context) => {
  if (skipIfSocketServerUnavailable(context)) return;

  const creator = createClient();
  const observer = createClient();
  const creatorConnected = waitForEvent(creator, 'connect');
  const observerConnected = waitForEvent(observer, 'connect');

  creator.connect();
  observer.connect();

  return creatorConnected
    .then(() => observerConnected)
    .then(() => {
      creator.emit('game:createAndJoin', { username: 'solo-owner', solo: true });
      return waitForEvent<{ roomId: string }>(creator, 'game:joined');
    })
    .then((joined) => {
      const roomsPromise = waitForEvent<LobbyRoomSummary[]>(observer, 'lobby:rooms');
      observer.emit('lobby:list');
      return roomsPromise.then((rooms) => ({ rooms, roomId: joined.roomId }));
    })
    .then(({ rooms, roomId }) => {
      assert.ok(rooms.every((room) => room.id !== roomId), 'Une room solo ne doit pas apparaitre dans le lobby');
    })
    .finally(() => {
      creator.disconnect();
      observer.disconnect();
    });
});

test('Join : un second joueur ne peut pas rejoindre une room solo', (context) => {
  if (skipIfSocketServerUnavailable(context)) return;

  const creator = createClient();
  const intruder = createClient();
  const creatorConnected = waitForEvent(creator, 'connect');
  const intruderConnected = waitForEvent(intruder, 'connect');

  creator.connect();
  intruder.connect();

  return creatorConnected
    .then(() => intruderConnected)
    .then(() => {
      creator.emit('game:createAndJoin', { username: 'solo-owner', solo: true });
      return waitForEvent<{ roomId: string }>(creator, 'game:joined');
    })
    .then((joined) => {
      const joinError = waitForEvent<{ message?: string }>(intruder, 'game:joinError');
      intruder.emit('game:joinRoom', { roomId: joined.roomId, username: 'mallory' });
      return joinError;
    })
    .then((payload) => {
      assert.strictEqual(payload.message, 'Cette partie solo est privee.');
    })
    .finally(() => {
      creator.disconnect();
      intruder.disconnect();
    });
});

test('Disconnect : le joueur restant reçoit player_left puis waiting=true', (context) => {
  if (skipIfSocketServerUnavailable(context)) return;

  const p1 = createClient();
  const p2 = createClient();
  const p1Connected = waitForEvent(p1, 'connect');
  const p2Connected = waitForEvent(p2, 'connect');

  p1.connect();
  p2.connect();

  return p1Connected
    .then(() => p2Connected)
    .then(() => {
      p1.emit('game:createAndJoin', { username: 'alice' });
      return waitForEvent<{ roomId: string }>(p1, 'game:joined');
    })
    .then((joined) => {
      p2.emit('game:joinRoom', { roomId: joined.roomId, username: 'bob' });
      return waitForEvent(p2, 'game:joined');
    })
    .then(() => {
      const playerLeft = waitForEvent<{ id: string }>(p1, 'player_left');
      const waitingState = waitForEvent<{ waiting?: boolean }>(p1, 'game:state');
      const leavingSocketId = p2.id;
      p2.disconnect();
      return Promise.all([playerLeft, waitingState]).then(([payload, state]) => ({ payload, state, leavingSocketId }));
    })
    .then(({ payload, state, leavingSocketId }) => {
      assert.strictEqual(payload.id, leavingSocketId);
      assert.strictEqual(state.waiting, true, 'Le joueur restant doit repasser en waiting');
    })
    .finally(() => {
      p1.disconnect();
      p2.disconnect();
    });
});
