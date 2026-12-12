// Construit la version web dans le dossier www/ (utilisé par GitHub Pages et par l'APK)
import { build, context } from 'esbuild';
import { cpSync, rmSync, mkdirSync } from 'fs';

const watch = process.argv.includes('--watch');
rmSync('www', { recursive: true, force: true });
mkdirSync('www', { recursive: true });
cpSync('public', 'www', { recursive: true });
const opts = { entryPoints: ['src/main.js'], bundle: true, format: 'esm', target: ['es2020'], minify: !watch, sourcemap: watch, outfile: 'www/app.js', legalComments: 'none' };
if (watch) { const ctx = await context(opts); await ctx.watch(); await ctx.serve({ servedir: 'www', port: 8080 }); console.log('http://localhost:8080'); }
else { await build(opts); console.log('Version web prête dans www/'); }
