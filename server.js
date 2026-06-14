const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(express.static(path.join(__dirname, 'public')));

const rooms = new Map();

function getRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      hostId: null,
      video: null,
      users: new Map(),
      lastState: { action: 'pause', time: 0, updatedAt: Date.now() }
    });
  }
  return rooms.get(roomId);
}

function roomUsers(room) {
  return Array.from(room.users.values()).map(user => ({
    id: user.id,
    name: user.name,
    isHost: user.id === room.hostId
  }));
}

io.on('connection', (socket) => {
  socket.on('join-room', ({ roomId, name }) => {
    if (!roomId || !name) return;

    const normalizedRoom = String(roomId).trim().toUpperCase();
    const safeName = String(name).trim().slice(0, 24) || 'Pessoa';
    const room = getRoom(normalizedRoom);

    socket.join(normalizedRoom);
    socket.data.roomId = normalizedRoom;
    socket.data.name = safeName;

    room.users.set(socket.id, { id: socket.id, name: safeName });
    if (!room.hostId) room.hostId = socket.id;

    socket.emit('joined', {
      roomId: normalizedRoom,
      youAreHost: socket.id === room.hostId,
      video: room.video,
      lastState: room.lastState,
      users: roomUsers(room)
    });

    io.to(normalizedRoom).emit('users-update', roomUsers(room));
    socket.to(normalizedRoom).emit('system-message', `${safeName} entrou na sala.`);
  });

  socket.on('set-video', (video) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;

    const room = getRoom(roomId);
    room.video = video;
    room.lastState = { action: 'pause', time: 0, updatedAt: Date.now() };

    io.to(roomId).emit('video-update', video);
    io.to(roomId).emit('sync-video', room.lastState);
  });

  socket.on('sync-video', (state) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;

    const room = getRoom(roomId);
    room.lastState = {
      action: state.action,
      time: Number(state.time) || 0,
      updatedAt: Date.now()
    };

    socket.to(roomId).emit('sync-video', room.lastState);
  });

  socket.on('ask-sync', () => {
    const roomId = socket.data.roomId;
    if (!roomId) return;

    const room = getRoom(roomId);
    socket.emit('sync-video', room.lastState);
  });

  socket.on('chat-message', (text) => {
    const roomId = socket.data.roomId;
    const name = socket.data.name;
    if (!roomId || !text) return;

    io.to(roomId).emit('chat-message', {
      name,
      text: String(text).slice(0, 500),
      time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    });
  });

  socket.on('disconnect', () => {
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId)) return;

    const room = rooms.get(roomId);
    const user = room.users.get(socket.id);
    room.users.delete(socket.id);

    if (room.hostId === socket.id) {
      const nextUser = room.users.keys().next().value;
      room.hostId = nextUser || null;
    }

    if (room.users.size === 0) {
      rooms.delete(roomId);
      return;
    }

    io.to(roomId).emit('users-update', roomUsers(room));
    if (user) io.to(roomId).emit('system-message', `${user.name} saiu da sala.`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Rave Mobile Duo rodando em http://localhost:${PORT}`);
});
