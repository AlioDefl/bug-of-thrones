import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server, Socket } from 'socket.io';
import type { ScoreService } from '../src/server/scoreService';
import { createRoomService } from '../src/server/roomService';

interface EmittedEvent {
  event: string;
  payload: unknown;
}

function createFakeIo() {
  //contient tout les io.emit 
  const broadcastEvents: EmittedEvent[] = [];
  //contient tout les evenement envoyer un une room precise (io.to(...))
  const roomEvents = new Map<string, EmittedEvent[]>();

  const io = {
    emit(event: string, payload: unknown) {
      broadcastEvents.push({ event, payload });
    },
    to(roomId: string) {
      return {
        emit(event: string, payload: unknown) {
          const events = roomEvents.get(roomId) ?? [];
          events.push({ event, payload });
          roomEvents.set(roomId, events);
        },
      };
    },
  };

  return {
    io: io as unknown as Server,
    broadcastEvents,
    roomEvents,
  };
}

function createFakeScoreService() {
  const savedScores: Array<{ roomId: string; username: string }> = [];

  const scoreService: ScoreService = {
    savePlayerScore(roomId, player) {
      savedScores.push({ roomId, username: player.username });
    },
    emitLeaderboard() {},
  };

  return { scoreService, savedScores };
}

function createFakeSocket(id: string) {
  const emittedEvents: EmittedEvent[] = [];
  const joinedRooms: string[] = [];
  const leftRooms: string[] = [];

  const socket = {
    id,
    emit(event: string, payload: unknown) {
      emittedEvents.push({ event, payload });
    },
    join(roomId: string) {
      joinedRooms.push(roomId);
    },
    leave(roomId: string) {
      leftRooms.push(roomId);
    },
  };

  return {
    socket: socket as unknown as Socket,
    emittedEvents,
    joinedRooms,
    leftRooms,
  };
}

test('RoomService : une room solo n apparait pas dans le lobby et refuse un second joueur', () => {
  const { io } = createFakeIo();
  const { scoreService } = createFakeScoreService();
  const roomService = createRoomService(io, scoreService);

  const soloCreator = createFakeSocket('solo-creator');
  const multiCreator = createFakeSocket('multi-creator');
  const lobbyObserver = createFakeSocket('observer');

  const soloRoom = roomService.createAndRegisterRoom(Date.now(), true);
  const multiRoom = roomService.createAndRegisterRoom(Date.now(), false);

  assert.deepStrictEqual(roomService.joinRoom(soloCreator.socket, soloRoom.id, 'alice'), { ok: true });
  assert.deepStrictEqual(roomService.joinRoom(multiCreator.socket, multiRoom.id, 'bob'), { ok: true });

  roomService.publishLobbyRooms(lobbyObserver.socket);

  const lastLobbyEvent = lobbyObserver.emittedEvents[lobbyObserver.emittedEvents.length - 1];
  assert.deepStrictEqual(lastLobbyEvent, {
    event: 'lobby:rooms',
    payload: [{
      id: multiRoom.id,
      playerCount: 1,
      createdAt: multiRoom.createdAt,
    }],
  });

  const intruder = createFakeSocket('solo-intruder');
  assert.deepStrictEqual(roomService.joinRoom(intruder.socket, soloRoom.id, 'mallory'), {
    ok: false,
    message: 'Cette partie solo est privee.',
  });
  assert.deepStrictEqual(intruder.emittedEvents, []);
});

test('RoomService : une room vide est supprimée immédiatement quand le dernier joueur part', () => {
  const { io } = createFakeIo();
  const { scoreService, savedScores } = createFakeScoreService();
  const roomService = createRoomService(io, scoreService);

  const player = createFakeSocket('player-1');
  const room = roomService.createAndRegisterRoom(Date.now(), false);

  assert.deepStrictEqual(roomService.joinRoom(player.socket, room.id, 'carol'), { ok: true });
  assert.strictEqual(roomService.getRooms().has(room.id), true);

  roomService.leaveCurrentRoom(player.socket);

  assert.strictEqual(roomService.getRooms().has(room.id), false);
  assert.deepStrictEqual(savedScores, [{
    roomId: room.id,
    username: 'carol',
  }]);
});
