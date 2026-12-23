import os from 'node:os';

// Адрес этого компьютера в домашней сети, null без сети. Вручную: PULT_HOST=192.168.0.5 npm start
export function lanAddress() {
  if (process.env.PULT_HOST) return process.env.PULT_HOST;
  const all = Object.entries(os.networkInterfaces()).flatMap(([name, list = []]) =>
    list.filter(i => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map(i => ({ name, ip: i.address })));
  // Сначала Wi-Fi и кабель с домашним адресом, виртуальные сети и VPN в самом конце.
  const rank = ({ name, ip }) =>
    (/^(utun|bridge|awdl|llw|vmnet|vnic|docker|veth|tun|tap|ppp)/i.test(name) ? 4 : 0) +
    (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) ? 0 : 2);
  return all.sort((a, b) => rank(a) - rank(b))[0]?.ip ?? null;
}

export const isLoopback = address => /^(::1|127\.|::ffff:127\.)/.test(address ?? '');
export const plainAddress = address => String(address ?? '').replace(/^::ffff:/, '');

const nameOf = host => host.replace(/:\d+$/, '').toLowerCase();
// У каждой игры на экране свой адрес вида zanos.localhost: для браузера это отдельный сайт со своим процессом.
export const isGameHost = ({ headers: { host = '' } }) => /^[a-z0-9-]+\.localhost$/.test(nameOf(host));

// Страницу открыли с самого «Пульта», а не с чужого сайта, который пытается управлять им через браузер.
export function sameOrigin(req) {
  const { host = '', origin } = req.headers, name = nameOf(host);
  const known = /^(\d+\.){3}\d+$|^\[.*\]$|^localhost$|\.local$/.test(name) || isGameHost(req) || name === process.env.PULT_HOST?.toLowerCase();
  if (!known) return false;
  if (!origin) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

// Браузер прячет домашний адрес за случайным именем .local, а роутер не всегда разносит такие имена.
// Поэтому рядом с каждым адресом для прямой связи кладём копию с настоящим. null, если копия не нужна.
export function realCandidate(message, ip) {
  const line = message?.ice?.candidate;
  if (typeof line !== 'string' || !ip || !/ \S+\.local \d+ typ host/.test(line)) return null;
  return { ice: { ...message.ice, candidate: line.replace(/ \S+\.local (?=\d+ typ host)/, ` ${ip} `) } };
}
