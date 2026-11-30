import { WebSocketServer, type WebSocket } from 'ws';
import { MAX_MESSAGE, parseClientMessage } from '../src/net/protocol';
import { createRaceWorld } from '../src/net/raceWorld';
import { createRegistry } from '../src/net/registry';

const TICK = 1000 / 60, SNAPSHOT_EVERY = 3;
/** More messages than this in a second and the connection is dropped. */
const MAX_PER_SECOND = 300;

export type RaceServer = { port: number; close(): Promise<void> };
type Seat = { code: string; id: number };

/** The race server: rooms of players, whose keys it takes and whose races it referees. */
export function startServer(port: number): Promise<RaceServer> {
  const registry = createRegistry(createRaceWorld());
  const seats = new Map<WebSocket, Seat>();
  const send = (socket: WebSocket, message: object) => { if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message)); };
  const tell = (code: string, message: object) => { for (const [socket, seat] of seats) if (seat.code === code) send(socket, message); };
  /** What each room last said about itself, so that only changes are sent. */
  const said = new Map<string, string>();
  const lobbies = () => {
    for (const [code, room] of registry.rooms()) {
      const lobby = { type: 'lobby', code, ...room.lobby() }, text = JSON.stringify(lobby);
      if (said.get(code) !== text) { said.set(code, text); tell(code, lobby); }
    }
    for (const code of said.keys()) if (!registry.room(code)) said.delete(code);
  };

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
      const seat = seats.get(socket);
      if (m.type === 'join') {
        if (seat) return;
        const joined = registry.join(m.name, m.kart, m.room, m.build);
        if (!joined) {
          const reason = m.room === 'new' || m.room === 'quick' ? 'The server is full. Try again soon.'
            : registry.room(m.room.toUpperCase()) ? 'That lobby is full or racing.' : 'No lobby has that code.';
          return send(socket, { type: 'error', reason });
        }
        seats.set(socket, { code: joined.code, id: joined.id });
        send(socket, { type: 'welcome', id: joined.id, code: joined.code });
        said.delete(joined.code);
        return lobbies();
      }
      const room = seat && registry.room(seat.code);
      if (!seat || !room) return;
      if (m.type === 'start') { if (room.start(seat.id)) tell(seat.code, { type: 'snapshot', ...room.snapshot() }); }
      else if (m.type === 'settings') room.configure(seat.id, m);
      else return room.input(seat.id, m.seq, m.keys);
      lobbies();
    });
    socket.on('close', () => {
      const seat = seats.get(socket);
      if (!seat) return;
      seats.delete(socket);
      registry.leave(seat.code, seat.id);
      lobbies();
    });
  });

  let last = performance.now(), ticks = 0;
  const timer = setInterval(() => {
    const now = performance.now(), dt = (now - last) / 1000;
    last = now;
    registry.tick(dt);
    lobbies();
    if (++ticks % SNAPSHOT_EVERY === 0)
      for (const [code, room] of registry.rooms()) if (room.field()) tell(code, { type: 'snapshot', ...room.snapshot() });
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
