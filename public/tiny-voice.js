// Keep one sentence ahead of playback without blocking the game or buffering the entire story.
window.createTinyVoice = function() {
  let worker, context, generation = 0, pending, idle;
  const playing = new Set();
  function unlock() {
    context ??= new (window.AudioContext || window.webkitAudioContext)();
    return context.resume();
  }
  function stop() {
    generation++;
    for (const node of playing) {
      node.source.stop();
      node.finish();
    }
    clearTimeout(idle);
    idle = setTimeout(() => {
      worker?.terminate();
      worker = null;
    },120000);
  }
  async function render(args) {
    worker ??= new Worker('/tiny-worker.js',{type:'module'});
    return new Promise((resolve,reject) => {
      const timer = setTimeout(()=>fail('Zeitüberschreitung'),90000);
      function fail(error) {
        clearTimeout(timer);
        worker.terminate();
        worker = null;
        reject(new Error(error));
      }
      worker.onerror = event => fail(event.message);
      worker.onmessage = ({data}) => {
        if (data.error || !data.audio?.length) return fail(data.error || 'Keine Audiodaten');
        clearTimeout(timer);
        resolve(data.audio);
      };
      worker.postMessage(args);
    });
  }
  async function play(text,voice,mood,started) {
    stop();
    clearTimeout(idle);
    const token = generation;
    await unlock();
    const clean = text.replace(/[^\p{L}\p{M}\p{N}\s.,!?:;’'–-]/gu,' ').replace(/\s+/g,' ').trim();
    const sentences = clean.split(/(?<=[.!?])\s+/).filter(s=>/[\p{L}\p{N}]/u.test(s));
    if (!sentences.length) throw Error('Kein Text');
    const parts = sentences.flatMap(s=>s.match(/.{1,140}(?:\s+|$)|.{1,140}/gu));
    const style = ({combat:3,boss:9,mystery:9,dungeon:9,victory:2,tavern:1})[mood] ?? 0;
    let at = 0, last;
    if (pending) await pending.catch(()=>{});
    for (const part of parts) {
      if (token !== generation) return;
      pending = render([part,voice,style]);
      const audio = await pending;
      if (token !== generation) return;
      pending = null;
      const buffer = context.createBuffer(1,audio.length,24000);
      buffer.copyToChannel(audio,0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      const item = {source};
      const done = new Promise(resolve => {
        item.finish = source.onended = () => { playing.delete(item); resolve(); };
      });
      playing.add(item);
      at = Math.max(at,context.currentTime);
      source.start(at);
      started();
      at += buffer.duration + 0.13;
      await last;
      last = done;
    }
    await last;
  }
  return {play,stop,unlock};
};
