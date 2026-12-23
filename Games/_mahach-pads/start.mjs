// node Games/_mahach-pads/start.mjs: включить стенд пультов и открыть его окно. Телефон входит по коду на экране.
import path from 'node:path';
import { createPult, ROOT } from '../../server/app.js';
import { openScreen } from '../../server/browser.js';

const dataDir = path.join(ROOT, '.data', 'pads'), time = () => new Date().toLocaleTimeString('ru');
const pult = await createPult({ port: 7790, dev: true, dataDir, log: line => console.log(`  ${time()}  ${line}`) });
const url = `http://localhost:${pult.port}/tv?play=_mahach-pads&phones=1&quick`, stop = async () => { await pult.close(); process.exit(); };
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, stop);
console.log(`\n  Пульты «Махача»\n\n  Экран      ${url}\n  Телефон    ${pult.join?.label ?? 'нет Wi-Fi, телефон не подключится'}  (или код на экране)\n  Выключить  Ctrl+C\n`);
if (!process.argv.includes('--no-open')) openScreen(url, { profile: path.join(dataDir, 'window'), full: false })?.on('error', () => console.log(`  Окно не открылось, откройте адрес сами: ${url}`));
