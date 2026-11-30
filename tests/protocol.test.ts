import { keysToInput, inputToKeys, parseClientMessage } from '../src/net/protocol';

test('held keys travel as one small number', () => {
  const input = { throttle: true, brake: false, steer: -1 as const, drift: true, boost: false };
  expect(keysToInput(inputToKeys(input))).toEqual({ ...input, item: false });
  expect(keysToInput(inputToKeys({ throttle: false, brake: true, steer: 1, boost: true }))).toEqual({ throttle: false, brake: true, steer: 1, drift: false, boost: true, item: false });
});
test('good messages are read', () => {
  expect(parseClientMessage('{"type":"join","name":"Ana","kart":"bolt","room":"quick"}')).toEqual({ type: 'join', name: 'Ana', kart: 'bolt', room: 'quick' });
  expect(parseClientMessage('{"type":"input","seq":4,"keys":[1,1,5]}')).toEqual({ type: 'input', seq: 4, keys: [1, 1, 5] });
  expect(parseClientMessage('{"type":"start"}')).toEqual({ type: 'start' });
});
test.each([
  'not json', 'null', '42', '[]', '{}', '{"type":"teleport","x":1}', '{"type":"join","kart":"bolt"}',
  '{"type":"input","seq":-1,"keys":[1]}', '{"type":"input","seq":1.5,"keys":[1]}', '{"type":"input","seq":1,"keys":[999]}',
  '{"type":"input","seq":1,"keys":"11"}', `{"type":"input","seq":1,"keys":[${'1,'.repeat(200)}1]}`,
])('bad message %# is dropped', (text) => expect(parseClientMessage(text)).toBeNull());
test('names and karts are tidied', () => {
  const read = (name: string, kart: string) => parseClientMessage(JSON.stringify({ type: 'join', name, kart, room: 'new' }));
  expect(read('  A\u0000very  long name that goes on and on ', 'nope')).toEqual({ type: 'join', name: 'Avery long name', kart: 'bolt', room: 'new' });
  expect(read('   ', 'helios')).toEqual({ type: 'join', name: 'Racer', kart: 'helios', room: 'new' });
});
test('host settings and room codes are checked', () => {
  expect(parseClientMessage('{"type":"settings","laps":5,"bots":false,"items":true,"teams":false}')).toEqual({ type: 'settings', laps: 5, bots: false, items: true, teams: false });
  expect(parseClientMessage('{"type":"settings","laps":2,"bots":false,"items":true,"teams":false}')).toBeNull();
  expect(parseClientMessage('{"type":"join","name":"A","kart":"bolt","room":"../x"}')).toBeNull();
  expect(parseClientMessage('{"type":"join","name":"A","kart":"bolt","room":"zeus-4821"}')).not.toBeNull();
});
