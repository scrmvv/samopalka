import express from 'express';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import { BalanceStore } from './balance.js';
import { adminRoutes } from './adminRoutes.js';
import { RoomError, RoomManager } from './rooms.js';
import { isDebugToolsEnabled } from './debugConfig.js';
import type { Ack } from '@samopalka/shared';
import { loadProjectEnv } from './env.js';

loadProjectEnv();

const PORT = Number(process.env.PORT || 3000);
const DEBUG_TOOLS = isDebugToolsEnabled(process.env.DEBUG_TOOLS);
const HOST = process.env.HOST || '0.0.0.0';
const app = express();
app.disable('x-powered-by');
const httpServer = createServer(app);
const io = new Server(httpServer, { transports: ['polling', 'websocket'], maxHttpBufferSize: 16_384 });
const balanceStore = new BalanceStore(path.resolve(process.env.BALANCE_FILE || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../data/balance.json')));
const manager = new RoomManager(code => {
  const room = manager.snapshot(code);
  if(room){
    for(const id of io.sockets.adapter.rooms.get(code)??[]){
      io.sockets.sockets.get(id)?.emit('room:state',manager.forSocket(room,id));
    }
  }
  else io.to(code).emit('room:closed');
}, Date.now, (socketId, reason) => {
  const socket = io.sockets.sockets.get(socketId);
  if (socket) { socket.emit('room:kicked', reason); setTimeout(() => socket.disconnect(true), 150).unref(); }
}, DEBUG_TOOLS, () => balanceStore.snapshot());
app.use('/api/admin', adminRoutes(balanceStore,process.env.ADMIN_PASSWORD??'',process.env.ADMIN_ALLOW_HTTP==='1',()=>manager.refreshLobbyBalance()));

app.get('/api/health', (_, res) => res.json({ ok: true, name: 'Самопалка', stage: '4.3-4.4-test' }));
app.get('/api/network', (_, res) => {
  const interfaces = Object.values(networkInterfaces()).flatMap(items => items ?? []);
  const addresses = [...new Set(interfaces.filter(ip => ip.family === 'IPv4' && !ip.internal).map(ip => ip.address))];
  res.json({ port: PORT, radmin: addresses.filter(ip => ip.startsWith('26.')), addresses });
});

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (existsSync(path.join(root, 'index.html'))) {
  app.use(express.static(root, { maxAge: '1h' }));
  app.get('/{*path}', (req, res) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io/')) return res.status(404).end();
    res.sendFile(path.join(root, 'index.html'));
  });
} else {
  app.get('/', (_, res) => res.status(503).send('Клиент не собран. Запустите npm run build в корне проекта.'));
}

type Done = (response: Ack<any>) => void;
function handle<T>(callback: Done | undefined, action: () => T) {
  try {
    const data = action();
    if (typeof callback === 'function') callback({ ok: true, data });
  } catch (err) {
    const error = err instanceof RoomError ? err.message : 'Внутренняя ошибка сервера.';
    if (!(err instanceof RoomError)) console.error(err);
    if (typeof callback === 'function') callback({ ok: false, error });
  }
}

io.on('connection', (socket: Socket) => {
  socket.on('room:create', (input, ack: Done) => handle(ack, () => {
    if (manager.getConnection(socket.id)) throw new RoomError('Сначала покиньте текущую комнату.');
    const result = manager.create(input ?? {}, socket.id);
    socket.join(result.code);
    const room=manager.forSocket(manager.snapshot(result.code)!,socket.id);
    socket.emit('room:state',room);
    return { playerId: result.playerId, room };
  }));

  socket.on('room:join', (input, ack: Done) => handle(ack, () => {
    if (manager.getConnection(socket.id)) throw new RoomError('Сначала покиньте текущую комнату.');
    const result = manager.join(input ?? {}, socket.id);
    socket.join(result.code);
    if (result.oldSocketId && result.oldSocketId !== socket.id) {
      const old = io.sockets.sockets.get(result.oldSocketId);
      old?.emit('session:replaced');
      old?.disconnect(true);
    }
    const room=manager.forSocket(manager.snapshot(result.code)!,socket.id);
    socket.emit('room:state',room);
    return { playerId: result.playerId, room };
  }));

  socket.on('room:hero', (heroId, ack: Done) => handle(ack, () => {
    manager.chooseHero(socket.id, heroId);
    return true;
  }));
  socket.on('room:ready', (ready, ack: Done) => handle(ack, () => {
    manager.setReady(socket.id, ready);
    return true;
  }));
  socket.on('room:settings', (input, ack: Done) => handle(ack, () => {
    manager.settings(socket.id, input ?? {});
    return true;
  }));
  socket.on('room:kick', (input, ack: Done) => handle(ack, () => manager.kick(socket.id, input?.playerId)));
  socket.on('room:start', (_input, ack: Done) => handle(ack, () => {
    manager.start(socket.id);
    return true;
  }));
  socket.on('room:replay', (_input, ack: Done) => handle(ack, () => manager.replay(socket.id)));
  socket.on('game:roll', (_input, ack: Done) => handle(ack, () => manager.rollDice(socket.id)));
  socket.on('game:choose', (index, ack: Done) => handle(ack, () => manager.selectDice(socket.id, index)));
  socket.on('game:cancel-choice', (_input, ack: Done) => handle(ack, () => manager.cancelDiceChoice(socket.id)));
  socket.on('game:target', (targetId, ack: Done) => handle(ack, () => manager.selectTarget(socket.id, targetId)));
  socket.on('game:pass', (_input, ack: Done) => handle(ack, () => manager.passTurn(socket.id)));
  socket.on('game:escape', (_input, ack: Done) => handle(ack, () => manager.escape(socket.id)));
  socket.on('game:cast-spell', (input, ack: Done) => handle(ack, () => manager.castSpell(socket.id,input?.useToken,input?.spellId,input?.targetId,input?.free,input?.cleanseSelections,input?.scatterIds)));
  socket.on('game:finish-camp', (_input, ack: Done) => handle(ack, () => manager.finishCamp(socket.id)));
  socket.on('game:roll-camp', (_input, ack: Done) => handle(ack, () => manager.rollCamp(socket.id)));
  socket.on('game:claim-reward', (input, ack: Done) => handle(ack, () => manager.claimReward(socket.id, input?.choice, input?.faceIndex)));
  socket.on('game:use-artifact', (input, ack: Done) => handle(ack, () => manager.useArtifact(socket.id,input?.useToken,input)));
  socket.on('game:next-floor', (_input, ack: Done) => handle(ack, () => manager.nextFloor(socket.id)));
  for (const event of ['debug:stat','debug:face','debug:status','debug:roll','debug:foe','debug:artifact','debug:time']) {
    socket.on(event, (input, ack: Done) => handle(ack, () => manager.debugAction(socket.id, event, input)));
  }
  socket.on('room:leave', (_input, ack: Done) => handle(ack, () => {
    const connection = manager.getConnection(socket.id);
    if (!connection) throw new RoomError('Вы уже вышли из комнаты.');
    const roomCode = connection.code;
    manager.leave(socket.id);
    socket.leave(roomCode);
    return true;
  }));
  socket.on('disconnect', () => manager.disconnect(socket.id));
});

setInterval(() => manager.cleanupDisconnected(), 250).unref();
httpServer.listen(PORT, HOST, () => {
  const address=httpServer.address();
  const port=typeof address==='object'&&address?address.port:PORT;
  console.log(`\n  САМОПАЛКА • игровой сервер\n  Сервер: http://localhost:${port}`);
  console.log(`  Слушает: ${HOST}:${port} (доступ по Radmin VPN при разрешённом брандмауэре)`);
  const ips = Object.values(networkInterfaces()).flatMap(items => items ?? []).filter(ip => ip.family === 'IPv4' && !ip.internal);
  ips.forEach(ip => console.log(`  Сеть: http://${ip.address}:${port}`));
  console.log(DEBUG_TOOLS ? '  ТЕСТОВАЯ ПАНЕЛЬ: ВКЛЮЧЕНА (только хост комнаты, не для публичного сервера)' : '  Тестовая панель отключена.');
  console.log('  Для остановки нажмите Ctrl+C.\n');
});
