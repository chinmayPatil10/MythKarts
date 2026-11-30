import { countLabel, flowKey, flowTick, initialFlow, type Flow } from '../src/game/flow';
import { startClock, startRace, stepRace } from '../src/drive/race';

const press = (f: Flow, code: string) => flowKey(f, code, 12);
const run = (f: Flow, seconds: number, finished = false) => {
  const commands: string[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) { const next = flowTick(f, 1 / 60, finished); f = next.flow; if (next.command) commands.push(next.command); }
  return { f, commands };
};

test('the title picks a kart, wrapping round', () => {
  let f = initialFlow(0);
  expect(f.screen).toBe('title');
  f = press(f, 'ArrowLeft').flow; expect(f.choice).toBe(11);
  f = press(press(f, 'ArrowRight').flow, 'KeyD').flow; expect(f.choice).toBe(1);
  expect(press(f, 'KeyA').flow.choice).toBe(0); expect(press(f, 'Backspace')).toEqual({ flow: f, command: null });
});
test.each(['Enter', 'NumpadEnter', 'Space'])('%s starts a countdown from the title', (code) => {
  const { flow, command } = press(initialFlow(3), code);
  expect([flow.screen, flow.choice, command, countLabel(flow)]).toEqual(['countdown', 3, 'restart', '3']);
});
test('3, 2, 1, then GO once, which stays up for a second', () => {
  const start = press(initialFlow(0), 'Enter').flow;
  expect(countLabel(run(start, 1.05).f)).toBe('2'); expect(countLabel(run(start, 2.05).f)).toBe('1');
  expect(run(start, 2.9).commands).toEqual([]);
  const { f, commands } = run(start, 3.05);
  expect([f.screen, commands, countLabel(f)]).toEqual(['racing', ['go'], 'GO']);
  expect(countLabel(run(f, 1.05).f)).toBeNull(); expect(run(f, 5).commands).toEqual([]);
});
test('finishing shows the results; Enter races again and Backspace returns to the title', () => {
  const racing = run(press(initialFlow(2), 'Enter').flow, 3.1).f;
  expect(press(racing, 'Enter').command).toBeNull();
  const results = run(racing, 0.1, true).f; expect(results.screen).toBe('results');
  expect(press(results, 'Enter').command).toBe('restart'); expect(press(results, 'Enter').flow.screen).toBe('countdown');
  for (const from of [results, racing, press(initialFlow(2), 'Enter').flow]) {
    const back = press(from, 'Backspace');
    expect([back.flow.screen, back.flow.choice, back.command]).toEqual(['title', 2, 'menu']);
  }
  expect(press(results, 'ArrowLeft').flow).toEqual(results);
});
test('the clock can be started at GO, before the line', () => {
  let r = startClock(startRace(974, 1000));
  expect([r.started, r.time]).toEqual([true, 0]);
  r = stepRace(r, 975, 1000);
  expect(r.time).toBeGreaterThan(0); expect(r.progress).toBeLessThan(0);
});
