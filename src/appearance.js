import {randomUUID} from 'node:crypto';
import {upload} from './art.js';

const art = /^\/api\/art\/[a-f0-9]{64}\.(jpg|webp|png)$/;
const clean = (v, n=160) => typeof v === 'string' ? v.trim().slice(0,n) : '';
export function appearance(p) {
  const {description,face,body,hair,marks,outfit,changes,image} = p.appearance || {};
  const {weapon,armor,trinket} = p.equipped || {};
  return {description,face,body,hair,marks,outfit,changes,image,weapon,armor,trinket};
}

export function gallery(game) {
  const seen = new Set();
  const images=[];
  function add(image,title) {
    if (!art.test(image) || seen.has(image)) return;
    seen.add(image);
    images.push({image,title});
  }
  for (const s of [...game.bestiary,...game.narrationHistory,game.scene]) {
    for (const url of s.previousImages || []) add(url,s.title+' · frühere Fassung');
    add(s.imageUrl,s.title || s.name);
  }
  return images;
}

function target(game,actor,input) {
  if (!actor || !game.players.has(actor) || game.activeSlot!==input.slot) throw Error('Bitte Bogen neu öffnen.');
  const host = game.data?.gmHost || game.gmHost;
  const gm = host?.playerId===actor && input.leaseId && host.leaseId===input.leaseId;
  if (!gm && (input.id!==actor || input.style!==undefined)) throw Error('Nur für die Spielleitung.');
  const player = game.players.get(input.id);
  const extra = game.visuals?.cast.find(x=>x.id===input.id);
  if (!player && !extra && input.id!=='new') throw Error('Figur nicht gefunden.');
  if (input.id==='new' && (!clean(input.name,60) || (game.visuals?.cast.length||0)>=40))
    throw Error('Name fehlt oder bereits 40 Einträge.');
  if ((player || extra)?.appearance?.revision !== input.revision ||
      (input.style!==undefined && input.previousStyle!==(game.visuals?.style || '')))
    throw Error('Inzwischen geändert. Bitte erneut öffnen.');
  return player || extra;
}

export function saveLook(game,actor,input,uploaded) {
  let person = target(game,actor,input);
  const prev = person?.appearance;
  const fields = {description:clean(input.description ?? prev?.description,700)};
  for (const k of ['face','body','hair','marks','outfit','changes']) fields[k]=clean(input[k]);
  const image = uploaded || (input.keep ? prev?.image : null);
  const history = [...(prev?.history || [])];
  if (prev) {
    const {history:ignored,...snapshot} = prev;
    history.unshift(snapshot);
  }
  game.visuals ??= {cast:[],style:''};
  if (!person) {
    person = {id:'subject_'+randomUUID(),name:clean(input.name,60)};
    game.visuals.cast.push(person);
  }
  if (input.style!==undefined) game.visuals.style=clean(input.style,240);
  person.appearance = {...fields,image,history:history.slice(0,8),revision:randomUUID(),at:Date.now()};
  game.emitState();
  game.scheduleSave();
  return {ok:true,id:person.id};
}

export function bindLooks(socket,engine) {
  let busy=false;
  socket.on('player:appearance',async (input,ack)=>{
    if (typeof ack!=='function') return;
    if (busy) return ack({error:'Speichern läuft.'});
    busy=true;
    try {
      const actor=socket.data.playerId;
      target(engine,actor,input);
      let uploaded;
      if (input.jpeg) {
        if (typeof input.jpeg!=='string' || input.jpeg.length>850000 || !input.jpeg.startsWith('/9j/'))
          throw Error('JPEG zu groß oder ungültig.');
        uploaded=await upload(engine,Buffer.from(input.jpeg,'base64'));
      }
      const run=game=>{
        if (actor!==socket.data.playerId) throw Error('Held gewechselt.');
        return saveLook(game,actor,input,uploaded);
      };
      ack(engine.change ? await engine.change(run) : run(engine));
    } catch(e) { ack({error:e.message || 'Speichern fehlgeschlagen.'}); }
    finally { busy=false; }
  });
}
