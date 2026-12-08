"use strict";
/* ============ УТИЛИТЫ ============ */
const $ = id => document.getElementById(id);
const rnd = (a,b) => a + Math.random()*(b-a);
const ri  = (a,b) => Math.floor(rnd(a,b+1));
const pick = a => a[ri(0,a.length-1)];
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));

/* ============ ДАННЫЕ ============ */
const LEAGUES = {
  "АПЛ":        ["Ман Сити","Арсенал","Ливерпуль","Челси","Тоттенхэм","Ньюкасл","Астон Вилла","МЮ","Брайтон","Вест Хэм"],
  "Ла Лига":    ["Реал Мадрид","Барселона","Атлетико","Атлетик Б","Реал Сосьедад","Вильярреал","Севилья","Бетис","Валенсия","Хетафе"],
  "Серия А":    ["Интер","Милан","Ювентус","Наполи","Аталанта","Рома","Лацио","Фиорентина","Болонья","Торино"],
  "Бундеслига": ["Бавария","Байер","Боруссия Д","Лейпциг","Штутгарт","Айнтрахт","Фрайбург","Вольфсбург","Гладбах","Вердер"],
  "Лига 1":     ["ПСЖ","Монако","Марсель","Лилль","Лион","Ланс","Ницца","Ренн","Страсбур","Нант"]
};
const KIT = [["#61b7e3","#0b1e4d"],["#ef0107","#ffffff"],["#d81f26","#ffffff"],["#034694","#ffffff"],["#132257","#ffffff"],
             ["#241f20","#ffffff"],["#670e36","#95bfe5"],["#da291c","#ffe500"],["#0057b8","#ffffff"],["#7a263a","#1b4595"]];
const F1 = ["Александр","Иван","Марк","Лука","Хуан","Марко","Лео","Крис","Дани","Ян","Карлос","Матео","Тома","Педро","Луис","Эрик","Сонни","Тимо","Юрай","Нико"];
const F2 = ["Смирнов","Ковач","Мартинес","Росси","Мюллер","Дюпон","Санчес","Бергер","Новак","Лёв","Морено","Ковалёв","Легер","Фонтан","Пизарро","Штайнер","Петрович","Дюран","Мора","Граф"];
/* слоты схемы 4-3-3: x вдоль поля (свои ворота слева), y поперёк */
const FORM = [[-50,0],[-38,-20],[-41,-7],[-41,7],[-38,20],[-24,-14],[-28,0],[-24,14],[-9,-18],[-11,0],[-9,18]];
const ROLE = ["ВРТ","ЗАЩ","ЗАЩ","ЗАЩ","ЗАЩ","ПЗ","ПЗ","ПЗ","НАП","НАП","НАП"];

/* ============ ЗВУК ============ */
const audio = {
  ctx: null,
  beep(f,d,type){
    if(!settings.snd) return;
    try{
      this.ctx = this.ctx || new (window.AudioContext||window.webkitAudioContext)();
      const o=this.ctx.createOscillator(), g=this.ctx.createGain();
      o.frequency.value=f; o.type=type||"square"; g.gain.value=.07;
      o.connect(g); g.connect(this.ctx.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(.001, this.ctx.currentTime+d);
      o.stop(this.ctx.currentTime+d);
    }catch(e){}
  },
  goal(){ this.beep(880,.5,"sawtooth"); this.beep(1180,.45,"sawtooth"); },
  whistle(){ this.beep(2300,.3,"sine"); },
  pass(){ this.beep(320,.07); },
  kick(){ this.beep(180,.12,"triangle"); }
};

/* ============ НАСТРОЙКИ ============ */
const settings = {
  q:1, hl:3, diff:1, snd:true,
  load(){
    try{ const s=localStorage.getItem("fl27cfg"); if(s) Object.assign(this, JSON.parse(s)); }catch(e){}
    $("set-q").value=this.q; $("set-hl").value=this.hl; $("set-diff").selectedIndex=this.diff; $("set-snd").checked=this.snd;
    $("set-hl-v").textContent=this.hl+" мин"; audio.sndOn=true;
  },
  save(){
    this.q=+$("set-q").value; this.hl=+$("set-hl").value;
    this.diff=$("set-diff").selectedIndex; this.snd=$("set-snd").checked;
    localStorage.setItem("fl27cfg", JSON.stringify({q:this.q,hl:this.hl,diff:this.diff,snd:this.snd}));
    this.apply();
    ui.toast("Настройки сохранены");
  },
  apply(){ if(match.gl) match.gl.setPixelRatio(Math.min(devicePixelRatio||1, this.q)); }
};

/* ============ UI ============ */
const ui = {
  tabName: "table",
  show(id){
    document.querySelectorAll(".screen").forEach(e=>e.classList.remove("active"));
    $(id).classList.add("active");
    if(id==="scr-hub") this.renderHub();
  },
  tab(t){ this.tabName=t;
    document.querySelectorAll(".tabs button").forEach(b=>b.classList.toggle("on", b.dataset.t===t));
    this.renderHub();
  },
  renderHub(){ career.renderHub(); },
  toast(t){ const m=$("msg"); m.textContent=t; m.classList.add("show"); setTimeout(()=>m.classList.remove("show"),1400); },
  resumeCareer(){ career.load(); if(career.s) ui.show("scr-hub"); }
};

/* ============ КАРЬЕРА ============ */
const career = {
  s: null, pendLeague: null, pendClub: null,

  has(){ return !!localStorage.getItem("fl27save"); },
  load(){ try{ this.s = JSON.parse(localStorage.getItem("fl27save")); }catch(e){ this.s=null; } },
  save(){ localStorage.setItem("fl27save", JSON.stringify(this.s)); },
  wipe(){ localStorage.removeItem("fl27save"); this.s=null; $("btn-cont").style.display="none"; ui.show("scr-menu"); },

  genPlayer(str, role){
    const r = clamp(Math.round(str + rnd(-7,4) + (role==="НАП"?2:0)), 55, 95);
    return { name: pick(F1)+" "+pick(F2), role, rating:r, goals:0, apps:0,
             price: Math.max(1, Math.round((r-58)*(r-58)*0.12)) };
  },
  buildSquad(str){
    const sq=[]; const add=(n,role)=>{ for(let i=0;i<n;i++) sq.push(this.genPlayer(str,role)); };
    add(2,"ВРТ"); add(6,"ЗАЩ"); add(6,"ПЗ"); add(4,"НАП");
    return sq;
  },
  genMarket(){
    const m=[];
    for(let i=0;i<12;i++){ const p=this.genPlayer(ri(78,93), pick(["ЗАЩ","ПЗ","НАП","ВРТ"])); p.price=Math.round(p.price*1.4); m.push(p); }
    return m;
  },
  makeFixtures(n){
    const a=[...Array(n).keys()], rs=[];
    for(let r=0;r<n-1;r++){
      const rd=[];
      for(let i=0;i<n/2;i++) rd.push([a[i], a[n-1-i]]);
      rs.push(rd); a.splice(1,0,a.pop());
    }
    return rs.concat(rs.map(rd=>rd.map(p=>[p[1],p[0]]))); // 2 круга
  },

  startSel(){
    const box=$("league-list"); box.innerHTML="";
    for(const l in LEAGUES){
      const b=document.createElement("button");
      b.textContent=l;
      b.onclick=()=>this.pickLeague(l);
      box.appendChild(b);
    }
    ui.show("scr-league");
  },
  pickLeague(l){
    this.pendLeague=l; this.pendClub=null; $("btn-go").disabled=true; $("club-info").innerHTML="";
    const box=$("club-grid"); box.innerHTML="";
    LEAGUES[l].forEach((c,i)=>{
      const b=document.createElement("button");
      b.textContent=c;
      b.onclick=()=>this.pickClub(i);
      box.appendChild(b);
    });
    ui.show("scr-club");
  },
  pickClub(i){
    this.pendClub=i;
    document.querySelectorAll("#club-grid button").forEach((b,j)=>b.classList.toggle("on", j===i));
    const str=95-i*3;
    const budget=(i<3?120 : i<6?60 : 30);
    $("club-info").innerHTML="Сила состава: <b>"+str+"</b><br>Бюджет: <b>"+budget+" млн €</b>";
    $("btn-go").disabled=false;
  },
  begin(){
    if(this.pendLeague===null || this.pendClub===null) return;
    const clubs=LEAGUES[this.pendLeague];
    const idx=this.pendClub, str=95-idx*3;
    const budget=(idx<3?120 : idx<6?60 : 30);
    this.s={
      league:this.pendLeague, clubIdx:idx, clubs, str:clubs.map((c,i)=>95-i*3),
      table: clubs.map(()=>({gp:0,w:0,d:0,l:0,gf:0,ga:0,pts:0})),
      fixtures: this.makeFixtures(10),
      week:0, squad:this.buildSquad(str), market:this.genMarket(), budget
    };
    this.save(); this.renderHub(); ui.show("scr-hub");
  },
  currentOpponent(){
    const s=this.s;
    for(const pair of s.fixtures[s.week])
      if(pair[0]===s.clubIdx || pair[1]===s.clubIdx)
        return { idx: pair[0]===s.clubIdx? pair[1]:pair[0],
                 home: pair[0]===s.clubIdx };
    return null;
  },

  /* --- рендер хаба --- */
  renderHub(){
    if(!this.s) return;
    const s=this.s;
    $("hub-club").textContent=s.clubs[s.clubIdx]+" · "+s.league;
    $("hub-info").textContent="Тур "+(s.week+1)+" из "+s.fixtures.length;
    $("hub-budget").textContent=s.budget+" млн €";
    const b=$("hub-body");
    if(ui.tabName==="table") b.innerHTML=this.htmlTable();
    else if(ui.tabName==="squad") b.innerHTML=this.htmlSquad();
    else if(ui.tabName==="market") b.innerHTML=this.htmlMarket();
    else if(ui.tabName==="stats") b.innerHTML=this.htmlStats();
    else b.innerHTML=this.htmlCal();
    if(ui.tabName==="market"){
      b.querySelectorAll("button[data-buy]").forEach(btn=>{
        btn.onclick=()=>this.buy(+btn.dataset.buy);
      });
    }
  },
  htmlTable(){
    const s=this.s;
    const rows=s.clubs.map((c,i)=>({c,i,...s.table[i]}))
      .sort((a,b)=> b.pts-a.pts || (b.gf-b.ga)-(a.gf-a.ga) || b.gf-a.gf);
    let h='<table class="tbl"><tr><th>#</th><th>Клуб</th><th>И</th><th>В</th><th>П</th><th>М</th><th>О</th></tr>';
    rows.forEach((r,i)=>{
      h+='<tr'+(r.i===s.clubIdx?' class="me"':'')+'><td>'+(i+1)+'</td><td>'+r.c+'</td><td>'+r.gp+
         '</td><td>'+r.w+'</td><td>'+r.l+'</td><td>'+r.gf+':'+r.ga+'</td><td>'+r.pts+'</td></tr>';
    });
    return h+'</table>';
  },
  htmlSquad(){
    const s=this.s;
    let h='<div class="panel">';
    s.squad.forEach((p,i)=>{
      const first11 = i<11;
      h+='<div class="plcard"><span class="pos-badge pos-'+p.role+'">'+p.role+'</span>'+
         '<span>'+(first11?"★ ":"")+p.name+'</span><span><b>'+p.rating+'</b><br><small>голы: '+p.goals+'</small></span></div>';
    });
    return h+'</div>';
  },
  htmlMarket(){
    const s=this.s;
    if(!s.market.length) return '<div class="panel">Рынок пуст — приходи в новом сезоне.</div>';
    let h='<div>';
    s.market.forEach((p,i)=>{
      h+='<div class="mkcard"><span><span class="pos-badge pos-'+p.role+'">'+p.role+'</span> '+p.name+
         '<br><small>рейтинг '+p.rating+'</small></span><span><b>'+p.price+' млн €</b><br>'+
         '<button data-buy="'+i+'"'+(s.budget<p.price||s.squad.length>=22?" disabled":"")+'>Купить</button></span></div>';
    });
    return h+'</div>';
  },
  buy(i){
    const s=this.s, p=s.market[i];
    if(!p || s.budget<p.price || s.squad.length>=22) return;
    s.budget-=p.price; s.squad.push(p); s.market.splice(i,1);
    this.save(); this.renderHub(); ui.toast("Куплен: "+p.name);
  },
  htmlStats(){
    const s=this.s;
    const scorers=s.squad.filter(p=>p.goals>0).sort((a,b)=>b.goals-a.goals);
    let h='<div class="panel"><b>Бомбардиры клуба</b><br>';
    h+= scorers.length? scorers.map(p=>p.name+" — "+p.goals).join("<br>") : "Пока никто не забивал";
    h+='</div><div class="panel"><small>Матчей сыграно: '+s.table[s.clubIdx].gp+'</small></div>';
    return h;
  },
  htmlCal(){
    const s=this.s;
    let h='<div class="panel">';
    s.fixtures.forEach((rd,r)=>{
      h+='<b>Тур '+(r+1)+(r===s.week?" ●":"")+'</b><br>';
      rd.forEach(p=>{
        const t=s.table[p[0]], u=s.table[p[1]];
        const played = t.gp> (r>=s.week? r : r-1); // грубо: считаем сыгранным, если тур < текущего
        const done = r<s.week;
        const score = done? (s.__results&&s.__results[r]? s.__results[r][p[0]+""+"_"+p[1]]||null:null) : null;
        const scTxt = done && s.__res && s.__res[r] ? s.__res[r][p[0]+"_"+p[1]] : "— : —";
        h+= (p[0]===s.clubIdx||p[1]===s.clubIdx?"<b>":"") + s.clubs[p[0]]+" "+scTxt+" "+s.clubs[p[1]] +
            (p[0]===s.clubIdx||p[1]===s.clubIdx?"</b>":"") + "<br>";
      });
      h+="<br>";
    });
    return h+'</div>';
  },

  /* --- симуляция остальных матчей тура --- */
  simScore(sa,sb){
    const ea=clamp(1.4*Math.pow(sa/sb,2),.15,4.5), eb=clamp(1.4*Math.pow(sb/sa,2),.15,4.5);
    const draw=(x)=>{let g=0;for(let i=0;i<5;i++) if(Math.random()<x/5) g++; return g;};
    return [draw(ea), draw(eb)];
  },
  simOthers(userRes){
    const s=this.s, rd=s.fixtures[s.week];
    s.__res=s.__res||{}; s.__res[s.week]=s.__res[s.week]||{};
    for(const p of rd){
      let hg,ag;
      if(p[0]===s.clubIdx || p[1]===s.clubIdx){
        if(userRes.home){hg=userRes.g[0];ag=userRes.g[1];} else {hg=userRes.g[1];ag=userRes.g[0];}
      } else { const r=this.simScore(s.str[p[0]],s.str[p[1]]); hg=r[0]; ag=r[1]; }
      s.__res[s.week][p[0]+"_"+p[1]]=hg+" : "+ag;
      const A=s.table[p[0]], B=s.table[p[1]];
      A.gp++;B.gp++; A.gf+=hg;A.ga+=ag; B.gf+=ag;B.ga+=hg;
      if(hg>ag){A.w++;B.l++;A.pts+=3;} else if(hg<ag){B.w++;A.l++;B.pts+=3;} else {A.d++;B.d++;A.pts++;B.pts++;}
    }
  },
  afterMatch(){
    if(match.mode==="train"){ ui.show("scr-menu"); return; }
    const M=match.M;
    const opp=match.lastOpp;
    this.simOthers({home:match.userHome, g:M.score});
    this.s.week++;
    if(this.s.week>=this.s.fixtures.length){
      const place=this.place();
      ui.toast("Сезон окончен! Твоё место: "+place);
      // новый сезон
      this.s.table=this.s.clubs.map(()=>({gp:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}));
      this.s.fixtures=this.makeFixtures(10); this.s.week=0;
      this.s.market=this.genMarket();
      this.s.squad.forEach(p=>p.goals=Math.round(p.goals*0.6));
    }
    this.save();
    ui.show("scr-hub");
  },
  place(){
    const rows=this.s.clubs.map((c,i)=>({i,pts:this.s.table[i].pts,gd:this.s.table[i].gf-this.s.table[i].ga}))
      .sort((a,b)=>b.pts-a.pts||b.gd-a.gd);
    return rows.findIndex(r=>r.i===this.s.clubIdx)+1;
  }
};

/* подготовка: показать "Продолжить", загрузить настройки */
settings.load();
if(career.has()){ $("btn-cont").style.display="block"; career.load(); }

/* ============ СЦЕНА (3D) ============ */
const match = {
  gl:null, scene:null, cam:null, clock:null, M:null, mode:null, active:false, raf:0,
  lastOpp:null, userHome:true,

  ensureGL(){
    if(this.gl) return;
    const cv=$("c");
    this.gl=new THREE.WebGLRenderer({canvas:cv, antialias:true});
    this.cam=new THREE.PerspectiveCamera(55,1,.1,600);
    this.clock=new THREE.Clock();
    const rs=()=>{ this.gl.setSize(innerWidth,innerHeight,false);
      this.cam.aspect=innerWidth/innerHeight; this.cam.updateProjectionMatrix(); };
    addEventListener("resize",rs); rs();
    settings.apply();
  },

  stadium(){
    const s=new THREE.Scene();
    s.background=new THREE.Color("#07141f");
    s.add(new THREE.HemisphereLight(0xffffff,0x1e3d22,1.15));
    const d=new THREE.DirectionalLight(0xfff2d9,.9); d.position.set(40,70,30); s.add(d);
    const g=new THREE.Group();
    for(let i=0;i<12;i++){ // газон в полоску
      const w=105/12;
      const p=new THREE.Mesh(new THREE.PlaneGeometry(w,68),
        new THREE.MeshLambertMaterial({color: i%2? "#2f8a37":"#28762e"}));
      p.rotation.x=-Math.PI/2; p.position.set(-52.5+w/2+w*i,0,0); g.add(p);
    }
    const lm=new THREE.MeshBasicMaterial({color:0xffffff});
    const line=(w,h,x,z)=>{ const l=new THREE.Mesh(new THREE.PlaneGeometry(w,h),lm);
      l.rotation.x=-Math.PI/2; l.position.set(x,.03,z); g.add(l); };
    line(105,.3,0,34); line(105,.3,0,-34); line(.3,68,52.5,0); line(.3,68,-52.5,0); line(.3,68,0,0);
    const circle=new THREE.Mesh(new THREE.RingGeometry(9,9.25,40),lm);
    circle.rotation.x=-Math.PI/2; circle.position.y=.03; g.add(circle);
    line(16.5,40.3,-44.25,0); line(16.5,40.3,44.25,0); // штрафные
    const pm=new THREE.MeshBasicMaterial({color:0xffffff});
    for(const gx of [-52.5,52.5]) for(const gy of [-3.66,3.66]){
      const m=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,2.6,8),pm);
      m.position.set(gx,1.3,gy); g.add(m);
    }
    for(const gx of [-52.5,52.5]){
      const b=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,7.5,8),pm);
      b.rotation.x=Math.PI/2; b.position.set(gx,2.5,0); g.add(b);
    }
    const sm=new THREE.MeshLambertMaterial({color:0x14283a});
    const stand=(w,x,z,ry)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,10,14),sm);
      m.position.set(x,5,z); m.rotation.y=ry; g.add(m); };
    stand(130,0,-46); stand(130,0,46); stand(24,-60,0,Math.PI/2); stand(24,60,0,Math.PI/2);
    s.add(g);
    return s;
  },

  makePlayerMesh(col, isGK){
    const mat=new THREE.MeshLambertMaterial({color: new THREE.Color(isGK? "#222a33":col)});
    const m=new THREE.Mesh(new THREE.CapsuleGeometry(.45,1.1,4,10),mat);
    m.position.y=1.05; return m;
  },

  /* === подготовка матча === */
  pickXI(){
    const sq=[...career.s.squad].sort((a,b)=>b.rating-a.rating);
    const need={"ВРТ":1,"ЗАЩ":4,"ПЗ":3,"НАП":3}; const xi=[];
    for(const r of ["ВРТ","ЗАЩ","ПЗ","НАП"]){
      let n=need[r];
      for(const p of sq){ if(n<=0) break; if(p.role===r && !xi.includes(p)){ xi.push(p); n--; } }
    }
    const bench=sq.filter(p=>!xi.includes(p));
    return [xi,bench];
  },

  preMatch(){
    const opp=career.currentOpponent();
    if(!opp){ ui.toast("Сезон уже идёт..."); return; }
    this.lastOpp=opp; this.userHome=opp.home;
    const [xi]=this.pickXI();
    const oSq=career.buildSquad(career.s.str[opp.idx]);
    const oXi=oSq.slice(0,11);
    const meName=career.s.clubs[career.s.clubIdx], opName=career.s.clubs[opp.idx];
    $("pre-xis").innerHTML=
      "<div><b>"+meName+"</b><br>"+xi.map((p,i)=>ROLE[i]+" "+p.name+" ("+p.rating+")").join("<br>")+"</div>"+
      "<div><b>"+opName+"</b><br>"+oXi.map((p,i)=>ROLE[i]+" "+p.name+" ("+p.rating+")").join("<br>")+"</div>";
    ui.show("scr-pre");
  },

  start(){
    this.ensureGL(); this.mode="match";
    const s=career.s, opp=this.lastOpp;
    const [xi,bench]=this.pickXI();
    const oSq=career.buildSquad(s.str[opp.idx]);
    xi.forEach(p=>p.apps++); career.save();

    this.scene=this.stadium();
    const colA=KIT[s.clubIdx], colB=KIT[opp.idx];
    const mk=(team,players,col)=>{
      return players.map((p,i)=>{
        const mesh=this.makePlayerMesh(col, i===0);
        this.scene.add(mesh);
        return { team, i, side: team===0?1:-1, ref:p, x:FORM[i][0]*(team===0?1:-1),
                 y:FORM[i][1], vx:0, vy:0, mesh, isGK: i===0 };
      });
    };
    const P=[...mk(0,xi,colA[0]), ...mk(1,oSq.slice(0,11),colB[0])];
    this.M={ t:[{name:s.clubs[s.clubIdx],col:colA[0],xi,bench},
                 {name:s.clubs[opp.idx],col:colB[0],xi:oSq.slice(0,11),bench:oSq.slice(11)}],
             P, ball:{x:0,y:0,z:.35,vx:0,vy:0,vz:0,lastT:0,lastP:null,lastName:"—",save:false,out:false,scored:false},
             holder:null, score:[0,0], time:0, half:1, poss:[0,0], shots:[0,0], passes:[0,0], stats:{},
             pause:0, restart:0, sel:null };
    this.ballMesh=new THREE.Mesh(new THREE.SphereGeometry(.4,12,10),
      new THREE.MeshLambertMaterial({color:0xffffff}));
    this.scene.add(this.ballMesh);
    this.kickoff(Math.random()<.5?0:1);
    ui.show("scr-match");
    audio.whistle();
    this.loop();
  },

  kickoff(kt){
    const M=this.M;
    M.holder=null;
    M.P.forEach(p=>{ const f=FORM[p.i]; p.x=f[0]*p.side; p.y=f[1]; p.vx=0; p.vy=0; });
    const starter=M.P.find(p=>p.team===kt && p.i===9);
    if(starter){ starter.x=-2*starter.side; starter.y=0; this.setHolder(starter); }
    M.ball.x=0; M.ball.y=0; M.ball.z=.35; M.ball.vx=0; M.ball.vy=0; M.ball.vz=0;
    M.ball.save=false; M.ball.out=false; M.ball.scored=false;
  },

  setHolder(p){ this.M.holder=p; },
  nearest(team,x,y,skipGKfar){
    let best=null,bd=1e9;
    for(const p of this.M.P){
      if(p.team!==team) continue;
      if(skipGKfar && p.isGK && Math.hypot(p.x-x,p.y-y)>25) continue;
      const d=Math.hypot(p.x-x,p.y-y);
      if(d<bd){bd=d;best=p;}
    }
    return best;
  },

  moveTo(p,tx,ty,sp,dt){
    const dx=tx-p.x, dy=ty-p.y, d=Math.hypot(dx,dy);
    if(d<.25){ p.vx*=.8; p.vy*=.8; }
    else{
      const k=Math.min(1,dt*6);
      p.vx+=(dx/d*sp-p.vx)*k; p.vy+=(dy/d*sp-p.vy)*k;
    }
    p.x+=p.vx*dt; p.y+=p.vy*dt;
    p.x=clamp(p.x,-53,53); p.y=clamp(p.y,-34.5,34.5);
  },

  formTarget(p){
    const f=FORM[p.i];
    const shift=clamp(this.M.ball.x*.3,-14,14);
    return { x: f[0]*p.side + shift, y: f[1] };
  },

  aiPass(p){
    const M=this.M;
    let best=null,bs=-1e9;
    for(const m of M.P){
      if(m.team!==p.team || m===p) continue;
      const dx=m.x-p.x, dy=m.y-p.y, d=Math.hypot(dx,dy);
      if(d<3||d>42) continue;
      const opp=this.nearest(p.team===0?1:0,m.x,m.y,true);
      const open=opp? Math.min(Math.hypot(opp.x-m.x,opp.y-m.y),12):12;
      const s=p.side*(m.x-p.x)/30 + open*.3 - Math.abs(d-14)*.02;
      if(s>bs){bs=s;best=m;}
    }
    if(!best) return;
    const tx=best.x+best.vx*.4, ty=best.y+best.vy*.4;
    const d=Math.max(1,Math.hypot(tx-p.x,ty-p.y));
    const sp=clamp(d*1.6,14,30);
    M.ball.vx=(tx-p.x)/d*sp; M.ball.vy=(ty-p.y)/d*sp; M.ball.vz=clamp(d*.06,.5,4); M.ball.z=.4;
    M.holder=null; M.ball.save=false; M.ball.out=false; M.ball.scored=false;
    M.ball.lastT=p.team; M.ball.lastP=p.ref; M.ball.lastName=p.ref?p.ref.name:"—";
    M.passes[p.team]++; audio.pass();
  },

  doPass(p){
    const M=this.M;
    const jl=Math.hypot(IN.jx,IN.jy);
    const dir = (p.team===0 && jl>.2)? {x:IN.jx,y:-IN.jy} : {x:p.side,y:0};
    let best=null,bs=-1e9;
    for(const m of M.P){
      if(m.team!==p.team || m===p) continue;
      const dx=m.x-p.x, dy=m.y-p.y, d=Math.hypot(dx,dy);
      if(d<2||d>45) continue;
      const s=(dx*dir.x+dy*dir.y)/d + p.side*(m.x-p.x)/50*1.2 - Math.abs(d-14)*.02;
      if(s>bs){bs=s;best=m;}
    }
    if(best) this.aiPassStyle(p,best);
  },
  aiPassStyle(p,m){ // общий бросок на выбранного партнёра
    const M=this.M;
    const tx=m.x+m.vx*.4, ty=m.y+m.vy*.4;
    const d=Math.max(1,Math.hypot(tx-p.x,ty-p.y));
    const sp=clamp(d*1.6,14,30);
    M.ball.vx=(tx-p.x)/d*sp; M.ball.vy=(ty-p.y)/d*sp; M.ball.vz=clamp(d*.06,.5,4); M.ball.z=.4;
    M.holder=null; M.ball.save=false; M.ball.out=false; M.ball.scored=false;
    M.ball.lastT=p.team; M.ball.lastP=p.ref; M.ball.lastName=p.ref?p.ref.name:"—";
    M.passes[p.team]++; audio.pass();
  },

  doShoot(p,pw){
    const M=this.M, B=M.ball;
    const gx=52.5*p.side;
    const d0=Math.hypot(gx-p.x,p.y);
    M.shots[p.team]++;
    if(p.ref && p.team===0 && !M.stats[p.ref.name]) M.stats[p.ref.name]={g:0,sh:0,ps:0};
    if(p.ref && p.team===0) M.stats[p.ref.name].sh++;
    const diffAdj=[.08,0,-.08][settings.diff];
    const saveP=clamp(.84-d0*.02-pw*.1-diffAdj,.06,.9);
    const gk=M.P.find(q=>q.isGK&&q.team!==p.team);
    const roll=Math.random();
    let ty;
    if(roll<saveP && gk){ // сейв: мяч летит к вратарю
      B.save=true; ty=gk.y;
      const tx=gk.x;
      const d=Math.max(1,Math.hypot(tx-p.x,ty-p.y));
      const sp=clamp(d/.45,20,40);
      B.vx=(tx-p.x)/d*sp; B.vy=(ty-p.y)/d*sp; B.vz=1.5;
    } else if(roll<saveP+.16){ // мимо
      B.save=false; B.out=true; B.scored=false; ty=pick([-4.9,4.9]);
      const d=Math.max(1,Math.hypot(gx-p.x,ty-p.y));
      const sp=26+8*pw;
      B.vx=(gx-p.x)/d*sp; B.vy=(ty-p.y)/d*sp; B.vz=clamp(d*.05,1,5);
    } else { // в цель
      B.save=false; B.out=false; B.scored=true; ty=pick([-3.1,3.1]);
      const d=Math.max(1,Math.hypot(gx-p.x,ty-p.y));
      const sp=26+8*pw;
      B.vx=(gx-p.x)/d*sp; B.vy=(ty-p.y)/d*sp; B.vz=clamp(d*.05,1,5);
    }
    B.z=.5; M.holder=null;
    B.lastT=p.team; B.lastP=p.ref; B.lastName=p.ref?p.ref.name:"—";
    audio.kick();
  },

  goal(t){
    const M=this.M;
    M.score[t]++;
    const ref=M.ball.lastT===t? M.ball.lastP:null;
    const nm=M.ball.lastName;
    if(ref && ref.role) ref.goals++;
    if(ref && M.stats[ref.name]) M.stats[ref.name].g++;
    M.scorers.push({t,nm});
    audio.goal(); ui.toast("ГООООЛ! "+nm);
    M.pause=1.8; M.restart=t;
  },

  /* === главный шаг матча === */
  stepMatch(dt){
    const M=this.M, B=M.ball;
    if(M.pause>0){
      M.pause-=dt;
      if(M.pause<=0 && M.restart!==""){ this.kickoff(M.restart); M.restart=""; }
      this.render(dt); return;
    }
    const hl=settings.hl*60;
    M.time+=dt;
    if(M.holder) M.poss[M.holder.team]+=dt;
    if(M.time>=hl){
      if(M.half===1){ this.endHalf(); return; }
      this.endMatch(); return;
    }
    if(!M.holder && B.z<1.2){
      let best=null,bd=1.25;
      for(const p of M.P){ const d=Math.hypot(p.x-B.x,p.y-B.y); if(d<bd){bd=d;best=p;} }
      if(best){ this.setHolder(best); B.save=false; B.out=false; B.scored=false; }
    }
    this.movePlayers(dt);
    this.ballStep(dt);
    this.checkEvents();
    this.render(dt);
  },

  movePlayers(dt){
    const M=this.M, B=M.ball;
    const h=M.holder;
    const AIspd=[.85,1,1.12][settings.diff];
    const usr=(h&&h.team===0)? h : this.nearest(0,B.x,B.y,true)||this.nearest(0,B.x,B.y);
    M.usr=usr;
    for(const p of M.P){
      if(p===h){
        if(p.team===0){
          const jl=Math.hypot(IN.jx,IN.jy);
          if(jl>.15) this.moveTo(p,p.x+IN.jx*10,p.y-IN.jy*10, IN.sprint?10.5:8, dt);
          else { p.vx*=.85; p.vy*=.85; }
        }else{
          const g=52.5*p.side;
          if(Math.abs(g-p.x)<22 && Math.random()<dt*1.3){ this.doShoot(p,.8); continue; }
          const press=this.nearest(p.team===0?1:0,p.x,p.y,true);
          if(press && Math.hypot(press.x-p.x,press.y-p.y)<3 && Math.random()<dt*2){ this.aiPass(p); continue; }
          const f=this.formTarget(p);
          this.moveTo(p, Math.min(g-6,Math.max(f.x,p.x+(g-p.x)*.2)), p.y+(f.y-p.y)*.05, 8.2*AIspd, dt);
        }
        continue;
      }
      if(p.isGK){
        const gx=-49*p.side;
        const near=Math.hypot(B.x-gx,B.y)<14;
        const tx=near? B.x : gx;
        const ty=clamp(B.y*.35,-5.5,5.5);
        this.moveTo(p,tx,ty,near?9:5,dt);
        continue;
      }
      const myTeamHasBall=h? h.team===p.team : null;
      if(h===null){
        const chas=this.nearest(p.team,B.x,B.y,true);
        if(chas===p) this.moveTo(p,B.x+B.vx*.15,B.y+B.vy*.15,8.6*AIspd,dt);
        else{ const f=this.formTarget(p); this.moveTo(p,f.x,f.y,7.2*AIspd,dt); }
      } else if(myTeamHasBall){
        const f=this.formTarget(p);
        this.moveTo(p,f.x,f.y,7.4*AIspd,dt);
      } else {
        const chas=this.nearest(p.team,B.x,B.y,true);
        if(chas===p) this.moveTo(p,B.x+B.vx*.15,B.y+B.vy*.15,8.8*AIspd,dt);
        else{ const f=this.formTarget(p); this.moveTo(p,f.x*.92,f.y,7*AIspd,dt); }
      }
    }
    // пасы игрока-ИИ партнёров команды пользователя — нет: управляет только пользователь
  },

  ballStep(dt){
    const M=this.M, B=M.ball;
    if(M.holder){
      const h=M.holder, l=Math.hypot(h.vx,h.vy);
      if(l>.2){ B.x=h.x+h.vx/l*.9; B.y=h.y+h.vy/l*.9; }
      else { B.x=h.x+h.side*.55; B.y=h.y; }
      B.z=.35; B.vx=0; B.vy=0; B.vz=0;
      const opp=this.nearest(h.team===0?1:0,h.x,h.y,true);
      if(opp && Math.hypot(opp.x-h.x,opp.y-h.y)<1.25 && Math.random()<dt*(.35+settings.diff*.25)){
        this.setHolder(opp);
      }
      return;
    }
    B.x+=B.vx*dt; B.y+=B.vy*dt; B.z+=B.vz*dt; B.vz-=22*dt;
    if(B.z<.35){ B.z=.35; B.vz = B.vz<-3? -B.vz*.4 : 0; }
    const f=Math.pow(.55,dt); B.vx*=f; B.vy*=f;
  },

  checkEvents(){
    const M=this.M, B=M.ball;
    if(M.holder) return;
    if(B.save){
      const gk=M.P.find(p=>p.isGK&&p.team!==B.lastT);
      if(gk && Math.hypot(gk.x-B.x,gk.y-B.y)<1.7){ this.setHolder(gk); B.save=false; }
      return;
    }
    if(Math.abs(B.x)>=52.5){
      if(Math.abs(B.y)<3.7 && B.z<2.6){
        if(B.scored) this.goal(B.x>0?0:1);
        else B.vx*=-.3;
      } else {
        // мимо/аут за лицией → вратарь вводит
        const gk=M.P.find(p=>p.isGK&&p.team===(B.x>0?1:0));
        B.x=clamp(B.x,-51,51);
        if(gk){ B.x=gk.x; B.y=gk.y; B.vx=0;B.vy=0;B.vz=0; this.setHolder(gk); }
      }
    } else if(Math.abs(B.y)>=34){
      B.y=clamp(B.y,-33.8,33.8); B.vy*=-.4;
    }
  },

  render(dt){
    const M=this.M, B=M.ball;
    for(const p of M.P){
      p.mesh.position.x=p.x; p.mesh.position.z=p.y; p.mesh.position.y=1.05;
      const rotY=(p.team===0? Math.atan2(-p.vy,p.vx) : Math.atan2(-p.vy,p.vx));
      p.mesh.rotation.y=rotY||0;
    }
    this.ballMesh.position.set(B.x,B.z,B.y);
    const cx=clamp(B.x*.5,-26,26);
    this.cam.position.set(cx,34,44);
    this.cam.lookAt(B.x*.6,0,B.y*.3);
    // HUD
    const mins=Math.floor((M.half===1?0:45)+M.time/(settings.hl*60)*45);
    const secs=Math.floor((M.time/(settings.hl*60)*45%1)*60);
    $("hud-score").textContent=M.score[0]+" : "+M.score[1];
    $("hud-time").textContent=(M.half===1?"1-й ":"2-й ")+String(mins).padStart(2,"0")+":"+String(secs).padStart(2,"0");
    this.gl.render(this.scene,this.cam);
  },

  loop(){
    if(!this.active) return;
    this.raf=requestAnimationFrame(()=>this.loop());
    const dt=Math.min(this.clock.getDelta(),.05);
    if(IN.shooting) IN.shootT+=dt;
    if(this.mode==="match") this.stepMatch(dt);
    else if(this.mode==="train") training.step(dt);
  },

  endHalf(){
    this.active=false; audio.whistle();
    this.renderBreak();
    ui.show("scr-break");
  },
  renderBreak(){
    const M=this.M;
    const on=$("brk-onside"), bn=$("brk-bench");
    on.innerHTML="<b>На поле</b>"; bn.innerHTML="<b>Скамейка</b>";
    M.t[0].xi.forEach((p,i)=>{
      const d=document.createElement("div");
      d.className="plcard pick";
      d.innerHTML='<span class="pos-badge pos-'+p.ref.role+'">'+p.ref.role+'</span><span>'+p.ref.name+'</span><span><b>'+p.ref.rating+'</b></span>';
      d.onclick=()=>{ on.querySelectorAll(".sel").forEach(e=>e.classList.remove("sel")); d.classList.add("sel"); M.sel=i; };
      on.appendChild(d);
    });
    M.t[0].bench.forEach((p,i)=>{
      const d=document.createElement("div");
      d.className="plcard pick";
      d.innerHTML='<span class="pos-badge pos-'+p.role+'">'+p.role+'</span><span>'+p.name+'</span><span><b>'+p.rating+'</b></span>';
      d.onclick=()=>{
        if(M.sel===null){ ui.toast("Сначала выбери игрока на поле"); return; }
        const out=M.t[0].xi[M.sel];
        M.t[0].xi[M.sel]={ref:p,team:0,i:out.i,side:1,x:out.x,y:out.y,vx:out.vx,vy:out.vy,mesh:out.mesh,isGK:out.isGK};
        M.t[0].bench[i]=out.ref;
        if(M.holder===out) M.holder=M.t[0].xi[M.sel];
        M.sel=null; this.renderBreak(); ui.toast(p.name+" выходит на поле");
      };
      bn.appendChild(d);
    });
  },
  secondHalf(){
    this.M.half=2; this.M.time=0; this.M.sel=null;
    this.clock.getDelta();
    ui.show("scr-match");
    this.active=true; audio.whistle();
    this.kickoff(1);
    this.loop();
  },
  endMatch(){
    this.active=false; audio.whistle();
    const M=this.M, tot=Math.max(1,M.poss[0]+M.poss[1]);
    $("post-res").textContent=M.t[0].name+" "+M.score[0]+" : "+M.score[1]+" "+M.t[1].name;
    let h='<table class="tbl"><tr><th></th><th>Ты</th><th>Соперник</th></tr>'+
      '<tr><td>Удары</td><td>'+M.shots[0]+'</td><td>'+M.shots[1]+'</td></tr>'+
      '<tr><td>Пасы</td><td>'+M.passes[0]+'</td><td>'+M.passes[1]+'</td></tr>'+
      '<tr><td>Владение</td><td>'+Math.round(M.poss[0]/tot*100)+'%</td><td>'+Math.round(M.poss[1]/tot*100)+'%</td></tr></table>';
    $("post-stats").innerHTML=h;
    let hp='<div class="panel"><b>Игроки матча (твоя команда)</b><br>';
    const st=Object.entries(M.stats).filter(e=>e[1].sh||e[1].g).sort((a,b)=>b[1].g-a[1].g);
    hp+= st.length? st.map(e=>e[0]+" — голы: "+e[1].g+", удары: "+e[1].sh).join("<br>") : "—";
    $("post-players").innerHTML=hp+'</div>';
    ui.show("scr-post");
  }
};

/* ============ ТРЕНИРОВКА (пенальти) ============ */
const training = {
  n:0, g:0, resetT:0,
  start(){
    match.ensureGL(); match.mode="train"; match.active=true;
    this.n=0; this.g=0; this.resetT=0;
    match.scene=match.stadium();
    this.gkMesh=match.makePlayerMesh("#d8a24a",true); match.scene.add(this.gkMesh);
    this.ball=new THREE.Mesh(new THREE.SphereGeometry(.4,12,10),new THREE.MeshLambertMaterial({color:0xffffff}));
    match.scene.add(this.ball);
    this.reset();
    ui.show("scr-match");
    $("hud-score").textContent="Пенальти 0/10";
    $("hud-time").textContent="Тренировка";
    match.loop();
  },
  reset(){ this.state="aim"; this.ball.position.set(36,.4,0); this.gkMesh.position.set(50,1.05,0); },
  step(dt){
    const t=performance.now()/1000;
    if(this.state==="aim"){
      this.gkMesh.position.z=Math.sin(t*2)*2;
      const jl=Math.hypot(IN.jx,IN.jy);
      this.aimY = jl>.15? clamp(-IN.jy*7,-4.5,4.5) : 0;
      $("msg").textContent="Целься стиком!";
      $("msg").classList.add("show");
    } else if(this.state==="fly"){
      this.ball.position.x+=this.vx*dt; this.ball.position.z+=this.vy*dt;
      this.ball.position.y+=this.vz*dt; this.vz-=12*dt;
      if(this.ball.position.x>=50 && !this.done){
        this.done=true;
        const dy=Math.abs(this.ball.position.z-this.gkMesh.position.z);
        const saved = dy<1.5 && Math.random()<.75;
        if(saved){ ui.toast("Сейв вратаря!"); } else { this.g++; audio.goal(); ui.toast("Гол!"); }
        $("hud-score").textContent="Пенальти "+this.g+"/"+this.n;
      }
      if(this.ball.position.x>60){
        this.state="wait"; this.resetT=1.1;
        $("msg").classList.remove("show");
      }
    } else if(this.state==="wait"){
      this.resetT-=dt;
      if(this.resetT<=0){
        if(this.n>=10){ this.finish(); return; }
        this.reset();
      }
    }
    match.cam.position.set(28,12,14);
    match.cam.lookAt(50,1,0);
    match.gl.render(match.scene,match.cam);
  },
  shoot(){
    if(this.state!=="aim") return;
    this.n++;
    const ty=this.aimY||pick([-3,3]);
    const d=Math.hypot(50-36,ty);
    this.vx=(50-36)/d*22; this.vy=ty/d*22; this.vz=2.2;
    this.state="fly"; this.done=false;
    audio.kick();
  },
  finish(){
    match.active=false;
    $("post-res").textContent="Тренировка окончена";
    $("post-stats").innerHTML="Забито: <b>"+this.g+" из 10</b>";
    $("post-players").innerHTML="";
    ui.show("scr-post");
  }
};

/* ============ ВВОД ============ */
const IN={jx:0,jy:0,sprint:false,shooting:false,shootT:0};
(function initInput(){
  const jz=$("joyzone"); let jid=null,ox=0,oy=0;
  jz.addEventListener("pointerdown",e=>{ jid=e.pointerId; ox=e.clientX; oy=e.clientY; });
  jz.addEventListener("pointermove",e=>{
    if(e.pointerId!==jid) return;
    const dx=e.clientX-ox, dy=e.clientY-oy, l=Math.hypot(dx,dy)||1;
    const cl=Math.min(l,50)/50;
    IN.jx=dx/l*cl; IN.jy=dy/l*cl;
  });
  const end=e=>{ if(e.pointerId!==jid) return; jid=null; IN.jx=0; IN.jy=0; };
  jz.addEventListener("pointerup",end); jz.addEventListener("pointercancel",end);

  const hold=(id,on,off)=>{
    const b=$(id);
    b.addEventListener("pointerdown",e=>{ e.preventDefault(); on(); });
    ["pointerup","pointercancel","pointerleave"].forEach(ev=>b.addEventListener(ev,off));
  };
  hold("b-pass",()=>{
    const h=match.M&&match.M.holder;
    if(h&&h.team===0) match.doPass(h);
  },()=>{});
  hold("b-shoot",()=>{ IN.shooting=true; IN.shootT=0; },()=>{
    IN.shooting=false;
    if(match.mode==="match"){
      const h=match.M&&match.M.holder;
      if(h&&h.team===0) match.doShoot(h, Math.min(IN.shootT/.8,1));
    } else if(match.mode==="train") training.shoot();
  });
  hold("b-sprint",()=>IN.sprint=true,()=>IN.sprint=false);
})();

/* ============ СТАРТ ============ */
$("set-hl").addEventListener("input",e=>$("set-hl-v").textContent=e.target.value+" мин");
