import { type Server } from 'socket.io';
import { sanitizeUsername } from './gameUtils';
import { parseDifficultyLevel } from '../shared/types';
import { sanitizeMovementInput } from './MovementManager';
import type { RoomService } from './roomService';
import type { ScoreService } from './scoreService';
import type { CreateAndJoinPayload, JoinRoomPayload } from './types';

interface RegisterSocketHandlersOptions {
  io: Server;
  roomService: RoomService;
  scoreService: ScoreService;
}

export function registerSocketHandlers({
  io,
  roomService,
  scoreService,
}: RegisterSocketHandlersOptions): void {
  io.on('connection', socket => {
    console.log(`[socket] connected: ${socket.id}`);
    roomService.publishLobbyRooms(socket);

    socket.on('lobby:list', () => {
      roomService.publishLobbyRooms(socket);
    });

    socket.on('leaderboard:list', () => {
      scoreService.emitLeaderboard(socket);
    });

    socket.on('game:createAndJoin', (payload?: CreateAndJoinPayload) => {
      const username = sanitizeUsername(payload?.username, socket.id);
      const solo = payload?.solo === true;
      const difficultyLevel = parseDifficultyLevel(payload?.difficulty);
      const room = roomService.createAndRegisterRoom(Date.now(), solo, difficultyLevel);
      const result = roomService.joinRoom(socket, room.id, username);
      if (!result.ok) {
        socket.emit('game:joinError', { message: result.message });
      }
    });

    socket.on('game:joinRoom', (payload: JoinRoomPayload) => {
      const roomId = typeof payload?.roomId === 'string' ? payload.roomId : '';
      const username = sanitizeUsername(payload?.username, socket.id);
      if (!roomId) {
        socket.emit('game:joinError', { message: 'Identifiant de partie invalide.' });
        return;
      }

      const result = roomService.joinRoom(socket, roomId, username);
      if (!result.ok) {
        socket.emit('game:joinError', { message: result.message });
      }
    });

    socket.on('game:leaveRoom', () => {
      roomService.leaveCurrentRoom(socket);
    });

    socket.on('player:input', (input: unknown) => {
      const room = roomService.getRoomOfSocket(socket.id);
      if (!room) return;

      const player = room.players.get(socket.id);
      if (!player || player.lives <= 0) return;

      player.pendingInput = sanitizeMovementInput(input);
    });

    socket.on('player:modifyShootMode', (data: { modeShootAuto?: boolean }) => {
      const room = roomService.getRoomOfSocket(socket.id);
      if (!room) return;

      const player = room.players.get(socket.id);
      if (!player || player.lives <= 0) return;

      player.fireballManager.setFireMode(data.modeShootAuto ? 'auto' : 'click');
    });

    socket.on('player:click', ({ x, y }: { x: number; y: number }) => {
      const room = roomService.getRoomOfSocket(socket.id);
      if (!room) return;

      const player = room.players.get(socket.id);
      if (!player || player.lives <= 0) return;

      player.fireballManager.queueClickShot(x, y);
    });

    socket.on('disconnect', () => {
      roomService.leaveCurrentRoom(socket);
      console.log(`[socket] disconnected: ${socket.id}`);
    });
  });
}
