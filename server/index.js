import { createServer } from 'node:http';
import { Server } from 'socket.io';

const PORT = Number(process.env.PORT ?? 3001);

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Socket.IO server running');
});

export const io = new Server(httpServer, {
  cors: {
    origin: 'http://localhost:8000',
  },
});

io.on('connection', (socket) => {
  console.log(`[socket] connected: ${socket.id}`);
  io.emit('player_joined', { id: socket.id });

  socket.on('disconnect', () => {
    console.log(`[socket] disconnected: ${socket.id}`);
  });
});

httpServer.listen(PORT, () => {
  console.log(`[socket] server listening on http://localhost:${PORT}`);
});
