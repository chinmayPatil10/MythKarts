import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Each portal's own ad script, loaded from the portal and only in its build. */
const PORTAL_SCRIPTS: Record<string, string> = {
  crazygames: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',
  poki: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',
};

const portalScript = (src: string): Plugin => ({
  name: 'myth-karts-portal',
  transformIndexHtml: () => [{ tag: 'script', attrs: { src }, injectTo: 'head' }],
});

// One self-contained index.html (only Google Fonts, and a portal's script, load from the network).
export default defineConfig(({ mode }) => {
  const script = PORTAL_SCRIPTS[mode];
  return {
    // the server build has no page to fold into one file
    plugins: [viteSingleFile(), ...(script ? [portalScript(script)] : [])],
    define: { 'import.meta.env.VITE_PORTAL': JSON.stringify(script ? mode : 'web') },
    build: { target: 'es2022', outDir: script ? `dist-${mode}` : 'dist' },
  };
});
