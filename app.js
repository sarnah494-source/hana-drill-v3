// Hana Drill — app.js (diambil dari skrip asli <script>)
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const LESSONS=[
  {n:1,id:"lesson1",title:"Lesson 1",emoji:"🌸",tint:"#ffd9ea",focus:"Perkenalan diri, asal/negara, dan kata tunjuk dasar (これ・それ・あれ).",active:true,getData:()=>window.LESSON1},
  {n:2,id:"lesson2",title:"Lesson 2",emoji:"🌷",tint:"#e4ddff",focus:"Angka, waktu/jam, harga/uang, dan kepemilikan benda.",active:true,getData:()=>window.LESSON2},
  {n:3,id:"lesson3",title:"Lesson 3",emoji:"🍵",tint:"#d7f5e8",focus:"Lokasi tempat, arah/posisi benda, dan aktivitas sehari-hari.",active:true,getData:()=>window.LESSON3},
  {n:4,id:"lesson4",title:"Lesson 4",emoji:"🎐",tint:"#ffe6cc",focus:"Kata kerja bentuk masu, waktu kegiatan, dan hari dalam sepekan.",active:false},
  {n:5,id:"lesson5",title:"Lesson 5",emoji:"🚆",tint:"#d9ecff",focus:"Transportasi, pergi/pulang/datang ke suatu tempat, dan keterangan waktu.",active:false},
  {n:6,id:"lesson6",title:"Lesson 6",emoji:"🍱",tint:"#ffe0e6",focus:"Kata kerja transitif, objek partikel を, dan ajakan melakukan sesuatu.",active:false},
  {n:7,id:"lesson7",title:"Lesson 7",emoji:"🎁",tint:"#f3dcff",focus:"Alat/cara melakukan sesuatu, memberi & menerima, dan bahasa sopan.",active:false},
  {n:8,id:"lesson8",title:"Lesson 8",emoji:"🏔️",tint:"#d8f0ff",focus:"Kata sifat na & i, kesan suatu benda/tempat, dan kalimat negatif.",active:false},
  {n:9,id:"lesson9",title:"Lesson 9",emoji:"🎧",tint:"#e8e0ff",focus:"Suka/tidak suka, mengerti/bisa, dan alasan sederhana.",active:false},
  {n:10,id:"lesson10",title:"Lesson 10",emoji:"🏮",tint:"#ffebd6",focus:"Keberadaan orang & benda (あります・います) dan posisi relatif.",active:false},
  {n:11,id:"lesson11",title:"Lesson 11",emoji:"✉️",tint:"#dcf7ee",focus:"Kata bantu bilangan (buah, orang, lembar, kali) dan durasi waktu.",active:false},
  {n:12,id:"lesson12",title:"Lesson 12",emoji:"🎆",tint:"#ffe2f0",focus:"Bentuk lampau kata benda/kata sifat dan perbandingan sederhana.",active:false}
];
const state={lesson:null,kind:null,count:10,dir:"idjp",order:"ordered",type:"typing",hintMode:"on",listen:false,questions:[],index:0,answers:[],returnTo:null,sessionAttempt:1,reviewSource:null};
const jp=s=>String(s||"").replace(/\s+/g,"");
const idn=s=>String(s||"").toLowerCase().replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
const isJpTarget=()=>state.dir==="idjp";
function norm(s,toJp){
  if(!s)return[];
  s=String(s).trim();
  if(toJp){
    const base=jp(s).replace(/[。、！!？?・]/g,"");
    const out=new Set([base]);
    if(base.endsWith("です"))out.add(base.slice(0,-2));
    else out.add(base+"です");
    if(base.endsWith("ます"))out.add(base.slice(0,-2));
    return[...out];
  }
  const clean=idn(s).replace(/\b(ini|itu|di sana|di situ|di sini|adalah|yaitu|sebuah|orang|buah)\b/g," ").replace(/\s+/g," ").trim();
  return[...new Set([idn(s),clean].filter(Boolean))];
}
function checkAnswer(q,ans){
  if(ans==null||ans==="")return false;
  if(q.type==="mcq")return String(ans)===String(q.answer);
  const toJp=isJpTarget();
  const userSet=new Set(norm(ans,toJp));
  const accepted=toJp?(q.acceptJp||[q.jp]):(q.acceptId||[q.id]);
  return accepted.some(a=>norm(a,toJp).some(n=>userSet.has(n)));
}
function shuffle(arr){
  const a=arr.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
function show(id){
  if(window.speechSynthesis)speechSynthesis.cancel();
  $$(".screen").forEach(el=>el.classList.remove("active"));
  $("#"+id).classList.add("active");
  window.scrollTo({top:0,behavior:"smooth"});
  document.dispatchEvent(new CustomEvent("hanadrill:screen",{detail:{screen:id}}));
}
function setNight(on){
  document.documentElement.classList.toggle("night",on);
  document.body.classList.toggle("night",on);
  $("#theme").textContent=on?"☀️":"🌙";
  localStorage.setItem("hana_night",on?"1":"0");
  const tm=document.querySelector('meta[name="theme-color"]');
  if(tm)tm.setAttribute("content",on?"#17152a":"#fff7fb");
}
setNight(localStorage.getItem("hana_night")==="1");
$("#theme").onclick=()=>setNight(!document.body.classList.contains("night"));

const THEME_PREFIX="hana_user_theme_";
const ACTIVE_THEME_KEY="hana_active_theme";
const VALID_THEMES=["sakura","monochrome","terracotta","cobalt","sage"];
function sanitizeThemeId(t){
  return VALID_THEMES.includes(t)?t:"sakura";
}
function getStoredUserTheme(userKey){
  if(userKey){
    const k=THEME_PREFIX+String(userKey).toLowerCase();
    const v=localStorage.getItem(k);
    if(v)return sanitizeThemeId(v);
  }
  const fallback=localStorage.getItem(ACTIVE_THEME_KEY);
  return sanitizeThemeId(fallback);
}
function applyThemeClass(themeId,userKey){
  const clean=sanitizeThemeId(themeId);
  VALID_THEMES.forEach(t=>{
    if(t!=="sakura"){
      document.body.classList.remove("theme-"+t);
      document.documentElement.classList.remove("theme-"+t);
    }
  });
  if(clean!=="sakura"){
    document.body.classList.add("theme-"+clean);
    document.documentElement.classList.add("theme-"+clean);
  }
  localStorage.setItem(ACTIVE_THEME_KEY,clean);
  if(userKey){
    localStorage.setItem(THEME_PREFIX+String(userKey).toLowerCase(),clean);
  }
  document.dispatchEvent(new CustomEvent("hanadrill:themechange",{detail:{theme:clean,userKey:userKey||null}}));
  return clean;
}
window.HanaTheme={
  list:VALID_THEMES.slice(),
  sanitize:sanitizeThemeId,
  getForUser:getStoredUserTheme,
  apply:applyThemeClass
};
applyThemeClass(getStoredUserTheme(null),null);

function renderHome(){
  const grid=$("#lessonGrid");grid.innerHTML="";
  LESSONS.forEach(L=>{
    const d=L.active?L.getData():null;
    const kN=d?d.kotoba.length:0,mN=d?d.materi.length:0;
    const card=document.createElement("button");
    card.className="lesson";
    card.style.setProperty("--tint",L.tint);
    card.innerHTML=`<div class="ltop"><span class="lico">${L.emoji}</span><span class="lnum">LESSON ${L.n}</span></div><h3>${L.title}</h3><p>${L.focus}</p><div class="meta">${L.active?`<span class="pill">${kN} Kotoba</span><span class="pill">${mN} Materi</span>`:`<span class="pill">Segera hadir</span>`}</div><span class="open">${L.active?"Buka Lesson →":"Belum tersedia"}</span>`;
    card.onclick=()=>openLesson(L);
    grid.appendChild(card);
  });
}
function openLesson(L){
  state.lesson=L;
  $("#lessonTitle").textContent="LESSON "+L.n;
  $("#lessonFocus").textContent=L.focus;
  $("#lessonEmoji").textContent=L.emoji;
  $("#bannerTitle").textContent=L.title+(L.active?"":" (Segera Hadir)");
  $("#bannerDesc").textContent=L.focus;
  const d=L.active?L.getData():null;
  $("#kotobaCount").textContent=d?`${d.kotoba.length} kosakata tersedia →`:"Bank soal belum ditambahkan";
  $("#materiCount").textContent=d?`${d.materi.length} soal materi tersedia →`:"Bank soal belum ditambahkan";
  $("#kotobaBtn").disabled=!L.active;
  $("#materiBtn").disabled=!L.active;
  $("#kotobaBtn").style.opacity=L.active?"":"0.55";
  $("#materiBtn").style.opacity=L.active?"":"0.55";
  $("#setup").classList.add("hidden");
  show("lesson");
}
function renderCounts(max){
  const box=$("#counts");box.innerHTML="";
  const base=[5,10,15,20,30].filter(n=>n<max);
  const opts=[...base,max];
  if(!opts.includes(state.count))state.count=opts.includes(10)?10:opts[0];
  opts.forEach(n=>{
    const b=document.createElement("button");
    b.type="button";
    b.className="choice"+(n===state.count?" sel":"");
    b.textContent=n===max?`Semua (${max})`:`${n} soal`;
    b.onclick=()=>{
      state.count=n;
      $$("#counts .choice").forEach(x=>x.classList.toggle("sel",x===b));
      $("#countHelp").textContent=n===max?`Seluruh ${max} soal pada kategori ini akan diujikan.`:`${n} soal akan dipilih dari total ${max} soal pada kategori ini.`;
    };
    box.appendChild(b);
  });
  $("#countHelp").textContent=state.count===max?`Seluruh ${max} soal pada kategori ini akan diujikan.`:`${state.count} soal akan dipilih dari total ${max} soal pada kategori ini.`;
}
function chooseKind(kind){
  state.kind=kind;
  const d=state.lesson.getData();
  const pool=kind==="kotoba"?d.kotoba:d.materi;
  $("#setup").classList.remove("hidden");
  $("#setupTitle").textContent=kind==="kotoba"?"⚙️ Atur Ujian Kotoba":"⚙️ Atur Ujian Materi";
  renderCounts(pool.length);
  const mcqBtn=$('#types .choice[data-type="mcq"]');
  if(kind==="kotoba"){
    state.type="typing";
    mcqBtn.classList.add("hidden");
    $('#types .choice[data-type="typing"]').classList.add("sel");
    mcqBtn.classList.remove("sel");
    $("#typeHelp").textContent="Ujian Kotoba menggunakan mode mengetik agar ketepatan kosakata terlatih.";
  }else{
    mcqBtn.classList.remove("hidden");
    $("#typeHelp").textContent="Pilih Mengetik untuk latihan menulis jawaban atau Pilihan ganda untuk opsi cepat.";
  }
  $("#setup").scrollIntoView({behavior:"smooth",block:"nearest"});
}
$("#kotobaBtn").onclick=()=>chooseKind("kotoba");
$("#materiBtn").onclick=()=>chooseKind("materi");
function bindGroup(sel,cb){
  $$(sel).forEach(b=>b.onclick=()=>{
    $$(sel).forEach(x=>x.classList.remove("sel"));
    b.classList.add("sel");
    cb(b);
  });
}
bindGroup("#dirs .choice",b=>{
  state.dir=b.dataset.dir;
  $("#dirHelp").textContent=state.dir==="idjp"?"Soal menampilkan bahasa Indonesia, ketik atau pilih jawaban bahasa Jepang.":"Soal menampilkan bahasa Jepang, ketik atau pilih arti bahasa Indonesia.";
});
bindGroup("#orders .choice",b=>{
  state.order=b.dataset.order;
  $("#orderHelp").textContent=state.order==="ordered"?"Urut mengikuti susunan materi dan kosakata sumber. Cocok untuk mengecek cakupan secara sistematis.":"Acak mengacak urutan soal agar latihan lebih menantang.";
});
bindGroup("#types .choice",b=>{
  if(b.dataset.listen){
    state.listen=!state.listen;
    b.classList.toggle("sel",state.listen);
    $("#listenHelp").classList.toggle("hidden",!state.listen);
    return;
  }
  state.type=b.dataset.type;
  $$('#types .choice[data-type]').forEach(x=>x.classList.toggle("sel",x===b));
});
bindGroup("#hintModes .choice",b=>{
  state.hintMode=b.dataset.hint;
  $("#hintModeHelp").textContent=state.hintMode==="on"?"Petunjuk menampilkan panduan cara menjawab di tiap soal. Pilih Tanpa Petunjuk kalau kamu sudah percaya diri!":"Mode Tanpa Petunjuk menyembunyikan petunjuk soal selama ujian berlangsung.";
});

function buildMcqOptions(item,allPool,toJp){
  const correct=toJp?item.jp:item.id;
  const distractors=shuffle(allPool.filter(x=>(toJp?x.jp:x.id)!==correct)).slice(0,3).map(x=>toJp?x.jp:x.id);
  return shuffle([correct,...distractors]);
}
function startQuiz(){
  const d=state.lesson.getData();
  const rawPool=state.kind==="kotoba"?d.kotoba:d.materi;
  const ordered=state.order==="random"?shuffle(rawPool):rawPool.slice();
  const picked=ordered.slice(0,Math.min(state.count,ordered.length));
  const toJp=isJpTarget();
  state.returnTo=null;
  state.sessionAttempt=1;
  state.reviewSource=null;
  state.questions=picked.map((item,i)=>{
    const isMcq=state.kind==="materi"&&state.type==="mcq";
    return{
      num:i+1,
      cat:item.cat||(state.kind==="kotoba"?"Kotoba":"Materi"),
      prompt:toJp?item.id:item.jp,
      hint:toJp?item.hintJp:item.hintId,
      answer:toJp?item.jp:item.id,
      acceptJp:item.acceptJp||[item.jp],
      acceptId:item.acceptId||[item.id],
      explain:item.explain,
      type:isMcq?"mcq":"typing",
      options:isMcq?buildMcqOptions(item,rawPool,toJp):null,
      raw:item
    };
  });
  state.answers=new Array(state.questions.length).fill(null);
  state.index=0;
  $("#quizTitle").textContent=`${state.lesson.title} · ${state.kind==="kotoba"?"Kotoba":"Materi"}`;
  $("#quizMeta").textContent=`${state.dir==="idjp"?"ID → JP":"JP → ID"} · ${state.order==="random"?"Acak":"Urut"} · ${state.type==="mcq"?"Pilihan Ganda":"Mengetik"}${state.listen?" · Dengar":""} · ${state.hintMode==="off"?"Tanpa Petunjuk":"Pakai Petunjuk"}`;
  renderQuestion();
  show("quiz");
}
$("#begin").onclick=startQuiz;

function renderQuestion(){
  const q=state.questions[state.index];
  const tot=state.questions.length;
  $("#progressText").textContent=`SOAL ${state.index+1} / ${tot}`;
  const ansCount=state.answers.filter(a=>a!=null&&a!=="").length;
  $("#answeredText").textContent=`Terjawab: ${ansCount}`;
  $("#progressFill").style.width=`${((state.index+1)/tot)*100}%`;
  $("#qTag").textContent=`${q.cat} · ${q.type==="mcq"?"PILIHAN GANDA":"MENGETIK"}`;
  $("#prompt").textContent=q.prompt;
  $("#hint").textContent=state.hintMode==="off"?"":(q.hint||"");
  $("#hint").classList.toggle("hidden",state.hintMode==="off"||!q.hint);
  $("#prev").disabled=state.index===0;
  $("#next").textContent=state.index===tot-1?"Selesai & Nilai ✓":"Next →";
  const curAns=state.answers[state.index];
  if(q.type==="mcq"){
    $("#typing").classList.add("hidden");
    const opts=$("#options");opts.classList.remove("hidden");opts.innerHTML="";
    q.options.forEach(opt=>{
      const b=document.createElement("button");
      b.type="button";
      b.className="opt"+(curAns===opt?" chosen":"");
      b.textContent=opt;
      b.onclick=()=>{
        state.answers[state.index]=opt;
        $$("#options .opt").forEach(x=>x.classList.toggle("chosen",x===b));
        $("#answeredText").textContent=`Terjawab: ${state.answers.filter(a=>a!=null&&a!=="").length}`;
      };
      opts.appendChild(b);
    });
  }else{
    $("#options").classList.add("hidden");
    const t=$("#typing");t.classList.remove("hidden");
    const inp=$("#answer");
    inp.value=curAns||"";
    inp.oninput=()=>{
      state.answers[state.index]=inp.value;
      $("#answeredText").textContent=`Terjawab: ${state.answers.filter(a=>a!=null&&a!=="").length}`;
    };
    setTimeout(()=>inp.focus(),50);
  }
  document.dispatchEvent(new CustomEvent("hanadrill:question",{detail:{index:state.index,question:q}}));
}
function saveCurrentInput(){
  const q=state.questions[state.index];
  if(q&&q.type==="typing")state.answers[state.index]=$("#answer").value;
}
$("#prev").onclick=()=>{
  saveCurrentInput();
  if(state.index>0){state.index--;renderQuestion();}
};
function finishQuiz(){
  saveCurrentInput();
  const emptyIndexes=[];
  state.answers.forEach((a,idx)=>{
    if(a==null||String(a).trim()==="")emptyIndexes.push(idx+1);
  });
  if(emptyIndexes.length>0&&!state._forceFinish){
    document.dispatchEvent(new CustomEvent("hanadrill:unanswered",{detail:{emptyIndexes,total:state.questions.length}}));
    return;
  }
  state._forceFinish=false;
  const tot=state.questions.length;
  let okCount=0;
  const rev=$("#reviews");rev.innerHTML="";
  state.questions.forEach((q,i)=>{
    const userAns=state.answers[i];
    const ok=checkAnswer(q,userAns);
    if(ok)okCount++;
    const card=document.createElement("div");
    card.className="review "+(ok?"ok":"no");
    card.innerHTML=`<div class="rtop"><span>SOAL ${i+1} · ${q.cat}</span><span class="${ok?"good":"bad"}">${ok?"✓ BENAR":"✕ SALAH"}</span></div><h4>${q.prompt}</h4><p>Jawabanmu: <span class="user-answer">${userAns?userAns:"(kosong)"}</span></p><p>Kunci jawaban: <span class="good">${q.answer}</span></p><div class="explain"><b>Pembahasan:</b><br>${q.explain||"-"}</div>`;
    rev.appendChild(card);
  });
  const pct=tot?Math.round((okCount/tot)*100):0;
  $("#score").textContent=pct+"%";
  $("#correct").textContent=okCount;
  $("#wrong").textContent=tot-okCount;
  $("#total").textContent=tot;
  $("#resultSub").textContent=`${state.lesson.title} · ${state.kind==="kotoba"?"Ujian Kotoba":"Ujian Materi"} · ${state.dir==="idjp"?"ID → JP":"JP → ID"}`;
  $("#resultTitle").textContent=pct>=85?"素晴らしい！Luar Biasa!":pct>=65?"いい調子！Bagus Sekali!":"がんばろう！Terus Latihan!";
  $("#resultMessage").textContent=`Kamu menjawab benar ${okCount} dari ${tot} soal (${pct}%).`;
  show("result");
  document.dispatchEvent(new CustomEvent("hanadrill:finish",{
    detail:{
      lesson:state.lesson,
      kind:state.kind,
      dir:state.dir,
      order:state.order,
      type:state.type,
      listen:state.listen,
      hintMode:state.hintMode,
      correct:okCount,
      total:tot,
      pct
    }
  }));
}
$("#next").onclick=()=>{
  if(state.index<state.questions.length-1){
    saveCurrentInput();
    state.index++;
    renderQuestion();
  }else{
    finishQuiz();
  }
};
let pendingNav=null;
function askLeave(action){
  if($("#quiz").classList.contains("active")){
    pendingNav=action;
    $("#exitModal").classList.add("open");
  }else{
    action();
  }
}
$("#stayExam").onclick=()=>$("#exitModal").classList.remove("open");
$("#leaveExam").onclick=()=>{
  $("#exitModal").classList.remove("open");
  if(pendingNav){const fn=pendingNav;pendingNav=null;fn();}
};
$("#quit").onclick=()=>askLeave(()=>{
  if(state.returnTo==="leaderboard"){
    state.returnTo=null;
    show("home");
    if(window.HanaBoard&&typeof window.HanaBoard.open==="function"){
      window.HanaBoard.open("history");
    }
    return;
  }
  state.returnTo=null;
  show(state.lesson?"lesson":"home");
});
$("#homebtn").onclick=()=>askLeave(()=>show("home"));
$("#resultHome").onclick=()=>show("home");
$("#browse").onclick=()=>{renderHome();show("home");const g=$("#lessonGrid");if(g)g.scrollIntoView({behavior:"smooth",block:"start"});};
renderHome();

document.addEventListener("hanadrill:themechange",()=>{
  const tm=document.querySelector('meta[name="theme-color"]');
  if(tm){
    const isNight=document.body.classList.contains("night");
    tm.setAttribute("content",isNight?"#17152a":"#fff7fb");
  }
});
