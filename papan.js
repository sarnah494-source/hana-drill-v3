(function(){
  const DB_URL = 'https://hana-drill-default-rtdb.asia-southeast1.firebasedatabase.app';
  const AUTH_KEY = 'hana_auth_v7';
  const AVATARS = [
    {e:'🦊',n:'Kitsune'},
    {e:'🐱',n:'Neko'},
    {e:'🐰',n:'Usagi'},
    {e:'🐻',n:'Kuma'},
    {e:'🐼',n:'Panda'},
    {e:'🐸',n:'Kaeru'},
    {e:'🌸',n:'Sakura'},
    {e:'⭐',n:'Hoshi'},
    {e:'🍙',n:'Onigiri'},
    {e:'🍡',n:'Dango'},
    {e:'🌙',n:'Tsuki'},
    {e:'🎀',n:'Ribbon'}
  ];
  const COLOR_THEMES = [
    {id:'sakura',label:'Sakura & Ungu',sub:'Bawaan Hana',sw:['#ed78a8','#9d76c9']},
    {id:'monochrome',label:'Monokrom + Aksen',sub:'Tombol & ikon berwarna',sw:['#27272a','#d95b8c']},
    {id:'terracotta',label:'Terracotta & Krim',sub:'Hangat & lembut',sw:['#c85a38','#f5ebe0']},
    {id:'cobalt',label:'Kobalt & Slate',sub:'Sejuk & tajam',sw:['#2563eb','#cbd8e6']},
    {id:'sage',label:'Sage & Charcoal',sub:'Tenang & alami',sw:['#3f7d58','#2b3832']}
  ];

  let currentUser = null;
  let playersCache = {};
  let scoresCache = {};
  let pendingUser = null;
  let pickedRegIcon = AVATARS[0].e;
  let pickedProfIcon = AVATARS[0].e;
  let pickedProfTheme = 'sakura';
  let regOpen = false;
  let lbMode = 'board';
  let lbLesson = 'all';
  let lbKind = 'all';
  let lbQType = 'all';
  let pendingDeleteItem = null;
  let isDeletingLog = false;

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s||'').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const nameKey = n => String(n||'').trim().toLowerCase().replace(/[^a-z0-9_\u3040-\u30ff\u4e00-\u9faf-]/g,'_').replace(/_+/g,'_').replace(/^_|_$/g,'').slice(0,24);

  function sanitizeTheme(t){
    if(window.HanaTheme && typeof window.HanaTheme.sanitize === 'function'){
      return window.HanaTheme.sanitize(t);
    }
    return COLOR_THEMES.some(x=>x.id===t) ? t : 'sakura';
  }

  function applyThemeForUser(user){
    const key = user && user.key ? user.key : null;
    let theme = 'sakura';
    if(key){
      const p = playersCache[key] || {};
      if(p.colorTheme){
        theme = sanitizeTheme(p.colorTheme);
      } else if(user.colorTheme){
        theme = sanitizeTheme(user.colorTheme);
      } else if(window.HanaTheme && typeof window.HanaTheme.getForUser === 'function'){
        theme = sanitizeTheme(window.HanaTheme.getForUser(key));
      }
    } else if(window.HanaTheme && typeof window.HanaTheme.getForUser === 'function'){
      theme = sanitizeTheme(window.HanaTheme.getForUser(null));
    }
    if(window.HanaTheme && typeof window.HanaTheme.apply === 'function'){
      window.HanaTheme.apply(theme, key);
    }
    return theme;
  }

  async function syncThemeToFirebase(userKey, themeId){
    const clean = sanitizeTheme(themeId);
    if(window.HanaTheme && typeof window.HanaTheme.apply === 'function'){
      window.HanaTheme.apply(clean, userKey || null);
    }
    if(!userKey) return;
    if(playersCache[userKey]) playersCache[userKey].colorTheme = clean;
    if(currentUser && currentUser.key === userKey) currentUser.colorTheme = clean;
    saveSession(currentUser);
    try{
      await fbFetch(`/players/${encodeURIComponent(userKey)}/colorTheme.json`, {
        method:'PUT',
        body:JSON.stringify(clean)
      });
    }catch(e){}
  }

  function hashPin(pin){
    let h = 2166136261;
    const str = 'hana_pin_v7:' + String(pin||'');
    for(let i=0;i<str.length;i++){
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'fnv_' + (h >>> 0).toString(16);
  }

  function showToast(msg){
    let t = $('#toast');
    if(!t){
      t = document.createElement('div');
      t.id = 'toast';
      t.className = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(showToast._tm);
    showToast._tm = setTimeout(()=>t.classList.remove('on'), 2600);
  }

  function celebrate(icon, title, desc, cb){
    const ov = $('#celebOverlay');
    if(!ov){ if(cb) cb(); return; }
    $('#celebIcon').textContent = icon || '🌸';
    $('#celebTitle').textContent = title || 'Berhasil!';
    $('#celebDesc').textContent = desc || '';
    ov.classList.add('open');
    setTimeout(()=>{
      ov.classList.remove('open');
      if(cb) cb();
    }, 1150);
  }

  async function fbFetch(path, opts={}){
    const url = DB_URL + path + (path.includes('?') ? '&' : '?') + '_t=' + Date.now();
    const res = await fetch(url, Object.assign({cache:'no-store'}, opts));
    if(!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  function saveSession(u){
    if(u && u.key){
      const payload = {
        key: u.key,
        name: u.name,
        icon: u.icon || '🦊',
        colorTheme: sanitizeTheme(u.colorTheme || (playersCache[u.key] && playersCache[u.key].colorTheme))
      };
      try{ localStorage.setItem(AUTH_KEY, JSON.stringify(payload)); }catch(e){}
      if(window.HanaTheme && typeof window.HanaTheme.apply === 'function'){
        window.HanaTheme.apply(payload.colorTheme, payload.key);
      }
    } else {
      try{ localStorage.removeItem(AUTH_KEY); }catch(e){}
    }
  }

  function loadSession(){
    try{
      const raw = localStorage.getItem(AUTH_KEY);
      if(!raw) return null;
      const d = JSON.parse(raw);
      return (d && d.key && d.name) ? d : null;
    }catch(e){ return null; }
  }

  function renderHeaderUser(){
    const pill = $('#authUserPill');
    const nameEl = $('#authUserName');
    const avEl = $('#authUserAv');
    if(pill && nameEl && avEl){
      if(currentUser){
        const p = playersCache[currentUser.key] || currentUser;
        nameEl.textContent = p.name || currentUser.name;
        avEl.textContent = p.icon || currentUser.icon || '🦊';
        pill.classList.remove('hidden');
      } else {
        pill.classList.add('hidden');
      }
    }
    const logoutBtn = $('#pLogout');
    if(logoutBtn) logoutBtn.classList.toggle('hidden', !currentUser);
  }

  function buildIconGrid(containerId, selectedIcon, onPick){
    const grid = $(containerId);
    if(!grid) return;
    grid.innerHTML = '';
    AVATARS.forEach(item=>{
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ico-opt' + (item.e === selectedIcon ? ' sel' : '');
      b.title = item.n;
      b.innerHTML = `<span class="ico-em">${item.e}</span><span class="ico-nm">${esc(item.n)}</span>`;
      b.onclick = ()=>{
        grid.querySelectorAll('.ico-opt').forEach(x=>x.classList.remove('sel'));
        b.classList.add('sel');
        onPick(item.e);
      };
      grid.appendChild(b);
    });
  }

  function buildThemeGrid(containerId, selectedTheme, onPick){
    const grid = $(containerId);
    if(!grid) return;
    grid.innerHTML = '';
    const active = sanitizeTheme(selectedTheme);
    COLOR_THEMES.forEach(item=>{
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'theme-opt' + (item.id === active ? ' sel' : '');
      b.innerHTML = `<span class="theme-swatches"><i style="background:${item.sw[0]}"></i><i style="background:${item.sw[1]}"></i></span><span class="theme-meta"><span class="theme-nm">${esc(item.label)}</span><span class="theme-sub">${esc(item.sub)}</span></span>`;
      b.onclick = ()=>{
        grid.querySelectorAll('.theme-opt').forEach(x=>x.classList.remove('sel'));
        b.classList.add('sel');
        onPick(item.id);
      };
      grid.appendChild(b);
    });
  }

  function openAuthModal(opts={}){
    pendingUser = null;
    regOpen = !!opts.openRegister;
    $('#authStepPick').classList.remove('hidden');
    $('#authStepPin').classList.add('hidden');
    $('#regBox').classList.toggle('hidden', !regOpen);
    $('#regErr').textContent = '';
    $('#regName').value = '';
    $('#regPin').value = '';
    $('#regPin2').value = '';
    pickedRegIcon = AVATARS[0].e;
    buildIconGrid('#iconGrid', pickedRegIcon, e => pickedRegIcon = e);

    const isSwitch = !!currentUser;
    $('#authModeBadge').textContent = isSwitch ? '🔄 GANTI AKUN' : '🔐 HALAMAN LOGIN';
    $('#authModeBadge').classList.toggle('switch', isSwitch);
    $('#authPickTitle').textContent = isSwitch ? 'Ganti ke Akun Lain' : 'Pilih Akun Pemain';
    $('#authPickDesc').textContent = isSwitch
      ? 'Pilih akun terdaftar dan masukkan Hana PIN-nya untuk beralih sesi.'
      : 'Tap akunmu di bawah untuk masuk dengan Hana PIN, atau buat akun baru.';

    renderUserCards();
    renderHeaderUser();
    $('#playerModal').classList.add('open');
  }

  function closeAuthModal(){
    $('#playerModal').classList.remove('open');
    pendingUser = null;
  }

  function renderUserCards(){
    const wrap = $('#pList');
    if(!wrap) return;
    wrap.innerHTML = '';
    const list = Object.values(playersCache || {}).sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0));
    if(!list.length){
      wrap.innerHTML = '<div class="lbempty" style="grid-column:1/-1">Belum ada akun terdaftar. Klik <b>Buat Akun Pemain Baru</b> di bawah ya!</div>';
      return;
    }
    list.forEach(p=>{
      const isCur = currentUser && currentUser.key === p.key;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'ucard' + (isCur ? ' active' : '');
      card.innerHTML = `<div class="uico">${esc(p.icon||'🦊')}</div><div class="uname">${esc(p.name)}</div><div class="utag">${isCur ? '● Sesi Aktif' : '🔒 Pakai PIN'}</div>`;
      card.onclick = ()=>openPinStep(p);
      wrap.appendChild(card);
    });
  }

  function updatePinDots(len){
    $$('#pinDots .pdot').forEach((d,i)=>d.classList.toggle('fill', i < len));
  }

  function openPinStep(p){
    pendingUser = p;
    $('#authStepPick').classList.add('hidden');
    $('#authStepPin').classList.remove('hidden');
    $('#pinTargetIcon').textContent = p.icon || '🦊';
    $('#pinTargetName').textContent = p.name;
    $('#pinTargetSub').textContent = 'Masukkan Hana PIN (4–6 digit) untuk membuka akun ini';
    $('#pinVerifyErr').textContent = '';
    const inp = $('#pinVerifyInput');
    inp.value = '';
    updatePinDots(0);
    setTimeout(()=>inp.focus(), 60);
  }

  async function verifyPinAndLogin(){
    if(!pendingUser) return;
    const pin = String($('#pinVerifyInput').value||'').trim();
    if(!/^\d{4,6}$/.test(pin)){
      $('#pinVerifyErr').textContent = 'PIN harus berupa 4–6 digit angka.';
      return;
    }
    let fresh = playersCache[pendingUser.key] || pendingUser;
    try{
      const remote = await fbFetch(`/players/${encodeURIComponent(pendingUser.key)}.json`);
      if(remote && remote.key){
        fresh = remote;
        playersCache[remote.key] = remote;
      }
    }catch(e){}

    if(!fresh.pinHash){
      $('#pinVerifyErr').textContent = 'Akun lama belum punya PIN. Hubungi admin atau buat akun baru.';
      return;
    }
    if(fresh.pinHash !== hashPin(pin)){
      $('#pinVerifyErr').textContent = 'PIN salah! Coba periksa kembali.';
      $('#pinVerifyInput').value = '';
      updatePinDots(0);
      return;
    }

    const savedTheme = sanitizeTheme(
      fresh.colorTheme ||
      (window.HanaTheme && window.HanaTheme.getForUser(fresh.key)) ||
      'sakura'
    );
    if(!fresh.colorTheme){
      fresh.colorTheme = savedTheme;
      try{
        await fbFetch(`/players/${encodeURIComponent(fresh.key)}/colorTheme.json`, {
          method:'PUT',
          body:JSON.stringify(savedTheme)
        });
      }catch(e){}
    }

    currentUser = {
      key: fresh.key,
      name: fresh.name,
      icon: fresh.icon || '🦊',
      colorTheme: savedTheme
    };
    saveSession(currentUser);
    applyThemeForUser(currentUser);
    renderHeaderUser();
    closeAuthModal();
    renderLiveBoard();
    if($('#lbModal').classList.contains('open')) renderLb();
    celebrate(currentUser.icon, 'Selamat Datang, ' + currentUser.name + '!', 'Sesi akun aktif dan siap mencatat skor ke Papan Nilai.');
  }

  async function registerNewAccount(){
    const name = String($('#regName').value||'').trim();
    const pin = String($('#regPin').value||'').trim();
    const pin2 = String($('#regPin2').value||'').trim();
    const key = nameKey(name);

    if(!name || !key){
      $('#regErr').textContent = 'Nama pemain wajib diisi (huruf/angka).';
      return;
    }
    if(!/^\d{4,6}$/.test(pin)){
      $('#regErr').textContent = 'Buat PIN berupa 4–6 digit angka.';
      return;
    }
    if(pin !== pin2){
      $('#regErr').textContent = 'Konfirmasi PIN tidak sama.';
      return;
    }

    let exists = !!playersCache[key];
    try{
      const check = await fbFetch(`/players/${encodeURIComponent(key)}.json`);
      if(check && check.key) exists = true;
    }catch(e){}

    if(exists){
      $('#regErr').textContent = 'Nama akun ini sudah terdaftar. Silakan pilih akunnya & masukkan PIN.';
      return;
    }

    const chosenTheme = sanitizeTheme(
      (window.HanaTheme && window.HanaTheme.getForUser(key)) ||
      (window.HanaTheme && window.HanaTheme.getForUser(null)) ||
      'sakura'
    );
    const now = Date.now();
    const payload = {
      key,
      name,
      icon: pickedRegIcon || '🦊',
      colorTheme: chosenTheme,
      pinHash: hashPin(pin),
      createdAt: now,
      updatedAt: now
    };

    try{
      await fbFetch(`/players/${encodeURIComponent(key)}.json`, {
        method:'PUT',
        body:JSON.stringify(payload)
      });
      playersCache[key] = payload;
      currentUser = { key, name, icon: payload.icon, colorTheme: chosenTheme };
      saveSession(currentUser);
      applyThemeForUser(currentUser);
      renderHeaderUser();
      closeAuthModal();
      renderLiveBoard();
      if($('#lbModal').classList.contains('open')) renderLb();
      celebrate(payload.icon, 'Akun Dibuat!', 'Halo ' + name + ', akun & PIN kamu sudah aktif.');
    }catch(e){
      $('#regErr').textContent = 'Gagal menyimpan akun ke server. Coba lagi.';
    }
  }

  function logoutCurrentUser(){
    const prevName = currentUser ? currentUser.name : '';
    currentUser = null;
    saveSession(null);
    applyThemeForUser(null);
    renderHeaderUser();
    closeProfileModal();
    renderLiveBoard();
    if($('#lbModal').classList.contains('open')) renderLb();
    showToast(prevName ? ('Keluar dari akun ' + prevName) : 'Sudah keluar dari akun');
    openAuthModal({ openRegister:false });
  }

  function openProfileModal(){
    if(!currentUser){
      $('#profileNeedLogin').classList.remove('hidden');
      $('#profileForm').classList.add('hidden');
      $('#profileModal').classList.add('open');
      return;
    }
    $('#profileNeedLogin').classList.add('hidden');
    $('#profileForm').classList.remove('hidden');
    const p = playersCache[currentUser.key] || currentUser;
    pickedProfIcon = p.icon || currentUser.icon || '🦊';
    pickedProfTheme = applyThemeForUser(Object.assign({}, currentUser, p));
    $('#setSessionAv').textContent = pickedProfIcon;
    $('#setSessionName').textContent = p.name || currentUser.name;
    $('#profCurAvatar').textContent = pickedProfIcon;
    $('#profCurName').textContent = p.name || currentUser.name;
    $('#profNameInput').value = p.name || currentUser.name;
    $('#profOldPin').value = '';
    $('#profNewPin').value = '';
    $('#profNewPin2').value = '';
    $('#profErr').textContent = '';
    buildIconGrid('#profIconGrid', pickedProfIcon, e => {
      pickedProfIcon = e;
      $('#profCurAvatar').textContent = e;
      $('#setSessionAv').textContent = e;
    });
    buildThemeGrid('#profThemeGrid', pickedProfTheme, t => {
      pickedProfTheme = sanitizeTheme(t);
      syncThemeToFirebase(currentUser.key, pickedProfTheme);
    });
    $('#profileModal').classList.add('open');
  }

  function closeProfileModal(){
    $('#profileModal').classList.remove('open');
  }

  async function saveProfileChanges(){
    if(!currentUser) return;
    const key = currentUser.key;
    let fresh = playersCache[key] || currentUser;
    try{
      const remote = await fbFetch(`/players/${encodeURIComponent(key)}.json`);
      if(remote && remote.key) fresh = remote;
    }catch(e){}

    const newName = String($('#profNameInput').value||'').trim();
    const oldPin = String($('#profOldPin').value||'').trim();
    const newPin = String($('#profNewPin').value||'').trim();
    const newPin2 = String($('#profNewPin2').value||'').trim();
    const newTheme = sanitizeTheme(pickedProfTheme);

    if(!newName){
      $('#profErr').textContent = 'Nama pemain tidak boleh kosong.';
      return;
    }

    let nextPinHash = fresh.pinHash;
    if(newPin || newPin2){
      if(!/^\d{4,6}$/.test(oldPin) || hashPin(oldPin) !== fresh.pinHash){
        $('#profErr').textContent = 'Masukkan PIN saat ini dengan benar untuk mengganti PIN.';
        return;
      }
      if(!/^\d{4,6}$/.test(newPin)){
        $('#profErr').textContent = 'PIN baru harus 4–6 digit angka.';
        return;
      }
      if(newPin !== newPin2){
        $('#profErr').textContent = 'Konfirmasi PIN baru tidak cocok.';
        return;
      }
      nextPinHash = hashPin(newPin);
    }

    const updated = Object.assign({}, fresh, {
      key,
      name: newName,
      icon: pickedProfIcon || '🦊',
      colorTheme: newTheme,
      pinHash: nextPinHash,
      updatedAt: Date.now()
    });

    try{
      await fbFetch(`/players/${encodeURIComponent(key)}.json`, {
        method:'PUT',
        body:JSON.stringify(updated)
      });
      playersCache[key] = updated;
      currentUser = {
        key,
        name: updated.name,
        icon: updated.icon,
        colorTheme: newTheme
      };
      saveSession(currentUser);
      applyThemeForUser(currentUser);
      renderHeaderUser();
      closeProfileModal();
      renderLiveBoard();
      if($('#lbModal').classList.contains('open')) renderLb();
      celebrate(updated.icon, 'Pengaturan Tersimpan!', 'Profil & tema warna akunmu sudah diperbarui.');
    }catch(e){
      $('#profErr').textContent = 'Gagal menyimpan perubahan. Coba lagi.';
    }
  }

  function formatTime(ts){
    if(!ts) return '';
    try{
      const d = new Date(ts);
      const tgl = d.toLocaleDateString('id-ID', { day:'2-digit', month:'short', year:'numeric' });
      const jam = d.toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit' });
      return `${tgl} · ${jam}`;
    }catch(e){ return ''; }
  }

  function qTypeLabel(item){
    const raw = String(item.qType || item.type || '').toLowerCase();
    const isListen = !!item.listen || raw.includes('listen') || raw.includes('dengar');
    const isMcq = raw === 'mcq' || raw.includes('pilihan') || raw.includes('ganda');
    if(isListen && isMcq) return { key:'listen', label:'🎧 Dengar · PG' };
    if(isListen) return { key:'listen', label:'🎧 Dengar' };
    if(isMcq) return { key:'mcq', label:'🔘 Pilihan Ganda' };
    return { key:'typing', label:'⌨️ Mengetik' };
  }

  function hintBadgeHtml(item){
    const noHint = (item.hintMode === 'off') || (item.useHint === false);
    return noHint
      ? '<span class="hint-tag off">🔥 Tanpa Petunjuk</span>'
      : '<span class="hint-tag on">💡 Pakai Petunjuk</span>';
  }

  function getAllEntries(){
    const out = [];
    Object.entries(scoresCache || {}).forEach(([uKey, userBuckets])=>{
      if(!userBuckets || typeof userBuckets !== 'object') return;
      const p = playersCache[uKey] || {};
      Object.entries(userBuckets).forEach(([slotKey, bucket])=>{
        if(!bucket || typeof bucket !== 'object') return;
        Object.entries(bucket).forEach(([itemKey, item])=>{
          if(!item || typeof item !== 'object') return;
          const total = Number(item.total || 0);
          const correct = Number(item.correct || 0);
          const pct = item.pct != null ? Number(item.pct) : (total ? Math.round((correct/total)*100) : 0);
          const lessonNum = Number(item.lesson || String(slotKey).match(/l(\d+)/i)?.[1] || 0);
          const kind = item.kind || (String(slotKey).includes('materi') ? 'materi' : 'kotoba');
          out.push(Object.assign({}, item, {
            _uKey: uKey,
            _slotKey: slotKey,
            _itemKey: itemKey,
            _path: `/scores/${encodeURIComponent(uKey)}/${encodeURIComponent(slotKey)}/${encodeURIComponent(itemKey)}.json`,
            userName: item.userName || p.name || uKey,
            userIcon: item.userIcon || p.icon || '🦊',
            lesson: lessonNum,
            kind,
            correct,
            total,
            pct,
            ts: Number(item.ts || item.updatedAt || 0)
          }));
        });
      });
    });
    return out;
  }

  function compareEntries(a, b){
    if(b.correct !== a.correct) return b.correct - a.correct;
    if(b.pct !== a.pct) return b.pct - a.pct;
    const aNoHint = (a.hintMode === 'off' || a.useHint === false) ? 1 : 0;
    const bNoHint = (b.hintMode === 'off' || b.useHint === false) ? 1 : 0;
    if(bNoHint !== aNoHint) return bNoHint - aNoHint;
    return (b.ts || 0) - (a.ts || 0);
  }

  function getBestPerUser(entries){
    const map = new Map();
    entries.forEach(e=>{
      const prev = map.get(e._uKey);
      if(!prev || compareEntries(e, prev) < 0){
        map.set(e._uKey, e);
      }
    });
    return [...map.values()].sort(compareEntries);
  }

  function getOverallStandings(allEntries){
    const byUser = new Map();
    allEntries.forEach(e=>{
      if(!byUser.has(e._uKey)){
        const p = playersCache[e._uKey] || {};
        byUser.set(e._uKey, {
          _uKey: e._uKey,
          userName: p.name || e.userName || e._uKey,
          userIcon: p.icon || e.userIcon || '🦊',
          bestBySlot: new Map(),
          sessionsCount: 0,
          noHintCount: 0,
          lastTs: 0
        });
      }
      const u = byUser.get(e._uKey);
      u.sessionsCount += 1;
      if(e.hintMode === 'off' || e.useHint === false) u.noHintCount += 1;
      if((e.ts || 0) > u.lastTs) u.lastTs = e.ts || 0;
      const slotId = `${e.lesson}_${e.kind}`;
      const prevSlot = u.bestBySlot.get(slotId);
      if(!prevSlot || compareEntries(e, prevSlot) < 0){
        u.bestBySlot.set(slotId, e);
      }
    });

    const rows = [];
    byUser.forEach(u=>{
      let totalPts = 0;
      let sumCorrect = 0;
      let sumTotal = 0;
      u.bestBySlot.forEach(s=>{
        totalPts += Number(s.correct || 0);
        sumCorrect += Number(s.correct || 0);
        sumTotal += Number(s.total || 0);
      });
      const avgPct = sumTotal ? Math.round((sumCorrect / sumTotal) * 100) : 0;
      rows.push({
        _uKey: u._uKey,
        userName: u.userName,
        userIcon: u.userIcon,
        totalPts,
        slotsCleared: u.bestBySlot.size,
        sessionsCount: u.sessionsCount,
        noHintCount: u.noHintCount,
        avgPct,
        lastTs: u.lastTs
      });
    });

    rows.sort((a,b)=>{
      if(b.totalPts !== a.totalPts) return b.totalPts - a.totalPts;
      if(b.avgPct !== a.avgPct) return b.avgPct - a.avgPct;
      if(b.noHintCount !== a.noHintCount) return b.noHintCount - a.noHintCount;
      return (b.lastTs || 0) - (a.lastTs || 0);
    });
    return rows;
  }

  function renderLiveBoard(){
    const grid = $('#liveGrid');
    const leader = $('#liveLeader');
    const badge = $('#liveBadge');
    if(!grid || !leader) return;

    const all = getAllEntries();
    if(!all.length){
      if(badge) badge.textContent = 'SIAP';
      leader.innerHTML = 'Belum ada catatan skor di papan. Yuk selesaikan satu sesi ujian untuk mulai mengisi klasemen!';
      grid.innerHTML = '';
      return;
    }

    if(badge) badge.textContent = 'LIVE';
    const standings = getOverallStandings(all);
    const top1 = standings[0];
    const second = standings[1];

    let summaryHtml = `👑 Pemuncak klasemen saat ini: <b>${esc(top1.userIcon)} ${esc(top1.userName)}</b> dengan <b>${top1.totalPts} poin</b> (${top1.slotsCleared} kategori · akurasi ${top1.avgPct}%).`;
    if(second){
      const gap = Math.max(0, top1.totalPts - second.totalPts);
      summaryHtml += gap === 0
        ? ` Posisi #2 <span class="rival-hi">${esc(second.userName)}</span> menempel ketat dengan poin sama!`
        : ` <span class="rival-hi">${esc(second.userName)}</span> di posisi #2 terpaut <b>${gap} poin</b>.`;
    }

    if(currentUser){
      const myIdx = standings.findIndex(r=>r._uKey === currentUser.key);
      if(myIdx === 0){
        summaryHtml += ` Kamu sedang memimpin di <b>#1</b> — pertahankan! 🔥`;
      } else if(myIdx > 0){
        const me = standings[myIdx];
        const ahead = standings[myIdx - 1];
        const need = Math.max(1, ahead.totalPts - me.totalPts + 1);
        summaryHtml += ` Posisi kamu <b>#${myIdx + 1}</b> (${me.totalPts} poin) — butuh <b>+${need} poin</b> lagi untuk menyalip <b>${esc(ahead.userName)}</b>!`;
      } else {
        summaryHtml += ` Kamu belum punya poin tercatat — ayo mulai ujian pertamamu!`;
      }
    }
    leader.innerHTML = summaryHtml;

    const medals = ['🥇','🥈','🥉','4️⃣'];
    grid.innerHTML = standings.slice(0, 4).map((r, idx)=>{
      const isMe = currentUser && currentUser.key === r._uKey;
      const cls = ['live-card', idx===0?'top1':'', isMe?'me-card':''].filter(Boolean).join(' ');
      return `<div class="${cls}">
        <div class="live-left">
          <div class="live-rank">${medals[idx] || ('#'+(idx+1))}</div>
          <div class="live-ico">${esc(r.userIcon)}</div>
          <div class="live-info">
            <div class="lname">${esc(r.userName)}${isMe ? ' <span class="pill">Kamu</span>' : ''}</div>
            <div class="lmeta">${r.slotsCleared} kategori · Akurasi ${r.avgPct}% · ${r.sessionsCount}x main</div>
          </div>
        </div>
        <div class="lpts">${r.totalPts}<small>POIN</small></div>
      </div>`;
    }).join('');
  }

  function buildBanterHtml(list, mode){
    if(!list || list.length < 2 || mode !== 'board') return '';
    const first = list[0];
    const second = list[1];
    const gap = Math.max(0, Number(first.correct || 0) - Number(second.correct || 0));
    const quote = gap === 0
      ? `Sengit! ${first.userName} dan ${second.userName} sama-sama mengoleksi ${first.correct} poin (${first.pct}%). Satu soal saja bisa mengubah tahta!`
      : `${first.userName} memimpin di puncak dengan selisih ${gap} poin dari ${second.userName}. Siapa yang bakal menyalip di sesi berikutnya?`;
    return `<div class="banter-card">
      <div class="banter-head"><span>⚔️ SOROTAN PERSAINGAN</span><span>${list.length} PEMAIN</span></div>
      <div class="banter-who">${esc(first.userIcon)} ${esc(first.userName)} vs ${esc(second.userIcon)} ${esc(second.userName)}</div>
      <p class="banter-quote">${esc(quote)}</p>
    </div>`;
  }

  function openLb(initialMode){
    if(initialMode === 'history' || initialMode === 'board') lbMode = initialMode;
    $('#lbModal').classList.add('open');
    renderLb();
  }

  function closeLb(){
    $('#lbModal').classList.remove('open');
  }

  function startPracticeFromRecord(item, onlyWrong){
    const lessonNum = Number(item.lesson || 1);
    const lessonObj = (window.LESSONS || []).find(L=>L.n === lessonNum && L.active);
    if(!lessonObj || typeof lessonObj.getData !== 'function'){
      showToast('Materi lesson ini belum aktif.');
      return;
    }
    const d = lessonObj.getData();
    const kind = item.kind === 'materi' ? 'materi' : 'kotoba';
    const pool = kind === 'materi' ? (d.materi || []) : (d.kotoba || []);
    if(!pool.length){
      showToast('Bank soal kosong.');
      return;
    }

    const dir = (item.dir === 'jpid') ? 'jpid' : 'idjp';
    const toJp = dir === 'idjp';
    const qTypeInfo = qTypeLabel(item);
    const useMcq = (kind === 'materi' && qTypeInfo.key === 'mcq');

    let selectedRaw = [];
    const savedDetails = Array.isArray(item.details) ? item.details : [];
    if(onlyWrong && savedDetails.length){
      const wrongPrompts = new Set(savedDetails.filter(x=>!x.ok).map(x=>String(x.prompt||'').trim()));
      selectedRaw = pool.filter(raw=>{
        const pId = String(raw.id||'').trim();
        const pJp = String(raw.jp||'').trim();
        return wrongPrompts.has(pId) || wrongPrompts.has(pJp);
      });
      if(!selectedRaw.length){
        showToast('Tidak ada soal salah di catatan ini!');
        return;
      }
    } else {
      const targetCount = Math.min(pool.length, Math.max(1, Number(item.total || 10)));
      selectedRaw = pool.slice(0, targetCount);
    }

    if(!window.state) return;
    window.state.lesson = lessonObj;
    window.state.kind = kind;
    window.state.dir = dir;
    window.state.order = 'ordered';
    window.state.type = useMcq ? 'mcq' : 'typing';
    window.state.listen = (qTypeInfo.key === 'listen');
    window.state.hintMode = (item.hintMode === 'off') ? 'off' : 'on';
    window.state.count = selectedRaw.length;
    window.state.returnTo = 'leaderboard';
    window.state.sessionAttempt = Number(item.attempt || 1) + 1;
    window.state.reviewSource = {
      fromUser: item.userName,
      onlyWrong: !!onlyWrong,
      lesson: lessonNum,
      kind
    };

    const buildOpts = (rawItem) => {
      const correct = toJp ? rawItem.jp : rawItem.id;
      const dist = pool.filter(x=>(toJp?x.jp:x.id)!==correct).slice(0,3).map(x=>toJp?x.jp:x.id);
      return [correct, ...dist].sort(()=>Math.random()-0.5);
    };

    window.state.questions = selectedRaw.map((rawItem, idx)=>({
      num: idx+1,
      cat: rawItem.cat || (kind==='kotoba'?'Kotoba':'Materi'),
      prompt: toJp ? rawItem.id : rawItem.jp,
      hint: toJp ? rawItem.hintJp : rawItem.hintId,
      answer: toJp ? rawItem.jp : rawItem.id,
      acceptJp: rawItem.acceptJp || [rawItem.jp],
      acceptId: rawItem.acceptId || [rawItem.id],
      explain: rawItem.explain,
      type: useMcq ? 'mcq' : 'typing',
      options: useMcq ? buildOpts(rawItem) : null,
      raw: rawItem
    }));
    window.state.answers = new Array(window.state.questions.length).fill(null);
    window.state.index = 0;

    closeLb();
    $('#quizTitle').textContent = `${lessonObj.title} · ${kind==='kotoba'?'Kotoba':'Materi'} (${onlyWrong?'Ulang Salah':'Latihan Ulang'})`;
    $('#quizMeta').textContent = `${dir==='idjp'?'ID → JP':'JP → ID'} · ${useMcq?'Pilihan Ganda':'Mengetik'}${window.state.listen?' · Dengar':''} · ${window.state.hintMode==='off'?'Tanpa Petunjuk':'Pakai Petunjuk'}`;
    if(typeof window.renderQuestion === 'function') window.renderQuestion();
    if(typeof window.show === 'function') window.show('quiz');
  }

  function askDeleteLog(item){
    pendingDeleteItem = item;
    $('#delLogTitle').textContent = 'Hapus papan riwayat?';
    $('#delLogDesc').textContent = `Catatan ${item.lesson ? ('Lesson '+item.lesson) : ''} (${item.correct}/${item.total} poin) akan dihapus permanen dan klasemen akan diperbarui.`;
    $('#delLogModal').classList.add('open');
  }

  async function confirmDeleteLog(){
    if(!pendingDeleteItem || isDeletingLog) return;
    isDeletingLog = true;
    const target = pendingDeleteItem;
    try{
      await fbFetch(target._path, { method:'DELETE' });
      if(scoresCache[target._uKey] && scoresCache[target._uKey][target._slotKey]){
        delete scoresCache[target._uKey][target._slotKey][target._itemKey];
        if(!Object.keys(scoresCache[target._uKey][target._slotKey]).length){
          delete scoresCache[target._uKey][target._slotKey];
        }
        if(!Object.keys(scoresCache[target._uKey]).length){
          delete scoresCache[target._uKey];
        }
      }
      pendingDeleteItem = null;
      $('#delLogModal').classList.remove('open');
      renderLiveBoard();
      renderLb();
      showToast('Catatan riwayat berhasil dihapus');
    }catch(e){
      showToast('Gagal menghapus catatan');
    }finally{
      isDeletingLog = false;
    }
  }

  function renderLb(){
    const meBox = $('#lbMe');
    if(meBox){
      if(currentUser){
        const p = playersCache[currentUser.key] || currentUser;
        meBox.innerHTML = `<div class="lb-chip"><span class="lb-chip-ico">${esc(p.icon||'🦊')}</span><span class="lb-chip-body"><span class="lb-chip-lbl">AKUN AKTIF</span><span class="lb-chip-name">${esc(p.name)}</span><span class="lb-chip-dot"></span></span></div>`;
      } else {
        meBox.innerHTML = `<div class="lb-chip guest"><span class="lb-chip-ico">🌸</span><span class="lb-chip-body"><span class="lb-chip-lbl">MODE TAMU</span><span class="lb-chip-name">Belum login</span><span class="lb-chip-dot"></span></span></div>`;
      }
    }

    const modesWrap = $('#lbModes');
    modesWrap.innerHTML = `
      <button type="button" class="${lbMode==='board'?'sel':''}" data-m="board">🏆 Papan Skor</button>
      <button type="button" class="${lbMode==='history'?'sel':''}" data-m="history">🕒 Riwayat Main</button>
    `;
    modesWrap.querySelectorAll('button').forEach(b=>{
      b.onclick = ()=>{ lbMode = b.dataset.m; renderLb(); };
    });

    const tabsWrap = $('#lbTabs');
    const isOverall = (lbMode === 'board' && lbLesson === 'all');
    const lessonTabs = [
      {id:'all', lbl:'👑 Klasemen'},
      {id:'1', lbl:'Lesson 1'},
      {id:'2', lbl:'Lesson 2'},
      {id:'3', lbl:'Lesson 3'}
    ];
    tabsWrap.innerHTML = lessonTabs.map(t=>`<button type="button" class="choice ${String(lbLesson)===t.id?'sel':''}" data-l="${t.id}">${t.lbl}</button>`).join('');
    tabsWrap.querySelectorAll('button').forEach(b=>{
      b.onclick = ()=>{ lbLesson = b.dataset.l; renderLb(); };
    });

    const kindsWrap = $('#lbKinds');
    kindsWrap.classList.toggle('hidden', isOverall);
    if(!isOverall){
      const kindTabs = [
        {id:'all', lbl:'Semua Jenis'},
        {id:'kotoba', lbl:'📚 Kotoba'},
        {id:'materi', lbl:'📝 Materi'}
      ];
      kindsWrap.innerHTML = kindTabs.map(k=>`<button type="button" class="choice ${lbKind===k.id?'sel':''}" data-k="${k.id}">${k.lbl}</button>`).join('');
      kindsWrap.querySelectorAll('button').forEach(b=>{
        b.onclick = ()=>{ lbKind = b.dataset.k; renderLb(); };
      });
    }

    const qTypesWrap = $('#lbQTypes');
    qTypesWrap.classList.toggle('hidden', isOverall);
    if(!isOverall){
      const qtTabs = [
        {id:'all', lbl:'Semua Tipe'},
        {id:'typing', lbl:'⌨️ Mengetik'},
        {id:'mcq', lbl:'🔘 PG'},
        {id:'listen', lbl:'🎧 Dengar'}
      ];
      qTypesWrap.innerHTML = qtTabs.map(q=>`<button type="button" class="choice ${lbQType===q.id?'sel':''}" data-q="${q.id}">${q.lbl}</button>`).join('');
      qTypesWrap.querySelectorAll('button').forEach(b=>{
        b.onclick = ()=>{ lbQType = b.dataset.q; renderLb(); };
      });
    }

    const allEntries = getAllEntries();
    const listEl = $('#lbList');
    const banterEl = $('#lbBanter');

    if(isOverall){
      const standings = getOverallStandings(allEntries);
      banterEl.innerHTML = '';
      if(!standings.length){
        listEl.innerHTML = '<div class="lbempty">Belum ada poin klasemen tercatat.</div>';
        return;
      }
      const medals = ['🥇','🥈','🥉'];
      listEl.innerHTML = standings.map((r, idx)=>{
        const isMe = currentUser && currentUser.key === r._uKey;
        return `<div class="hist-card board-card ${idx===0?'top1':''} ${isMe?'me':''}">
          <div class="hist-top">
            <div class="hist-user">
              <span class="lbrank-pill">${medals[idx] || ('#'+(idx+1))}</span>
              <div class="hist-av">${esc(r.userIcon)}</div>
              <div class="hist-who">${esc(r.userName)}${isMe?' <span class="pill">Kamu</span>':''}</div>
            </div>
            <div class="hist-score pts">${r.totalPts}<em> pts</em><small>Akurasi ${r.avgPct}%</small></div>
          </div>
          <div class="hist-box">
            <div class="hist-lesson">Akumulasi Poin Terbaik Semua Lesson</div>
            <div class="hist-detail">${r.slotsCleared} kategori dikuasai · ${r.sessionsCount} sesi · ${r.noHintCount}x tanpa petunjuk</div>
          </div>
          <div class="hist-foot">
            <div class="hist-meta-left">${r.lastTs ? ('Update: ' + esc(formatTime(r.lastTs))) : ''}</div>
          </div>
        </div>`;
      }).join('');
      return;
    }

    let filtered = allEntries.slice();
    if(lbLesson !== 'all') filtered = filtered.filter(e=>String(e.lesson) === String(lbLesson));
    if(lbKind !== 'all') filtered = filtered.filter(e=>e.kind === lbKind);
    if(lbQType !== 'all') filtered = filtered.filter(e=>qTypeLabel(e).key === lbQType);

    if(lbMode === 'history' && currentUser){
      filtered = filtered.filter(e=>e._uKey === currentUser.key);
    }

    const displayList = (lbMode === 'board')
      ? getBestPerUser(filtered)
      : filtered.sort((a,b)=>(b.ts||0)-(a.ts||0));

    banterEl.innerHTML = buildBanterHtml(displayList, lbMode);

    if(!displayList.length){
      listEl.innerHTML = '<div class="lbempty">Belum ada data nilai untuk filter ini.</div>';
      return;
    }

    const medals = ['🥇','🥈','🥉'];
    listEl.innerHTML = '';
    displayList.forEach((item, idx)=>{
      const isMe = currentUser && currentUser.key === item._uKey;
      const qt = qTypeLabel(item);
      const dirLbl = item.dir === 'jpid' ? 'JP → ID' : 'ID → JP';
      const att = Number(item.attempt || 1);
      const attBadge = att > 1
        ? `<span class="attempt-badge repeat">🔁 Percobaan ke-${att}</span>`
        : `<span class="attempt-badge once">✨ Percobaan ke-1</span>`;
      const wrongCnt = Math.max(0, Number(item.total||0) - Number(item.correct||0));

      const card = document.createElement('div');
      card.className = `hist-card ${lbMode==='board'?'board-card':''} ${lbMode==='board'&&idx===0?'top1':''} ${isMe?'me':''}`;
      card.innerHTML = `
        <div class="hist-top">
          <div class="hist-user">
            ${lbMode==='board' ? `<span class="lbrank-pill">${medals[idx] || ('#'+(idx+1))}</span>` : ''}
            <div class="hist-av">${esc(item.userIcon)}</div>
            <div class="hist-who">${esc(item.userName)}${isMe?' <span class="pill">Kamu</span>':''}</div>
          </div>
          <div class="hist-score pts">${item.correct}<em>/${item.total}</em><small>${item.pct}%</small></div>
        </div>
        <div class="hist-box">
          <div class="hist-lesson">Lesson ${item.lesson || '-'} · ${item.kind==='materi'?'Ujian Materi':'Ujian Kotoba'}</div>
          <div class="hist-detail">${dirLbl} · ${esc(qt.label)} · ${item.order==='random'?'Acak':'Urut'}</div>
        </div>
        <div class="hist-foot">
          <div class="hist-meta-left">${item.ts ? esc(formatTime(item.ts)) : ''}</div>
          <div class="hist-meta-right">${hintBadgeHtml(item)} ${attBadge}</div>
        </div>
      `;

      if(lbMode === 'history' && isMe){
        const actBar = document.createElement('div');
        actBar.className = 'hist-actions';

        const btnAll = document.createElement('button');
        btnAll.type = 'button';
        btnAll.className = 'hact-btn all';
        btnAll.innerHTML = `<span class="hico">🔁</span><span>Latihan Lagi</span>`;
        btnAll.onclick = ()=>startPracticeFromRecord(item, false);

        const btnWrong = document.createElement('button');
        btnWrong.type = 'button';
        btnWrong.className = 'hact-btn wrong' + (wrongCnt===0?' soft-disabled':'');
        btnWrong.innerHTML = `<span class="hico">🎯</span><span>Ulang Salah (${wrongCnt})</span>`;
        btnWrong.onclick = ()=>{
          if(wrongCnt === 0){
            showToast('Semua soal pada sesi ini sudah benar!');
            return;
          }
          startPracticeFromRecord(item, true);
        };

        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'hact-btn del';
        btnDel.innerHTML = `<span class="hico">🗑️</span><span>Hapus</span>`;
        btnDel.onclick = ()=>askDeleteLog(item);

        actBar.appendChild(btnAll);
        actBar.appendChild(btnWrong);
        actBar.appendChild(btnDel);
        card.appendChild(actBar);
      }

      listEl.appendChild(card);
    });
  }

  async function recordQuizResult(detail){
    if(!currentUser || !detail) return;
    const lessonNum = detail.lesson ? detail.lesson.n : 0;
    const kind = detail.kind || 'kotoba';
    const qTypeVal = detail.listen ? 'listen' : (detail.type || 'typing');
    const slotKey = `l${lessonNum}_${kind}`;
    const uKey = currentUser.key;

    let existingBucket = {};
    try{
      const data = await fbFetch(`/scores/${encodeURIComponent(uKey)}/${encodeURIComponent(slotKey)}.json`);
      if(data && typeof data === 'object') existingBucket = data;
    }catch(e){
      existingBucket = (scoresCache[uKey] && scoresCache[uKey][slotKey]) || {};
    }

    const prevCount = Object.keys(existingBucket).length;
    const attemptNum = (window.state && window.state.sessionAttempt) ? Number(window.state.sessionAttempt) : (prevCount + 1);
    const detailsArr = (window.state && Array.isArray(window.state.questions))
      ? window.state.questions.map((q, i)=>{
          const ans = window.state.answers ? window.state.answers[i] : null;
          const ok = typeof window.checkAnswer === 'function' ? window.checkAnswer(q, ans) : false;
          return { prompt: q.prompt, ok };
        })
      : [];

    const now = Date.now();
    const entry = {
      userKey: uKey,
      userName: currentUser.name,
      userIcon: currentUser.icon || '🦊',
      lesson: lessonNum,
      kind,
      dir: detail.dir || 'idjp',
      order: detail.order || 'ordered',
      type: detail.type || 'typing',
      qType: qTypeVal,
      listen: !!detail.listen,
      hintMode: detail.hintMode || 'on',
      correct: Number(detail.correct || 0),
      total: Number(detail.total || 0),
      pct: Number(detail.pct || 0),
      attempt: attemptNum,
      details: detailsArr,
      ts: now
    };

    const itemKey = `s_${now}_${Math.random().toString(36).slice(2,7)}`;
    try{
      await fbFetch(`/scores/${encodeURIComponent(uKey)}/${encodeURIComponent(slotKey)}/${encodeURIComponent(itemKey)}.json`, {
        method:'PUT',
        body:JSON.stringify(entry)
      });
      if(!scoresCache[uKey]) scoresCache[uKey] = {};
      if(!scoresCache[uKey][slotKey]) scoresCache[uKey][slotKey] = {};
      scoresCache[uKey][slotKey][itemKey] = entry;
      renderLiveBoard();
      showToast('Skor tersimpan ke 🏆 Papan Nilai!');
    }catch(e){
      showToast('Gagal menyimpan skor ke Papan Nilai');
    }
  }

  async function refreshAllData(){
    try{
      const [pData, sData] = await Promise.all([
        fbFetch('/players.json'),
        fbFetch('/scores.json')
      ]);
      playersCache = (pData && typeof pData === 'object') ? pData : {};
      scoresCache = (sData && typeof sData === 'object') ? sData : {};

      if(currentUser && playersCache[currentUser.key]){
        const p = playersCache[currentUser.key];
        currentUser.name = p.name || currentUser.name;
        currentUser.icon = p.icon || currentUser.icon;
        if(p.colorTheme){
          currentUser.colorTheme = sanitizeTheme(p.colorTheme);
        } else if(currentUser.colorTheme){
          p.colorTheme = sanitizeTheme(currentUser.colorTheme);
          fbFetch(`/players/${encodeURIComponent(currentUser.key)}/colorTheme.json`, {
            method:'PUT',
            body:JSON.stringify(p.colorTheme)
          }).catch(()=>{});
        }
        saveSession(currentUser);
      }

      applyThemeForUser(currentUser);
      renderHeaderUser();
      renderLiveBoard();
      if($('#lbModal').classList.contains('open')) renderLb();
      if($('#playerModal').classList.contains('open') && !$('#authStepPick').classList.contains('hidden')) renderUserCards();
    }catch(e){
      renderLiveBoard();
    }
  }

  function bindEvents(){
    $('#authClose') && ($('#authClose').onclick = closeAuthModal);
    $('#pLogout') && ($('#pLogout').onclick = logoutCurrentUser);
    $('#setLogoutBtn') && ($('#setLogoutBtn').onclick = logoutCurrentUser);
    $('#toggleRegBtn') && ($('#toggleRegBtn').onclick = ()=>{
      regOpen = !regOpen;
      $('#regBox').classList.toggle('hidden', !regOpen);
    });
    $('#regSubmit') && ($('#regSubmit').onclick = registerNewAccount);
    $('#pinBackBtn') && ($('#pinBackBtn').onclick = ()=>{
      pendingUser = null;
      $('#authStepPin').classList.add('hidden');
      $('#authStepPick').classList.remove('hidden');
    });
    $('#pinVerifyBtn') && ($('#pinVerifyBtn').onclick = verifyPinAndLogin);
    $('#pinVerifyInput') && ($('#pinVerifyInput').oninput = e=>{
      const v = e.target.value.replace(/\D/g,'').slice(0,6);
      e.target.value = v;
      updatePinDots(v.length);
    });
    $('#pinVerifyInput') && ($('#pinVerifyInput').onkeydown = e=>{
      if(e.key === 'Enter') verifyPinAndLogin();
    });

    $('#profileBtn') && ($('#profileBtn').onclick = openProfileModal);
    $('#profileClose') && ($('#profileClose').onclick = closeProfileModal);
    $('#profileGoLogin') && ($('#profileGoLogin').onclick = ()=>{
      closeProfileModal();
      openAuthModal({ openRegister:false });
    });
    $('#profSaveBtn') && ($('#profSaveBtn').onclick = saveProfileChanges);

    $('#openLbBtn') && ($('#openLbBtn').onclick = ()=>openLb('board'));
    $('#openLbHomeBtn') && ($('#openLbHomeBtn').onclick = ()=>openLb('board'));
    $('#lbClose') && ($('#lbClose').onclick = closeLb);
    $('#lbRefresh') && ($('#lbRefresh').onclick = async ()=>{
      await refreshAllData();
      showToast('Papan nilai diperbarui');
    });

    $('#cancelDelLog') && ($('#cancelDelLog').onclick = ()=>{
      pendingDeleteItem = null;
      $('#delLogModal').classList.remove('open');
    });
    $('#confirmDelLog') && ($('#confirmDelLog').onclick = confirmDeleteLog);

    document.addEventListener('hanadrill:finish', e=>{
      recordQuizResult(e.detail);
    });

    document.addEventListener('hanadrill:themechange', ()=>{
      if(currentUser){
        const activeCls = COLOR_THEMES.map(t=>'theme-'+t.id).find(c=>document.body.classList.contains(c));
        const curTheme = activeCls ? activeCls.replace('theme-','') : 'sakura';
        if(playersCache[currentUser.key]) playersCache[currentUser.key].colorTheme = curTheme;
        currentUser.colorTheme = curTheme;
        saveSession(currentUser);
      }
    });
  }

  async function init(){
    currentUser = loadSession();
    applyThemeForUser(currentUser);
    renderHeaderUser();
    bindEvents();
    await refreshAllData();
    setInterval(refreshAllData, 15000);
  }

  window.HanaBoard = {
    open: openLb,
    openAuth: openAuthModal,
    openProfile: openProfileModal,
    logout: logoutCurrentUser,
    refresh: refreshAllData,
    setTheme: syncThemeToFirebase
  };

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
