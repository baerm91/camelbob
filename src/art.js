import {get, put} from '@vercel/blob';
import {createHash} from 'node:crypto';
import {mkdir, writeFile, readFile} from 'node:fs/promises';
import path from 'node:path';

const maxBytes = 4 * 1024 * 1024;
const types = {png:'image/png', jpg:'image/jpeg', webp:'image/webp'};
const directory = () => path.join(path.dirname(process.env.DND_SAVE_PATH || 'data/savegame.json'), 'art');

async function fromChatGPT(file) {
  const url = new URL(file.download_url);
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !/(^|\.)(oaiusercontent\.com|chatgpt\.com|openai\.com)$/.test(url.hostname)) {
    throw new Error('Nur direkte ChatGPT-Dateien sind zulässig.');
  }
  const response = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(25000)});
  if (!response.ok) throw new Error('Bilddatei nicht verfügbar.');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('Bild größer als 4 MiB.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function upload(engine, source) {
  const bytes = Buffer.isBuffer(source) ? source : await fromChatGPT(source);
  const ext = bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a' ? 'png'
    : bytes.subarray(0,3).toString('hex') === 'ffd8ff' ? 'jpg'
    : bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP' ? 'webp' : null;
  if (!ext || bytes.length < 32 || bytes.length > maxBytes) throw new Error('PNG, JPEG oder WebP bis 4 MiB erwartet.');
  const name = createHash('sha256').update(bytes).digest('hex') + '.' + ext;
  if (engine.change) {
    await put('art/'+name,bytes,{access:'private',contentType:types[ext],addRandomSuffix:false,allowOverwrite:true});
  } else {
    await mkdir(directory(),{recursive:true});
    await writeFile(path.join(directory(),name),bytes);
  }
  return '/api/art/'+name;
}

function commit(engine, authorized, attach) {
  const run = game => {
    if (!authorized(game)) throw new Error('Spielleitung hat gewechselt.');
    return attach(game);
  };
  return engine.change ? engine.change(run) : run(engine);
}

export async function publishArt(engine, artId, source, authorized = () => true) {
  if (engine.change) await engine.refresh();
  const target = engine.artTarget(artId);
  if (target.imageUrl) return {ok:true,artId,imageUrl:target.imageUrl};
  const url = await upload(engine,source);
  return commit(engine,authorized,game => game.attachArt(artId,url));
}

// Requested by the leader for the scene on screen. A former picture stays until the new one is stored.
export async function publishSceneArt(engine, narrationId, source, authorized = () => true) {
  if (engine.change) await engine.refresh();
  engine.assertCurrentScene(narrationId);
  const url = await upload(engine,source);
  return commit(engine,authorized,game => game.illustrateScene(narrationId,url));
}

export function mountArt(app, cloud, express) {
  app.post('/api/gm/art/:id',express.raw({type:'application/octet-stream',limit:maxBytes}),async (req,res)=>{
    try {
      if (!Buffer.isBuffer(req.body)) return res.sendStatus(415);
      res.json(await publishArt(req.engine,req.params.id,req.body));
    } catch (e) { res.status(400).json({error:e.message}); }
  });
  app.get('/api/art/:name',async(req,res)=>{
    const name=req.params.name;
    if (!/^[a-f0-9]{64}\.(png|jpg|webp)$/.test(name)) return res.sendStatus(404);
    try {
      const file = cloud ? await get('art/'+name,{access:'private'}) : null;
      if (cloud && !file?.stream) return res.sendStatus(404);
      const bytes = file ? Buffer.from(await new Response(file.stream).arrayBuffer()) : await readFile(path.join(directory(),name));
      res.set({'Content-Type':types[name.split('.')[1]],'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=3600'}).send(bytes);
    } catch { res.sendStatus(404); }
  });
}
