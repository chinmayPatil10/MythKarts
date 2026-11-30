/** What a game portal wants to hear, and its ads. */
export type Portal = {
  /** Ads are available. */
  readonly ads: boolean;
  /** Call once the game is ready to play. */
  ready(): Promise<void>;
  /** Whether a race is being played. */
  playing(on: boolean): void;
  /** A break between races; resolves when the game may carry on. */
  commercial(): Promise<void>;
  /** An ad the player asked for; true only if it was watched to the end. */
  rewarded(): Promise<boolean>;
};

type Adapter = {
  init(): Promise<void>;
  start(): void;
  stop(): void;
  /** Shows an ad, calling `began` as it starts; true if it ran to the end. */
  show(kind: 'commercial' | 'rewarded', began: () => void): Promise<boolean>;
};

/* eslint-disable @typescript-eslint/no-explicit-any -- the portals' own scripts have no types here */
const ADAPTERS: Record<string, (host: any) => Adapter | null> = {
  crazygames: (host) => {
    const sdk = host.CrazyGames?.SDK;
    return sdk && {
      async init() { await sdk.init(); sdk.game.loadingStop?.(); },
      start: () => sdk.game.gameplayStart(),
      stop: () => sdk.game.gameplayStop(),
      show: (kind, began) => new Promise<boolean>((done) => {
        sdk.ad.requestAd(kind === 'rewarded' ? 'rewarded' : 'midgame', { adStarted: began, adFinished: () => done(true), adError: () => done(false) });
      }),
    };
  },
  poki: (host) => {
    const sdk = host.PokiSDK;
    return sdk && {
      async init() { await sdk.init(); sdk.gameLoadingFinished(); },
      start: () => sdk.gameplayStart(),
      stop: () => sdk.gameplayStop(),
      async show(kind, began) {
        if (kind === 'rewarded') return !!(await sdk.rewardedBreak({ onStart: began }));
        await sdk.commercialBreak(began);
        return true;
      },
    };
  },
};

/**
 * The portal the game was built for. `quiet` is told to silence and pause the game while an ad
 * shows. A missing or failing ad script only means no ads.
 */
export function createPortal(name: string, host: object, quiet: (on: boolean) => void): Portal {
  let adapter: Adapter | null = null, playing = false;
  const show = async (kind: 'commercial' | 'rewarded'): Promise<boolean> => {
    if (!adapter) return false;
    let began = false;
    try {
      return await adapter.show(kind, () => { began = true; quiet(true); });
    } catch (error) {
      console.warn('[myth-karts] ad failed', error);
      return false;
    } finally {
      if (began) quiet(false);
    }
  };
  return {
    get ads() { return !!adapter; },
    async ready() {
      try {
        const found = ADAPTERS[name]?.(host) ?? null;
        await found?.init();
        adapter = found;
      } catch (error) {
        console.warn('[myth-karts] no ads', error);
      }
    },
    playing(on) {
      if (!adapter || on === playing) return;
      playing = on;
      if (on) adapter.start(); else adapter.stop();
    },
    commercial: async () => { await show('commercial'); },
    rewarded: () => show('rewarded'),
  };
}
