import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: ['src/index.ts', 'src/engagement/server.ts'],
    format: ['cjs', 'esm'],
    dts: true,
    clean: false,
    splitting: false,
    noExternal: ['@scalemule/ui'],
    external: ['browser-image-compression']
  },
  {
    entry: { 'flags/server': 'src/flags/server.ts' },
    format: ['esm'],
    dts: true,
    clean: false,
    splitting: false,
    removeNodeProtocol: false,
    external: ['node:crypto', 'semver'],
    outExtension() {
      return { js: '.mjs' };
    }
  }
]);
