import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { WORLD_WIDTH, WORLD_HEIGHT } from '../shared/types';
import { connectDb } from '../bdd/db';
import { createRoomService } from './roomService';
import { createScoreService } from './scoreService';
import { ScreenManager } from './ScreenManager';
import { registerSocketHandlers } from './socketHandlers';
import { startGameTick } from './tickService';

const PORT = Number(process.env.PORT ?? 3001);

export function setupGame(ioArg: Server): () => void {
  const io = ioArg;
  const screenManager = new ScreenManager();
  screenManager.setSize(WORLD_WIDTH, WORLD_HEIGHT);

  const scoreService = createScoreService();
  const roomService = createRoomService(io, scoreService);

  registerSocketHandlers({
    io,
    roomService,
    scoreService,
  });

  return startGameTick({
    io,
    roomService,
    scoreService,
    screenManager,
  });
}

function bootstrap(): void {
  try {
    connectDb();
  } catch (error) {
    console.error('[db] unable to open SQLite database, server startup aborted.', error);
    process.exit(1);
  }

  const httpServer = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Socket.IO server running');
  });

  const io = new Server(httpServer, { cors: { origin: true } });
  setupGame(io);

  httpServer.listen(PORT, () => {
    console.log(`[socket] server listening on http://localhost:${PORT}`);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  bootstrap();
}
