// Tiny Voca DE v0.2.0. Symbol mapping adapted from the Apache-2.0 German
// frontend. See models/tiny-voca-de/{LICENSE,NOTICE}. No text leaves the worker.
const ortBase = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const ipaBase = 'https://cdn.jsdelivr.net/npm/espeak-ng@1.0.2/dist/';
const model = 'https://raw.githubusercontent.com/baerm91/camelbob/04da6f6e1c0c2fd8e848ca27ad7475ca83245864/models/tiny-voca-de/tiny-voca-de.onnx';
let session, compiled, ort, espeak;

async function asset(url, expected) {
  const cache = await caches.open('camelbob-voca-0.2').catch(()=>null);
  const saved = await cache?.match(url);
  const response = saved || await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});
  if (!response.ok) throw Error('Download ' + response.status);
  const data = await response.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  if (Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('') !== expected) {
    await cache?.delete(url);
    throw Error('Dateiprüfung fehlgeschlagen');
  }
  if (!saved) await cache?.put(url,new Response(data)).catch(()=>{});
  return data;
}

const script = async (url,hash) => URL.createObjectURL(new Blob([await asset(url,hash)],{type:'text/javascript'}));
async function init() {
  const [runtime,wasmModule,wasmBinary,engine,ipa,weights] = await Promise.all([
    script(ortBase+'ort.wasm.min.mjs','6ef726f355b791129f7ddf3f62e7877a16b9b777abe87004b8ab306e6b9cf265'),
    script(ortBase+'ort-wasm-simd-threaded.mjs','30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8'),
    asset(ortBase+'ort-wasm-simd-threaded.wasm','71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4'),
    script(ipaBase+'espeak-ng.js','406c6655a6cacf34d84fc69dc4478c81b71518809080ce2d05df1b706d76429d'),
    asset(ipaBase+'espeak-ng.wasm','10d24bb7e4124e983aa9cd8cd96c52c8ea4b607d81956ec70846684e2827d532'),
    asset(model,'6cf45a6f7add6724c74e95f1fe7d1fd4980a0cd4ee13277006d27ea53293fd7d')
  ]);
  ort = await import(runtime);
  espeak = (await import(engine)).default;
  compiled = await WebAssembly.compile(ipa);
  ort.env.wasm.numThreads = 1;
  const wasm = URL.createObjectURL(new Blob([wasmBinary],{type:'application/wasm'}));
  ort.env.wasm.wasmPaths = {mjs:wasmModule,wasm};
  session = await ort.InferenceSession.create(new Uint8Array(weights),{executionProviders:['wasm']});
}
const symbols = ["<pad>", "<bos>", "<eos>", "<sp>", "<unk>", ",", ".", "?", "!", ";", ":", "\"", "'", "(", ")", "—", "…", "b", "d", "f", "h", "j", "k", "l", "m", "n", "p", "pf", "r", "s", "t", "ts", "v", "x", "z", "ç", "ŋ", "ɡ", "ɾ", "ʃ", "a", "aɪ", "aʊ", "eː", "i", "iː", "oː", "uː", "y", "yː", "øː", "œ", "ɑː", "ɔ", "ɔø", "ə", "ɛ", "ɛː", "ɜ", "ɪ", "ʊ", "ʊɐ", "<laugh>", "<chuckle>", "<giggle>", "<sigh>", "<relief>", "<gasp>", "<breath>", "<yawn>", "<clear_throat>", "<groan>", "<tsk>", "<hm>", "<uhm>", "<mhm>"];
const fallback = {"aɪə": ["aɪ", "ə"], "dʒ": ["d", "ʃ"], "eə": ["ɛ", "ɜ"], "eɪ": ["eː"], "iə": ["iː", "ə"], "tʃ": ["t", "ʃ"], "w": ["v"], "ð": ["d"], "ɐ": ["ɜ"], "ɑ": ["a"], "ɑ̃": ["a"], "ɒ": ["ɔ"], "ɔː": ["ɔ"], "ɔ̃": ["ɔ"], "əl": ["ə", "l"], "əʊ": ["oː"], "ɛɪ": ["ɛ", "ɪ"], "ɜː": ["øː"], "ɹ": ["ɾ"], "ʊə": ["uː", "ə"], "ʌ": ["a"], "ʒ": ["ʃ"], "θ": ["s"]};
async function render(text,voice,style) {
  const tokens=[1], stress=[0], unknown=[];
  const add=(t,l=0)=>{tokens.push(t);stress.push(l)};
  for(const part of text.split(/([.,!?;:])/u).filter(s=>s.trim())) {
    if (symbols.includes(part) && /^[.,!?;:]$/.test(part)) {add(symbols.indexOf(part));continue}
    const m=await espeak({locateFile:path=>path,arguments:['--phonout','out','--sep=_','-q','-b','1','--ipa','-v','de','-f','text'],
      preRun:[mod=>mod.FS.writeFile('text',part.trim()+'\n')],
      instantiateWasm(imports,done){WebAssembly.instantiate(compiled,imports).then(i=>done(i,compiled));return {}}
    });
    const ipa=m.FS.readFile('out',{encoding:'utf8'}).trim().replaceAll('??','ʊɐ').replace(/\([a-z-]+\)/gi,'');
    for(const word of ipa.split(/\s+/)) {
      if(tokens.at(-1)>=17) add(3);
      let main=false;
      for(const unit of word.split('_')) {
        const phone=unit.replace(/[ˈˌ()\p{Cf}]/gu,'');
        if(!phone) continue;
        let level=unit.includes('ˈ')&&!main?1:/[ˈˌ]/.test(unit)?2:0;
        if(level===1)main=true;
        const mapped=symbols.includes(phone)?[phone]:fallback[phone]||[phone];
        for(const v of mapped){
          const id=symbols.indexOf(v);
          if(id<0)unknown.push(v);
          add(id<0?4:id,level);level=0;
        }
      }
    }
  }
  add(2);
  const ints=(a,d=[1])=>new ort.Tensor('int64',BigInt64Array.from(a,BigInt),d);
  const scalar=v=>new ort.Tensor('float32',Float32Array.of(v),[1]);
  if(tokens.length>512 || tokens.length<3) throw Error('Ungültige Textlänge');
  const res=await session.run({tokens:ints(tokens,[1,tokens.length]),stress:ints(stress,[1,tokens.length]),
    voice:ints([voice]),style:ints([style]),speed:scalar(1),pitch_range:scalar(1),pitch_shift:scalar(0)});
  return {audio:res.audio.data,unknown};
}
self.onmessage=async({data})=>{
 try{
  const t=performance.now();
  if(!session) await init();
  const t2=performance.now();
  const {audio,unknown}=await render(...data);
  postMessage({audio,unknown,init:Math.round(t2-t),ms:Math.round(performance.now()-t2)},[audio.buffer])
 }catch(e){postMessage({error:String(e)+' '+e.stack})}
}
