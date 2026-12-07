// Сборка: dist/www (для Android) и dist/extension (плагин Chrome).
// Настройки Firebase берутся из файла firebase-config.txt (если в нём есть блок firebaseConfig)
// или из переменной окружения FIREBASE_CONFIG (в GitHub — секрет репозитория). Без неё настройки вводятся в самом приложении.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { parseConfig } from '../src/parsecfg.js';

const envRaw = (process.env.FIREBASE_CONFIG || '').trim();
const fileRaw = fs.existsSync('firebase-config.txt') ? fs.readFileSync('firebase-config.txt', 'utf8').trim() : '';
// Сначала файл firebase-config.txt в репозитории, затем секрет FIREBASE_CONFIG.
const fileCfg = fileRaw ? parseConfig(fileRaw) : null;
const raw = fileCfg ? fileRaw : envRaw;
const cfg = fileCfg || (envRaw ? parseConfig(envRaw) : null);
if (fileCfg) console.log('Firebase: настройки взяты из firebase-config.txt');
if (raw && !cfg) {
  // Диагностика без раскрытия значений: какие признаки есть в секрете.
  const has = k => new RegExp(k).test(raw);
  console.warn('Диагностика FIREBASE_CONFIG:', JSON.stringify({
    length: raw.length, lines: raw.split('\n').length,
    braces: (raw.match(/[{}]/g) || []).length,
    apiKey: has('apiKey'), projectId: has('projectId'), appId: has('appId'), authDomain: has('authDomain'),
    firebaseConfig: has('firebaseConfig'), serviceAccount: has('service_account|private_key'), import: has('import'),
    quotes: { double: (raw.match(/"/g) || []).length, single: (raw.match(/'/g) || []).length, smart: (raw.match(/[“”«»‘’]/g) || []).length },
    first: raw.trim()[0] === '{' ? '{' : /^[A-Za-z]/.test(raw.trim()) ? 'буква' : 'другое',
  }));
}
if (raw && !cfg) console.warn('Внимание: FIREBASE_CONFIG задан, но не читается как firebaseConfig — настройки сервера будут вводиться в приложении. Проверьте секрет: нужен блок { apiKey: …, projectId: …, appId: … }.');
console.log(cfg ? `Firebase: проект ${cfg.projectId} встроен в сборку` : 'Firebase: настройки будут вводиться в приложении');

const rm = p => fs.rmSync(p, { recursive: true, force: true });
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
rm('dist');
fs.mkdirSync('dist/www/icons', { recursive: true });

await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: ['chrome100', 'safari15'],
  outfile: 'dist/www/app.js', define: { __FIREBASE_CONFIG__: JSON.stringify(cfg), __PALETTES__: JSON.stringify(JSON.parse(fs.readFileSync('scripts/palettes.json', 'utf8'))) }, legalComments: 'none', logLevel: 'warning',
});
cp('src/index.html', 'dist/www/index.html');
cp('src/manifest.webmanifest', 'dist/www/manifest.webmanifest');
cp('src/theme.js', 'dist/www/theme.js');
// Палитры: одна таблица цветов → CSS-переменные для светлой и тёмной темы.
const PAL = JSON.parse(fs.readFileSync('scripts/palettes.json', 'utf8'));
const VARS = { page: 'page', bg: 'bg', paper: 'paper', line: 'line', ink: 'ink', mute: 'mute', band: 'blue', onband: 'on-band', brandink: 'blue-ink', accent: 'coral', onaccent: 'on-accent', low: 'c-low', normal: 'c-normal', high: 'c-high', urgent: 'c-urgent', ok: 'ok', okink: 'ok-ink', highink: 'high-ink', urgentink: 'urgent-ink' };
const css = Object.entries(PAL).map(([id, p], i) => `${i === 0 ? ':root,' : ''}:root[data-pal=${id}]{${Object.entries(VARS).map(([k, v]) => `--${v}:light-dark(${p.light[k]},${p.dark[k]})`).join(';')}}`).join('\n');
fs.writeFileSync('dist/www/palettes.css', css + '\n');
for (const n of [16, 32, 48, 128, 512]) cp(`assets/icon${n}.png`, `dist/www/icons/icon${n}.png`);

// Общая логика для сервера Telegram-бота.
await build({ entryPoints: ['src/core.js'], bundle: true, platform: 'node', format: 'cjs', target: 'node20', outfile: 'functions/core.cjs', legalComments: 'none', logLevel: 'warning' });

fs.cpSync('dist/www', 'dist/extension', { recursive: true });
cp('extension/manifest.json', 'dist/extension/manifest.json');
cp('extension/background.js', 'dist/extension/background.js');
cp('extension/widget.js', 'dist/extension/widget.js');
const kb = (fs.statSync('dist/www/app.js').size / 1024).toFixed(0);
console.log(`Готово: dist/www и dist/extension (app.js ${kb} КБ)`);
