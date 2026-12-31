// Отдельный поток: считает свет, когда карта в файле устарела. Зовёт svet.js
import { bake, finish } from './svet-schet.js'; import { ready } from './svet-karta.js';
self.onmessage = ({ data: { world, how } }) => { const k = ready(finish(world, how, [bake(world, how)])); self.postMessage(k, [k.light.buffer, k.sun.buffer, k.up.buffer, k.down.buffer, k.hot.buffer]); };
