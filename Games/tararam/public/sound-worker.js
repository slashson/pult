// Рабочий поток: считает заготовки, чтобы кадры игры не дёргались
import { bake } from './sound-bake.js';
onmessage = ({ data: { name, sr } }) => {
  try { const zones = bake(name, sr); postMessage({ name, zones }, zones.map(z => z.data.buffer)); } catch (e) { postMessage({ name, error: e.message }); }
};
