import fs from 'node:fs';
import crypto from 'node:crypto';
import { parseEnv } from 'node:util';
const file = '.online/access.env';
fs.mkdirSync('.online/data', {recursive:true});
if (!fs.existsSync(file)) {
  const secret = size => crypto.randomBytes(size).toString('hex');
  fs.writeFileSync(file, 'ROOM_PIN='+secret(6)+'\nGM_SECRET='+secret(32)+'\n', {flag:'wx'});
}
Object.assign(process.env, parseEnv(fs.readFileSync(file, 'utf8')), {
  HOST: '127.0.0.1', PORT: '39147', PRIVATE_ROOM: '1',
  PUBLIC_URL: '', DND_SAVE_PATH: '.online/data/savegame.json'
});
import { spawn } from 'node:child_process';
import { once } from 'node:events';
const command = fs.existsSync('.online/cloudflared.exe') ? '.online/cloudflared.exe' : 'cloudflared';
const { server } = await import('./server.js');
if (!server.listening) await once(server, 'listening');
const tunnel = spawn(command, ['tunnel', '--no-autoupdate', '--edge-ip-version', '4',
  '--protocol', 'http2', '--url', 'http://127.0.0.1:39147'], {stdio:['ignore','inherit','pipe']});
tunnel.on('error', () => {
  console.error('Cloudflared konnte nicht starten. Installation mit winget install Cloudflare.cloudflared');
  process.exit(1);
});
tunnel.on('exit', code => process.exit(code ?? 1));
process.on('exit', () => tunnel.kill());
let address;
tunnel.stderr.setEncoding('utf8');
let log = '';
tunnel.stderr.on('data', chunk => {
  log = (log + chunk).slice(-8192);
  if (!address) address = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
  if (chunk.includes('ERR')) console.error(chunk.trim());
  if (address && log.includes('Registered tunnel connection')) {
    console.log('Spielerlink:', address + '/play?pin=' + process.env.ROOM_PIN);
    console.log('Bildschirm:', address + '/screen');
    console.log('Raum-PIN:', process.env.ROOM_PIN);
    console.log('GM-Schlüssel in .online/access.env. Zum Beenden Strg+C drücken.');
    log = '';
  }
});
console.log('Verbinde mit Cloudflare ...');


fs.rmSync('.online/stop', {force:true});
setInterval(() => {
  if (fs.existsSync('.online/stop')) tunnel.kill();
}, 1000).unref();
