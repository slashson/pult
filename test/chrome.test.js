// Проверку оборвали на середине: невидимый Chrome не должен остаться в памяти
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { ROOT } from '../server/app.js';
import { findChrome } from '../server/browser.js';
import { wait } from './helpers.js';

const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };

test('Chrome закрывается сам, если проверку оборвали', { skip: !findChrome() && 'нужен Google Chrome', timeout: 40e3 }, async () => {
  const code = "const { launch } = await import('./tools/lib/chrome.js'); const c = await launch(); console.log(c.pid); setInterval(() => {}, 1e3);";
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
  const pid = await new Promise((resolve, reject) => { child.stdout.on('data', d => resolve(Number(d))); child.on('exit', () => reject(new Error('не запустилось'))); });
  assert.equal(alive(pid), true); child.kill('SIGKILL');
  for (let i = 0; i < 50 && alive(pid); i++) await wait(100);
  const left = alive(pid); if (left) process.kill(pid, 'SIGKILL');
  assert.equal(left, false);
});
