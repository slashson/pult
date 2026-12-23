// Картинки уровней для карты, public/levels/*.webp: node Games/tararam/tools/thumbs.mjs [id …]
// Кадр берём из записи прохождения, секунда указана здесь
import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const AT = { 'bor-1': 10, 'bor-2': 30, 'bor-3': 19.4, 'gory-1': 30, 'gory-2': 20, 'gory-3': 25, 'disko-1': 79, 'disko-2': 50, 'disko-3': 70, 'chas-1': 83, 'chas-2': 20 };
const shot = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shot.mjs'), ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(AT);
for (let i = 0; i < ids.length; i += 3) await Promise.all(ids.slice(i, i + 3).map(id => new Promise(r => { const [name, at] = id.split('@'); spawn(process.execPath, [shot, `play.html?run=${name}&at=${at ?? AT[name]}&hud=0&save=levels/${name}.webp`, `level-${name}.png`, '1920', '1080'], { stdio: 'inherit' }).on('exit', r); })));
