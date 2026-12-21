import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const distDir = resolve('dist');
rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

const sharedConfig = {
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  mainFields: ['module', 'main'],
  external: ['gi://*', 'resource://*'],
  sourcemap: false,
  logLevel: 'info',
};

await Promise.all([
  build({
    ...sharedConfig,
    entryPoints: ['src/extension.ts'],
    outfile: 'dist/extension.js',
  }),
  build({
    ...sharedConfig,
    entryPoints: ['src/prefs.ts'],
    outfile: 'dist/prefs.js',
  }),
]);

cpSync('metadata.json', resolve(distDir, 'metadata.json'));
cpSync('LICENSE', resolve(distDir, 'LICENSE'));
cpSync('stylesheet.css', resolve(distDir, 'stylesheet.css'));
cpSync('icons', resolve(distDir, 'icons'), { recursive: true });
cpSync('schemas', resolve(distDir, 'schemas'), { recursive: true });

execSync(`glib-compile-schemas "${resolve(distDir, 'schemas')}"`, {
  stdio: 'inherit',
});

console.log('✓ Built extension into dist/');
