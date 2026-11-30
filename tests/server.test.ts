import { startServer } from '../server/hub';

type Message = { type: string; [key: string]: unknown };
const client = (port: number) => new Promise<{ send(m: unknown): void; next(type: string): Promise<Message>; close(): void; socket: WebSocket }>((resolve, reject) => {
  const socket = new WebSocket(`ws://127.0.0.1:${port}`), seen: Message[] = [], waiting: { type: string; done: (m: Message) => void }[] = [];
  socket.onmessage = (e) => {
    const m = JSON.parse(String(e.data)) as Message, at = waiting.findIndex((w) => w.type === m.type);
    if (at >= 0) waiting.splice(at, 1)[0].done(m); else seen.push(m);
  };
  socket.onerror = () => reject(new Error('no connection'));
  socket.onopen = () => resolve({
    socket,
    send: (m) => socket.send(typeof m === 'string' ? m : JSON.stringify(m)),
    next: (type) => new Promise((done) => { const at = seen.findIndex((m) => m.type === type); if (at >= 0) done(seen.splice(at, 1)[0]); else waiting.push({ type, done }); }),
    close: () => socket.close(),
  });
});

test('two players join, the host starts, both receive the race, junk is ignored, leaving is noticed', async () => {
  const server = await startServer(0);
  try {
    const a = await client(server.port), b = await client(server.port);
    a.send({ type: 'join', name: 'Ana', kart: 'bolt', room: 'new' }); const welcome = await a.next('welcome'); expect(welcome.id).toBe(1);
    b.send('garbage'); b.send({ type: 'teleport' }); b.send({ type: 'start' });
    b.send({ type: 'join', name: 'Ben', kart: 'pod', room: welcome.code }); expect((await b.next('welcome')).id).toBe(2);
    a.send({ type: 'start' });
    const first = await b.next('snapshot') as unknown as { phase: string; karts: unknown[] };
    expect(first.phase).toBe('countdown'); expect(first.karts.length).toBe(8);
    b.close();
    let players = 2;
    while (players !== 1) players = ((await a.next('lobby')).players as unknown[]).length;
    a.close();
  } finally { await server.close(); }
}, 20_000);
test('an oversized message closes only that connection', async () => {
  const server = await startServer(0);
  try {
    const a = await client(server.port), b = await client(server.port);
    const closed = new Promise((done) => { a.socket.onclose = done; });
    a.send('x'.repeat(100_000)); await closed;
    b.send({ type: 'join', name: 'Ben', kart: 'pod', room: 'quick' }); expect((await b.next('welcome')).type).toBe('welcome');
    b.close();
  } finally { await server.close(); }
}, 20_000);
test('a wrong code is answered with a reason', async () => {
  const server = await startServer(0);
  try {
    const a = await client(server.port);
    a.send({ type: 'join', name: 'Ana', kart: 'bolt', room: 'ZEUS-0000' });
    expect((await a.next('error')).reason).toContain('code');
    a.close();
  } finally { await server.close(); }
}, 20_000);
