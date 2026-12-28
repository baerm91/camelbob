window.createRoomChat = function createRoomChat(root, send, badge, openChat, onUnread) {
  const notices = document.getElementById('toast-container');
  let slot;
  function clearPreviews() {
    notices.querySelectorAll('.chat-preview').forEach(node => node.remove());
  }
  function preview(message) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'toast chat-preview';
    const title = document.createElement('strong');
    title.textContent = '💬 ' + message.name;
    const text = document.createElement('span');
    text.textContent = message.text;
    node.append(title, text);
    node.addEventListener('click', () => {
      clearPreviews();
      if (openChat) openChat();
      else root.scrollIntoView({block:'center'});
      read();
    });
    notices.prepend(node);
    // Keep rapid exchanges from covering the game controls.
    notices.querySelectorAll('.chat-preview')[2]?.remove();
    setTimeout(() => node.remove(), 6500);
  }
  const list = root.querySelector('[role=log]');
  const form = root.querySelector('form');
  const input = form.querySelector('textarea');
  const button = form.querySelector('button');
  const error = form.querySelector('[role=alert]');
  const time = new Intl.DateTimeFormat('de-AT',{hour:'2-digit',minute:'2-digit'});
  let last, unread=0, pending, sending=false;
  function read() {
    unread=0;
    if (badge) badge.classList.add('hidden');
    onUnread?.(unread);
    list.scrollTop=list.scrollHeight;
  }
  function update(messages=[], self, activeSlot) {
    if (slot !== activeSlot) {
      slot = activeSlot;
      last = undefined;
      clearPreviews();
      read();
    }
    const newest=messages.at(-1)?.id || '';
    if (last===newest) return;
    const atBottom=list.scrollHeight-list.scrollTop-list.clientHeight<48;
    const previous=messages.findIndex(m=>m.id===last);
    // The first snapshot and restored histories are not new messages.
    const incoming = last === '' || previous >= 0
      ? messages.slice(previous+1).filter(m=>m.author!==self) : [];
    incoming.slice(-2).forEach(preview);
    if (badge && (!root.classList.contains('active') || document.hidden)) {
      unread+=incoming.length;
      badge.textContent=unread>9?'9+':String(unread);
      badge.classList.toggle('hidden',!unread);
      onUnread?.(unread);
    }
    const follow=last===undefined || atBottom || messages.at(-1)?.author===self;
    last=newest;
    const rows=messages.map(m=>{
      const row=document.createElement('div');
      row.className='chat-row'+(m.author===self?' mine':'');
      const name=document.createElement('strong');
      name.textContent=m.name;
      const stamp=document.createElement('time');
      stamp.textContent=time.format(m.at);
      const content=document.createElement('p');
      content.textContent=m.text;
      row.append(name,stamp,content);
      return row;
    });
    if(!rows.length) {
      const empty=document.createElement('p');
      empty.className='chat-empty';
      empty.textContent='Noch keine Nachrichten.';
      rows.push(empty);
    }
    const offset=list.scrollTop;
    list.replaceChildren(...rows);
    list.scrollTop=follow?list.scrollHeight:offset;
    if(follow) requestAnimationFrame(()=>{list.scrollTop=list.scrollHeight});
  }
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches){
      e.preventDefault(); form.requestSubmit();
    }
  });
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const text=input.value.trim();
    if(!text || sending) return;
    if(pending?.text!==text) pending={id:crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),text};
    button.disabled=sending=true;
    button.textContent='…';
    error.textContent='';
    try {
      const response=await send(pending);
      if(!response?.ok) throw new Error(response?.error || 'Senden fehlgeschlagen.');
      if(input.value.trim()===text) input.value='';
      pending=null;
      input.focus({preventScroll:true});
    } catch(err) {
      error.textContent=err.message || 'Bitte erneut senden.';
    } finally { button.disabled=sending=false; button.textContent='Senden'; }
  });
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && root.classList.contains('active')) read();
  });
  return {update,read,allow(value){form.hidden=!value;}};
};
