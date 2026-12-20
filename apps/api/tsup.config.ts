import { defineConfig } from 'tsup';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/serverless.ts',
    'src/scripts/ledger-verify.ts',
    'src/scripts/migrate.ts',
  ],
  format: ['esm'],
  target: 'node20',
  platform: 'node',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  splitting: false,
  noExternal: ['@paysplit/shared'],
  external: ['pdfkit'],
});
