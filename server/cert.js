import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';

// Самоподписанный сертификат: без HTTPS телефон не отдаёт наклон и микрофон. null, если создать не вышло.
export function certificate(dataDir, ip) {
  if (!ip) return null;
  const dir = path.join(dataDir, 'cert'), key = path.join(dir, `${ip}.key`), cert = path.join(dir, `${ip}.crt`);
  // Файлы могли записаться не до конца, поэтому проверяем саму пару, а не только то, что она есть
  const read = () => { try { const pair = { key: fs.readFileSync(key), cert: fs.readFileSync(cert) }; tls.createSecureContext(pair); return pair; } catch { return null; } };
  try {
    const pair = read();
    if (pair && Date.now() - fs.statSync(cert).mtimeMs < 300 * 864e5) return pair;
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365',
      '-keyout', `${key}.tmp`, '-out', `${cert}.tmp`, '-subj', '/CN=Pult',
      '-addext', `subjectAltName=${/^[\d.]+$/.test(ip) ? 'IP' : 'DNS'}:${ip},DNS:localhost`,
      '-addext', 'extendedKeyUsage=serverAuth'], { stdio: 'pipe' });
    fs.chmodSync(`${key}.tmp`, 0o600);
    fs.renameSync(`${key}.tmp`, key); fs.renameSync(`${cert}.tmp`, cert);
  } catch { /* нет openssl или места на диске */ }
  return read();
}
