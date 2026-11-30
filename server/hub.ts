import { WebSocketServer, type WebSocket } from 'ws';
import { MAX_MESSAGE, parseClientMessage } from '../src/net/protocol';
import { createRaceWorld } from '../src/net/raceWorld';
import { createRoom } from '../src/net/room';

const TICK = 1000 / 60, SNAPSHOT_EVERY = 3;
/** More messages than this in a second and the connection is dropped. */
const MAX_PER_SECOND = 200;

export type RaceServer = { port: number; close(): Promise<void> };

/** The race server: takes players' keys, referees the race and tells everyone what happened. */
export function startServer(port: number): Promise<RaceServer> {
  const world = createRaceWorld(), room = createRoom(world);
  const players = new Map<WebSocket, number>();
  const send = (socket: WebSocket, message: object) => { if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message)); };
  const everyone = (message: object) => { for (const socket of players.keys()) send(socket, message); };
  const lobby = () => everyone({ type: 'lobby', ...room.lobby() });

  const wss = new WebSocketServer({ port, maxPayload: MAX_MESSAGE });
  wss.on('connection', (socket) => {
    let heard = 0, since = Date.now();
    socket.on('error', () => socket.terminate());
    socket.on('message', (data) => {
      const now = Date.now();
      if (now - since > 1000) { since = now; heard = 0; }
      if (++heard > MAX_PER_SECOND) return socket.terminate();
      const m = parseClientMessage(String(data));
      if (!m) return;
      const id = players.get(socket);
      if (m.type === 'join') {
        if (id !== undefined) return;
        const joined = room.join(m.name, m.kart);
        if (joined === null) return send(socket, { type: 'error', reason: 'The room is full or already racing.' });
        players.set(socket, joined);
        send(socket, { type: 'welcome', id: joined });
        lobby();
      } else if (id === undefined) return;
      else if (m.type === 'start') { if (room.start(id)) { everyone({ type: 'snapshot', ...room.snapshot() }); lobby(); } }
      else room.input(id, m.seq, m.keys);
    });
    socket.on('close', () => {
      const id = players.get(socket);
      if (id === undefined) return;
      players.delete(socket);
      room.leave(id);
      lobby();
    });
  });

  let last = performance.now(), ticks = 0, phase = room.lobby().phase;
  const timer = setInterval(() => {
    const now = performance.now(), dt = (now - last) / 1000;
    last = now;
    room.tick(dt);
    const next = room.lobby().phase;
    if (next !== phase) { phase = next; lobby(); }
    if (room.field() && ++ticks % SNAPSHOT_EVERY === 0) everyone({ type: 'snapshot', ...room.snapshot() });
  }, TICK);

  return new Promise((resolve, reject) => {
    wss.on('error', reject);
    wss.on('listening', () => resolve({
      port: (wss.address() as { port: number }).port,
      close: () => new Promise<void>((done) => {
        clearInterval(timer);
        for (const socket of wss.clients) socket.terminate();
        wss.close(() => done());
      }),
    }));
  });
}
