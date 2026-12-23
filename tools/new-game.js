// npm run new-game -- zanos "Занос": копия образца Games/_template с меткой «Скоро». В готовую папку «Скоро» добавляет только то, чего там нет.
import fs from 'node:fs';
import path from 'node:path';
import { GAME_ID } from '../server/manifest.js';

const root = path.resolve(import.meta.dirname, '../Games'), [id, title] = process.argv.slice(2);
const stop = text => { console.error(text); process.exit(1); };
if (!id) stop('Нужно имя папки: npm run new-game -- zanos "Занос"');
if (!GAME_ID.test(id) || id.startsWith('_')) stop(`Имя «${id}» не подходит: строчные латинские буквы, цифры и дефис, до 32 знаков.`);

const from = path.join(root, '_template'), to = path.join(root, id), known = fs.existsSync(path.join(to, 'game.json'));
if (fs.existsSync(path.join(to, 'public/index.html'))) stop(`В Games/${id} уже есть игра. Ничего не меняю.`);
if (!known && !title?.trim()) stop(`Нужно название: npm run new-game -- ${id} "Название"`);
if (known) { // папку уже начали: паспорт должен читаться до того, как в неё что-то положим
  let was; try { was = JSON.parse(fs.readFileSync(path.join(to, 'game.json'), 'utf8')); } catch (e) { stop(`Games/${id}/game.json не читается: ${e.message}. Исправьте и запустите снова.`); }
  if (typeof was?.title !== 'string' || !was.title.trim()) stop(`В Games/${id}/game.json нет названия. Допишите "title" и запустите снова.`);
}
if ([...(title ?? '')].length > 16) console.log(`Название длиннее 16 знаков, на экране оно станет мельче: «${title}»`);

const added = [];
for (const file of fs.readdirSync(from, { recursive: true, withFileTypes: true })) {
  if (!file.isFile() || file.name.startsWith('.')) continue;
  const name = path.relative(from, path.join(file.parentPath, file.name)), target = path.join(to, name);
  if (fs.existsSync(target)) continue;
  fs.mkdirSync(path.dirname(target), { recursive: true }); fs.copyFileSync(path.join(from, name), target); added.push(name);
}
if (!known) {
  const file = path.join(to, 'game.json'), passport = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, `${JSON.stringify({ ...passport, title, description: 'Одна-две фразы, до 100 знаков.', status: 'soon' }, null, 2)}\n`);
}
const name = JSON.parse(fs.readFileSync(path.join(to, 'game.json'), 'utf8')).title, page = path.join(to, 'public/index.html'), brief = path.join(to, 'BRIEF.md');
fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace(/<title>.*?<\/title>/, () => `<title>${name.replace(/[<&]/g, '')}</title>`));
if (added.includes('BRIEF.md')) fs.writeFileSync(brief, fs.readFileSync(brief, 'utf8').replace('# Название', () => `# ${name}`));

console.log(`
Games/${id}: добавлено ${added.join(', ')}

Сейчас внутри игра-образец «Кто быстрее», она уже работает. Дальше:
  1. ${added.includes('BRIEF.md') ? `Прочитайте docs/GAME-SPEC.md, договоритесь с заказчиком об идее и запишите её в Games/${id}/BRIEF.md` : `Прочитайте docs/GAME-SPEC.md и Games/${id}/BRIEF.md`}
  2. npm run dev -- ${id}      экран и телефоны в одном окне
  3. npm run check -- ${id}    сыграет сама и покажет ошибки
  4. Когда игра готова, уберите из game.json строку "status": "soon": до этого в меню она с меткой «Скоро»
`);
