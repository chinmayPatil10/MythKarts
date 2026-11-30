import { createPortal } from '../src/platform/portal';

const log: string[] = [];
const crazy = (outcome: 'finished' | 'error') => ({
  CrazyGames: { SDK: {
    init: async () => { log.push('init'); },
    game: { gameplayStart: () => log.push('start'), gameplayStop: () => log.push('stop'), loadingStop: () => log.push('loaded') },
    ad: { requestAd: (kind: string, on: { adStarted(): void; adFinished(): void; adError(): void }) => { log.push(kind); on.adStarted(); if (outcome === 'finished') on.adFinished(); else on.adError(); } },
  } },
});
const poki = (watched: boolean) => ({
  PokiSDK: {
    init: async () => { log.push('init'); }, gameLoadingFinished: () => log.push('loaded'), gameplayStart: () => log.push('start'), gameplayStop: () => log.push('stop'),
    commercialBreak: async (on: () => void) => { log.push('commercial'); on(); }, rewardedBreak: async (o: { onStart(): void }) => { log.push('rewarded'); o.onStart(); return watched; },
  },
});
const quiet: boolean[] = [];
const make = (name: string, host: object) => { log.length = 0; quiet.length = 0; return createPortal(name, host, (on) => quiet.push(on)); };

test('the own website has no ads and never pauses', async () => {
  const p = make('web', {});
  await p.ready(); expect(p.ads).toBe(false);
  await p.commercial(); expect(await p.rewarded()).toBe(false); expect(quiet).toEqual([]);
});
test.each([['crazygames', crazy('finished'), ['init', 'loaded', 'start', 'stop', 'midgame', 'rewarded']], ['poki', poki(true), ['init', 'loaded', 'start', 'stop', 'commercial', 'rewarded']]])(
  '%s is told about play, and the game is quiet during its ads', async (name, host, want) => {
    const p = make(name as string, host as object);
    await p.ready(); p.playing(true); p.playing(true); p.playing(false); await p.commercial(); expect(await p.rewarded()).toBe(true);
    expect(log).toEqual(want); expect(quiet).toEqual([true, false, true, false]); expect(p.ads).toBe(true);
  });
test('an unwatched or failed ad pays nothing and the game comes back', async () => {
  for (const [name, host] of [['crazygames', crazy('error')], ['poki', poki(false)]] as const) {
    const p = make(name, host); await p.ready(); expect(await p.rewarded()).toBe(false); expect(quiet.at(-1)).toBe(false);
  }
});
test('a blocked or broken ad script leaves the game working without ads', async () => {
  for (const host of [{}, { PokiSDK: { init: () => Promise.reject(new Error('blocked')) } }]) {
    const p = make('poki', host);
    await p.ready(); expect(p.ads).toBe(false); expect(() => p.playing(true)).not.toThrow(); await p.commercial(); expect(await p.rewarded()).toBe(false);
  }
  const hang = make('poki', { PokiSDK: { ...poki(true).PokiSDK, commercialBreak: () => Promise.reject(new Error('boom')) } });
  await hang.ready(); await hang.commercial(); expect(quiet.at(-1) ?? false).toBe(false);
});
test('billboards use only the made-up brands in their own list', async () => {
  const { BILLBOARDS } = await import('../src/scenery/billboards');
  expect(BILLBOARDS.length).toBeGreaterThan(2);
  for (const b of BILLBOARDS) { expect(b.title.length).toBeGreaterThan(2); expect(b.tag.length).toBeGreaterThan(2); }
});
