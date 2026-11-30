import type { ClientMessage } from './protocol';
import type { Lobby, Snapshot } from './room';

export type ServerMessage =
  | { type: 'welcome'; id: number; code: string }
  | ({ type: 'lobby'; code: string } & Lobby)
  | ({ type: 'snapshot' } & Snapshot)
  | { type: 'error'; reason: string };

export type Connection = { send(m: ClientMessage): void; close(): void };
export type Handlers = { message(m: ServerMessage): void; closed(): void };
export type Connect = (url: string, handlers: Handlers) => Connection;

/** A connection to the race server. Messages sent before it opens wait for it. */
export const connectRace: Connect = (url, handlers) => {
  let socket: WebSocket;
  try { socket = new WebSocket(url); } catch {
    queueMicrotask(handlers.closed);
    return { send() {}, close() {} };
  }
  const waiting: string[] = [];
  let ours = false;
  socket.onopen = () => waiting.splice(0).forEach((text) => socket.send(text));
  socket.onmessage = (e) => {
    try { handlers.message(JSON.parse(String(e.data)) as ServerMessage); } catch (error) { console.warn('[myth-karts] bad message from the server', error); }
  };
  socket.onclose = () => { if (!ours) handlers.closed(); };
  return {
    send(m) {
      const text = JSON.stringify(m);
      if (socket.readyState === WebSocket.CONNECTING) waiting.push(text);
      else if (socket.readyState === WebSocket.OPEN) socket.send(text);
    },
    close() { ours = true; socket.close(); },
  };
};
