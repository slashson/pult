import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import QRCode from 'qrcode';
import { Server } from 'socket.io';

const HTTP_PORT = Number(process.env.HTTP_PORT) || 3000;
const HTTPS_PORT = Number(process.env.HTTPS_PORT) || 3443;
const DIR = import.meta.dirname;

// Локальный IP: сначала en0/en1 (Wi-Fi на Mac), потом любой другой. Можно задать вручную: HOST_IP=...
function lanIp() {
  if (process.env.HOST_IP) return process.env.HOST_IP;
  const all = Object.entries(os.networkInterfaces()).flatMap(([name, list]) =>
    list.filter(i => i.family === 'IPv4' && !i.internal).map(i => ({ name, ip: i.address })));
  const best = all.find(i => /^en[01]$/.test(i.name)) ?? all.find(i => !/^(utun|bridge|awdl)/.test(i.name));
  if (!best) throw new Error('Не найден локальный IP. Подключись к Wi-Fi или задай HOST_IP=...');
  return best.ip;
}

// Самоподписанный сертификат: без HTTPS телефон не отдаёт данные датчиков.
function certificate(ip) {
  const dir = path.join(DIR, '.cert');
  const key = path.join(dir, `${ip}.key`);
  const cert = path.join(dir, `${ip}.crt`);
  if (!fs.existsSync(key) || !fs.existsSync(cert)) {
    fs.mkdirSync(dir, { recursive: true });
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365',
      '-keyout', key, '-out', cert, '-subj', '/CN=phone-controller-test',
      '-addext', `subjectAltName=IP:${ip},DNS:localhost`,
      '-addext', 'extendedKeyUsage=serverAuth'], { stdio: 'pipe' });
    fs.chmodSync(key, 0o600);
  }
  return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
}

const ip = lanIp();
const app = express();
app.get('/', (_, res) => res.sendFile(path.join(DIR, 'public/host.html')));
app.get('/phone', (_, res) => res.sendFile(path.join(DIR, 'public/phone.html')));
app.use(express.static(path.join(DIR, 'public'), { index: false })); // иконки и манифест

const httpServer = http.createServer(app);
const httpsServer = https.createServer(certificate(ip), app);
const io = new Server({ pingInterval: 5000, pingTimeout: 5000 });
io.attach(httpServer);
io.attach(httpsServer);

// Комната = один экран + один телефон. Новый телефон вытесняет старый.
const rooms = new Map();

io.on('connection', socket => {
  let code, role;

  socket.on('join', async (msg, ack) => {
    if (code || typeof ack !== 'function') return;
    // Приложение с иконки не знает код: подключаем его к последнему открытому экрану.
    if (msg?.role === 'phone' && !msg.code) {
      msg.code = [...rooms].findLast(([, r]) => r.host)?.[0];
      if (!msg.code) return ack({ error: 'Открой экран на компьютере…', retry: true });
    }
    if (!/^[A-Z0-9]{4}$/.test(msg?.code) || !['host', 'phone'].includes(msg.role)) return ack({ error: 'Неверный код' });
    if (msg.role === 'phone' && !rooms.get(msg.code)?.host) return ack({ error: 'Экран не найден. Отсканируй QR-код заново' });
    ({ code, role } = msg);
    const room = rooms.get(code) ?? {};
    if (role === 'host') rooms.delete(code); // последний открытый экран всегда в конце
    rooms.set(code, room);
    room[role]?.emit('replaced');
    room[role] = socket;
    if (role === 'host') {
      const url = `https://${ip}:${HTTPS_PORT}/phone?room=${code}`;
      ack({ url, qr: await QRCode.toDataURL(url, { width: 480, margin: 2 }) });
    } else ack({});
    if (room.host && room.phone) room.host.emit('peer', room.phone.id);
  });

  const other = () => {
    const room = rooms.get(code);
    return room?.[role] === socket ? room[role === 'host' ? 'phone' : 'host'] : undefined;
  };
  socket.on('signal', m => other()?.emit('signal', m)); // обмен для установки WebRTC
  socket.on('data', m => other()?.volatile.emit('data', m)); // запасной путь через сервер

  socket.on('disconnect', () => {
    const room = rooms.get(code);
    if (room?.[role] !== socket) return;
    other()?.emit('peer-left');
    delete room[role];
    if (!room.host && !room.phone) rooms.delete(code);
  });
});

httpServer.listen(HTTP_PORT, '127.0.0.1');
httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
  console.log(`Экран (открой на компьютере): http://localhost:${HTTP_PORT}`);
  console.log(`Телефон подключается по QR-коду к https://${ip}:${HTTPS_PORT}`);
});
