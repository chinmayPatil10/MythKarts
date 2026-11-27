import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained dist/index.html (only Google Fonts load from the network).
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { target: 'es2022' },
});
