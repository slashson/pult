import { ASSETS as A } from './bor.js';
const l = A.find(a => a.name === 'leafA');
export const ASSETS = [{ ...l, name: 'a0', paint: 0, ink: 0 }, { ...l, name: 'a1', paint: .5 }, { ...l, name: 'a2', paint: 1, grain: 0 }];
