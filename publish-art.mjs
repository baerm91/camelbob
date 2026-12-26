import {readFile} from 'node:fs/promises';
import {parseEnv} from 'node:util';
const [artId, filename] = process.argv.slice(2);
if (!/^(scene|loot|foeart)_[a-f0-9]+$/.test(artId) || !filename) throw new Error('Aufruf: node publish-art.mjs artId Bilddatei');
const {GM_SECRET} = parseEnv(await readFile('.online/access.env','utf8'));
if (!GM_SECRET) throw new Error('Spielleiter-Zugang fehlt.');
const response = await fetch('https://camelbob.vercel.app/api/gm/art/'+artId,{
  method:'POST',redirect:'error',headers:{Authorization:'Bearer '+GM_SECRET,'Content-Type':'application/octet-stream'},body:await readFile(filename)
});
if (!response.ok) throw new Error('Bild nicht gespeichert (HTTP '+response.status+'). Spielstand prüfen.');
console.log(await response.json());
