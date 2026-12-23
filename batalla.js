/* ============================================================
   BATALLA — combate por turnos para todos los jugadores en línea.
   Cambia los números de abajo para hacer el juego más fácil o difícil.
   ============================================================ */
const PARTY_HP  = 60;        // vida base (nivel 1)
const ATK       = [9, 15];   // daño del jugador
const HEAL      = [18, 26];  // curación (sirve para amigos y también revive)
const ENCOUNTER = 0.10;      // probabilidad de pelea en cada paso por pasto alto

/* ---- niveles y puntos ----
   Cada vez que subes de nivel ganas 1 punto para mejorar Vida, Maná o Defensa. */
const MAX_LVL   = 15;
const xpNeed    = lvl => lvl < 5 ? 100 : lvl < 10 ? 250 : lvl < 15 ? 500 : 0;  // XP para pasar de nivel
const BASE_MP   = 30;                // maná base (nivel 1)
const HEAL_COST = 10;                // maná que cuesta Curar
const GUARD_MP  = 5;                 // maná que recupera Defender
const UP        = {hp:10, mp:10};    // lo que da 1 punto de Vida y de Maná
const DEF_PCT   = 4, DEF_CAP = 60;   // 1 punto de Defensa = -4% de daño (máximo -60%)

/* hp = vida con 1 jugador (sube si hay más)   atk = daño mínimo y máximo
   weight = qué tan seguido aparece   xp = experiencia que da            src/w/h = imagen y tamaño */
const ENEMIES = {
  rata: {name:"Rata", hp:28, atk:[4,8], weight:4, xp:5, src:"en_rata.png", w:131, h:70},
  murcielago: {name:"Murciélago", hp:26, atk:[5,9], weight:3, xp:10, src:"en_murcielago.png", w:63, h:90},
  slime: {name:"Slime de agua", hp:36, atk:[4,8], weight:3, xp:25, src:"en_slime.png", w:86, h:80},
  cangrejo: {name:"Cangrejo", hp:42, atk:[6,10], weight:2, xp:15, src:"en_cangrejo.png", w:107, h:75},
  lobo: {name:"Lobo", hp:50, atk:[7,12], weight:2, xp:50, src:"en_lobo.png", w:152, h:80},
  goblin: {name:"Goblin", hp:48, atk:[8,13], weight:2, xp:75, src:"en_goblin.png", w:143, h:120},
  troll: {name:"Troll", hp:90, atk:[10,16], weight:1, xp:100, src:"en_troll.png", w:139, h:150},
  esqueleto: {name:"Esqueleto", hp:40, atk:[7,11], weight:3, xp:20, emoji:"💀", w:110, h:110},   // sin imagen todavía
  fantasma:  {name:"Fantasma",  hp:34, atk:[6,12], weight:3, xp:25, emoji:"👻", w:110, h:110},
};

/* ---- ayudas ---- */
const rnd = (a,b) => Math.floor(Math.random()*(b-a+1))+a;
const pct = (a,b) => Math.max(0, Math.min(100, Math.round(100*a/b)));
const bar = (a,b) => { const p = pct(a,b); return '<div class="bar"><i class="'+(p>50?'':p>20?'mid':'low')+'" style="width:'+p+'%"></i></div>'; };
const order = b => b.party.split(",");
const nameOf = k => NAMES[SLOTS.indexOf(k)];
const nextTurn = (b, from) => {
  const o = order(b);
  if (from === "enemy") return o.find(k => b.hp[k] > 0);
  for (let j = o.indexOf(from)+1; j < o.length; j++) if (b.hp[o[j]] > 0) return o[j];
  return "enemy";
};
const bref = ref.child("battle"), cref = ref.child("chars");   // chars = nivel y XP de cada teléfono
let CH = {}, lvlOpen = false;
let enemyTimer = null, lastBid = "", lastFxN = 0, picking = false, tick = 0;

/* ---- estilos de la batalla ---- */
const bst = document.createElement("style");
bst.textContent = `
  #app{position:relative}
  #battle{position:absolute;inset:0;z-index:20;background:#fffdf5;overflow:auto;display:flex;flex-direction:column;
          padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
  .bf{position:relative;flex:0 0 380px;overflow:hidden;border-bottom:4px solid #23305a;
      background:linear-gradient(#8fd6ff,#e6f7ff 52%,#8ad66e 52%,#5fba5a)}
  .einfo,.pcard{background:#fffdf5;border:3px solid #23305a;border-radius:14px;padding:4px 10px 6px;box-shadow:3px 3px 0 #23305a}
  .einfo{position:absolute;top:10px;left:10px;min-width:140px}
  .einfo b,.pcard b{font-size:16px;font-weight:800}
  .bar{height:11px;border-radius:8px;background:#dfe5f5;border:2px solid #23305a;overflow:hidden;margin:3px 0 1px}
  .bar i{display:block;height:100%;background:#38b765;transition:width .6s}
  .bar i.mid{background:#f5b800}.bar i.low{background:#ff6b4a}
  small{font-size:12px;font-weight:700}
  .esp{position:absolute;right:10px;top:14px;background-repeat:no-repeat}
  .esp.dead{opacity:.25;transform:translateY(14px)}
  .pr{position:absolute;left:6px;right:6px;bottom:8px;display:flex;gap:6px;justify-content:space-around;align-items:flex-end}
  .pm{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;flex:1}
  .pm .pcard{width:100%;padding:3px 6px 4px}
  .pm .pcard b{font-size:14px}
  .pm.turn .pcard{background:#ffe9a8}
  .pm.ko{filter:grayscale(1);opacity:.6}
  .psp{background-repeat:no-repeat;image-rendering:pixelated}
  .pemo{font-size:60px;line-height:96px;height:96px}
  .res{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(35,48,90,.55);
       color:#fff;font-size:44px;font-weight:800;text-align:center}
  .dlg{margin:10px 12px;padding:10px 14px;border:4px solid #23305a;border-radius:16px;background:#fff;min-height:76px;font-size:18px;font-weight:600;line-height:1.25}
  .dlg .tt{display:block;margin-top:3px;font-weight:800}.dlg .tt.mine{color:#ff6b4a}
  .acts{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:0 12px 6px}
  .ask,.back{grid-column:1/-1}
  .ask{font-weight:800;text-align:center;font-size:18px}
  .bb{min-height:66px;border:3px solid #23305a;border-radius:16px;color:#fff;font:800 18px "Baloo 2",sans-serif;box-shadow:0 5px 0 #23305a;cursor:pointer;padding:4px}
  .bb:active:not(:disabled){transform:translateY(4px);box-shadow:0 1px 0 #23305a}
  .bb:disabled{opacity:.4;cursor:default}
  .bb small{display:block;font-weight:600;font-size:12px}
  .bb.atk{background:#ff6b4a}.bb.heal{background:#2fc98a}.bb.guard{background:#7a6bff}.bb.back{background:#6b7aa8}.bb.go{background:#3d9bff;grid-column:1/-1}
  .bfoot{text-align:center;padding:4px 0 12px}.bfoot a{font-size:13px;font-weight:700;opacity:.55;text-decoration:underline;cursor:pointer}
  .hitfx{animation:bhit .5s}.lunge-r{animation:lr .45s}.lunge-l{animation:ll .45s}.healfx{animation:bheal .9s}.guardfx{animation:bguard .9s}
  @keyframes bhit{0%,100%{transform:translateX(0);filter:none}25%{transform:translateX(-10px);filter:brightness(2.2)}50%{transform:translateX(10px)}75%{transform:translateX(-6px);filter:brightness(2)}}
  @keyframes lr{40%{transform:translateX(46px)}}
  @keyframes ll{40%{transform:translateX(-70px)}}
  @keyframes bheal{40%{filter:drop-shadow(0 0 14px #2fe29a) brightness(1.3)}}
  @keyframes bguard{40%{filter:drop-shadow(0 0 14px #7a6bff) brightness(1.2)}}
  #hud{font-size:15px;font-weight:700}
  .up{border:3px solid #23305a;border-radius:12px;background:#ffd23f;color:#23305a;font:800 15px "Baloo 2",sans-serif;padding:0 8px;box-shadow:0 3px 0 #23305a;cursor:pointer}
  #lvlm{position:absolute;inset:0;z-index:30;background:rgba(35,48,90,.6);display:flex;align-items:center;justify-content:center}
  .lvbox{background:#fffdf5;border:4px solid #23305a;border-radius:18px;padding:14px 4px 6px;width:94%;max-width:440px}
  .lvbox .acts{padding-bottom:8px}.lvt{font-size:12px;opacity:.7}
  .res small{display:block;font-size:20px;margin-top:6px}
  @media (prefers-reduced-motion:reduce){.hitfx,.lunge-r,.lunge-l,.healfx,.guardfx{animation:none}}
`;
document.head.appendChild(bst);

/* ---- niveles: estadísticas, XP y puntos (se guardan por teléfono) ---- */
function baseStats(c){
  c = c || {};
  return {lvl:c.lvl||1, xp:c.xp||0, pts:c.pts||0, hp:PARTY_HP+UP.hp*(c.hpB||0),
          mp:BASE_MP+UP.mp*(c.mpB||0), df:Math.min(DEF_CAP, DEF_PCT*(c.dfB||0))};
}
function awardXp(){                       // cada jugador se da su propia XP, una sola vez por batalla
  if (!B || B.phase !== "won" || !order(B).includes(role)) return;
  const gain = ENEMIES[B.enemy].xp, bid = B.id;
  cref.child(myId).transaction(c => {
    c = c || {};
    if (c.lastBattle === bid) return;
    let lvl = c.lvl||1, xp = (c.xp||0)+gain, pts = c.pts||0;
    while (lvl < MAX_LVL && xp >= xpNeed(lvl)) { xp -= xpNeed(lvl); lvl++; pts++; }
    if (lvl >= MAX_LVL) xp = 0;
    c.lvl = lvl; c.xp = xp; c.pts = pts; c.lastBattle = bid;
    return c;
  });
}
function spend(stat){                     // stat: hp | mp | df
  cref.child(myId).transaction(c => {
    if (!c || !(c.pts > 0)) return;
    c.pts--; c[stat+"B"] = (c[stat+"B"]||0) + 1; return c;
  });
}
function lvlPanel(){
  const c = baseStats(CH[myId]); if (!(c.pts > 0)) return "";
  return '<div class="acts"><div class="ask">✨ Tienes '+c.pts+' punto'+(c.pts>1?'s':'')+' para mejorar</div>'+
    '<button class="bb heal" data-up="hp">❤️ Vida<small>'+c.hp+' → '+(c.hp+UP.hp)+'</small></button>'+
    '<button class="bb guard" data-up="mp">🔷 Maná<small>'+c.mp+' → '+(c.mp+UP.mp)+'</small></button>'+
    '<button class="bb atk" data-up="df">🛡️ Defensa<small>-'+c.df+'% → -'+Math.min(DEF_CAP,c.df+DEF_PCT)+'%</small></button></div>';
}
function renderHud(){                     // nivel arriba en el mapa + ventana para gastar puntos
  const c = baseStats(CH[myId]);
  $("hud").innerHTML = 'Nv '+c.lvl+(c.lvl < MAX_LVL ? ' · '+c.xp+'/'+xpNeed(c.lvl)+' XP' : ' · MÁX')+
                       (c.pts > 0 ? ' <button class="up" data-lvl="1">✨ '+c.pts+'</button>' : '');
  let m = $("lvlm");
  if (lvlOpen && c.pts > 0 && !B) {
    if (!m) { m = document.createElement("div"); m.id = "lvlm"; $("app").appendChild(m); }
    m.innerHTML = '<div class="lvbox">'+lvlPanel()+'<div class="acts"><button class="bb back" data-close="1">Cerrar</button></div></div>';
  } else { if (m) m.remove(); if (c.pts <= 0) lvlOpen = false; }
}

/* ---- empezar una batalla (todos los jugadores entran) ---- */
function maybeEncounter(mid){ if (!B && Math.random() < ENCOUNTER) startBattle(mid); }
function startBattle(mid){
  const party = SLOTS.filter(k => PL[k]);
  const pool = [], allowed = (MAPS[mid] && MAPS[mid].enemies) || Object.keys(ENEMIES);     // cada mapa tiene su lista
  allowed.forEach(k => { for (let i=0;i<ENEMIES[k].weight;i++) pool.push(k); });
  const ek = pool[rnd(0, pool.length-1)], e = ENEMIES[ek];
  const emax = Math.round(e.hp * (0.6 + 0.4*party.length));
  const hp = {}, hpm = {}, mp = {}, mpm = {}, df = {}, lv = {}, guard = {};
  party.forEach(k => { const s = baseStats(CH[PL[k].id]);
    hp[k] = hpm[k] = s.hp; mp[k] = mpm[k] = s.mp; df[k] = s.df; lv[k] = s.lvl; guard[k] = false; });
  bref.transaction(b => {
    if (b) return;                                   // ya hay una batalla
    return {id:Date.now()+"", phase:"fight", enemy:ek, ehp:emax, emax, party:party.join(","), hp, hpm, mp, mpm, df, lv, guard,
            turn:party[0], log:"¡Apareció "+e.name+"!", fx:{n:1, src:"", target:"", kind:"none"}};
  });
}

/* ---- acciones de los jugadores ---- */
function act(kind, target){
  bref.transaction(b => {
    if (!b || b.phase !== "fight" || b.turn !== role) return;
    const me = role, e = ENEMIES[b.enemy], nm = nameOf(me);
    let log, tgt = "enemy";
    b.guard[me] = false;
    if (kind === "atk") {
      const d = rnd(ATK[0], ATK[1]); b.ehp = Math.max(0, b.ehp - d);
      log = nm+" ataca a "+e.name+": "+d+" de daño.";
    } else if (kind === "heal") {
      if (b.hp[target] === undefined || b.mp[me] < HEAL_COST) return;
      b.mp[me] -= HEAL_COST;
      const before = b.hp[target]; b.hp[target] = Math.min(b.hpm[target], before + rnd(HEAL[0], HEAL[1])); tgt = target;
      log = before <= 0 ? nm+" revive a "+nameOf(target)+"!" : (target === me ? nm+" se cura" : nm+" cura a "+nameOf(target))+": +"+(b.hp[target]-before)+" PS.";
    } else if (kind === "guard") {
      b.guard[me] = true; b.mp[me] = Math.min(b.mpm[me], b.mp[me] + GUARD_MP); tgt = me;
      log = nm+" se defiende y recupera maná.";
    } else return;
    if (b.ehp <= 0) { b.phase = "won"; log += " ¡"+e.name+" fue derrotado!"; }
    else b.turn = nextTurn(b, me);
    b.log = log; b.fx = {n:b.fx.n+1, src:me, target:tgt, kind};
    return b;
  });
}
function enemyAct(){
  bref.transaction(b => {
    if (!b || b.phase !== "fight" || b.turn !== "enemy") return;
    const e = ENEMIES[b.enemy], alive = order(b).filter(k => b.hp[k] > 0);
    const t = alive[rnd(0, alive.length-1)];
    let d = Math.max(1, Math.round(rnd(e.atk[0], e.atk[1]) * (100 - (b.df[t]||0)) / 100)), note = "";
    if (b.guard[t]) { d = Math.max(1, Math.round(d/2)); b.guard[t] = false; note = " ¡Bloqueó parte del golpe!"; }
    b.hp[t] = Math.max(0, b.hp[t] - d);
    let log = e.name+" ataca a "+nameOf(t)+": "+d+" de daño."+note;
    if (order(b).every(k => b.hp[k] <= 0)) { b.phase = "lost"; log += " ¡Todo el grupo cayó!"; }
    else b.turn = nextTurn(b, "enemy");
    b.log = log; b.fx = {n:b.fx.n+1, src:"enemy", target:t, kind:"atk"};
    return b;
  });
}
const endBattle = () => bref.set(null);

/* el turno del enemigo lo juega quien llegue primero (los demás esperan un poco) */
function scheduleEnemy(){
  clearTimeout(enemyTimer);
  if (!B || B.phase !== "fight" || B.turn !== "enemy") return;
  const rank = role ? SLOTS.indexOf(role) : 3;
  enemyTimer = setTimeout(enemyAct, 1500 + rank*2500);
}

/* ---- dibujar la pantalla de batalla ---- */
function renderBattle(){
  let el = $("battle");
  if (!B) { if (el) el.remove(); picking = false; lastBid = ""; return; }
  if (!el) { el = document.createElement("div"); el.id = "battle"; $("app").appendChild(el); held = null; }
  const e = ENEMIES[B.enemy], party = order(B), inParty = party.includes(role);
  const myTurn = inParty && B.phase === "fight" && B.turn === role;
  if (!myTurn) picking = false;
  const me = baseStats(CH[myId]);
  let h = '<div class="bf"><div class="einfo"><b>'+e.name+'</b>'+bar(B.ehp,B.emax)+'<small>'+B.ehp+' / '+B.emax+'</small></div>';
  h += e.src ? '<div class="esp'+(B.ehp<=0?' dead':'')+'" id="b-enemy" style="width:'+e.w+'px;height:'+e.h+'px;background-image:url('+e.src+');background-size:'+(e.w*3)+'px '+e.h+'px"></div>'
            : '<div class="esp'+(B.ehp<=0?' dead':'')+'" id="b-enemy" style="width:'+e.w+'px;height:'+e.h+'px;font-size:'+Math.round(e.h*0.85)+'px;line-height:'+e.h+'px;text-align:center">'+e.emoji+'</div>';
  h += '<div class="pr">';
  party.forEach(k => {
    const i = SLOTS.indexOf(k), sk = SKINS[i], hp = B.hp[k];
    h += '<div class="pm'+(hp<=0?' ko':'')+(B.phase==="fight" && B.turn===k?' turn':'')+'" id="b-'+k+'">';
    if (sk && sk.ok) { const s = sk.bs || 4, bx = sk.box;
      h += '<div class="psp" data-i="'+i+'" style="width:'+bx[2]*s+'px;height:'+bx[3]*s+'px;background-image:url('+sk.idle+');background-size:'+sk.i.naturalWidth*s+'px '+sk.i.naturalHeight*s+'px"></div>';
    } else h += '<div class="pemo">'+CHARS[i]+'</div>';
    h += '<div class="pcard"><b>'+NAMES[i].replace("Jugador ","J")+(k===role?' ★':'')+' <span class="lvt">Nv'+B.lv[k]+'</span></b>'+bar(hp,B.hpm[k])+
         '<small>'+hp+'/'+B.hpm[k]+(B.guard[k]?' 🛡️':'')+' · 🔷'+B.mp[k]+'</small></div></div>';
  });
  h += '</div>';
  if (B.phase === "won") h += '<div class="res">¡Victoria! 🎉'+(inParty ? '<small>+'+e.xp+' XP · '+(me.lvl > B.lv[role] ? '¡Subiste al nivel '+me.lvl+'! ⭐' : 'Nv '+me.lvl)+'</small>' : '')+'</div>';
  else if (B.phase === "lost") h += '<div class="res">Derrota…</div>';
  const who = B.turn === "enemy" ? e.name : nameOf(B.turn);
  h += '</div><div class="dlg">'+B.log+(B.phase==="fight" ? '<span class="tt'+(myTurn?' mine':'')+'">'+
       (myTurn ? "¡Tu turno! Elige una acción" : !inParty ? "Mirando la batalla 👀" : "Turno de "+who+"…")+'</span>' : '')+'</div>';
  if (B.phase !== "fight") h += (B.phase === "won" && inParty ? lvlPanel() : '')+'<div class="acts"><button class="bb go" data-end="1">Continuar</button></div>';
  else if (picking && myTurn) {
    h += '<div class="acts"><div class="ask">¿A quién curar? 💚 (−'+HEAL_COST+' 🔷)</div>';
    party.forEach(k => { h += '<button class="bb heal" data-heal="'+k+'">'+nameOf(k)+'<small>'+B.hp[k]+' / '+B.hpm[k]+'</small></button>'; });
    h += '<button class="bb back" data-back="1">⬅️ Volver</button></div>';
  } else {
    const d = myTurn ? '' : ' disabled', dm = myTurn && B.mp[role] >= HEAL_COST ? '' : ' disabled';
    h += '<div class="acts"><button class="bb atk" data-act="atk"'+d+'>⚔️ Atacar<small>'+ATK[0]+'–'+ATK[1]+' de daño</small></button>'+
         '<button class="bb heal" data-act="heal"'+dm+'>💚 Curar<small>−'+HEAL_COST+' 🔷 · a un amigo</small></button>'+
         '<button class="bb guard" data-act="guard"'+d+'>🛡️ Defender<small>mitad de daño · +'+GUARD_MP+' 🔷</small></button></div>';
  }
  h += '<div class="bfoot"><a data-quit="1">Salir de la batalla</a></div>';
  el.innerHTML = h;
  animateBattle();

  /* efectos del último golpe (no en la primera pantalla de la batalla) */
  if (lastBid !== B.id) { lastBid = B.id; lastFxN = B.fx.n; }
  else if (B.fx.n !== lastFxN) {
    lastFxN = B.fx.n;
    const f = B.fx, get = n => $(n === "enemy" ? "b-enemy" : "b-"+n), a = get(f.src), t = get(f.target);
    if (f.kind === "atk") { if (a) a.classList.add(f.src === "enemy" ? "lunge-l" : "lunge-r"); if (t) t.classList.add("hitfx"); }
    else if (f.kind === "heal" && t) t.classList.add("healfx");
    else if (f.kind === "guard" && t) t.classList.add("guardfx");
  }
}

/* ---- animación de los sprites (se repite siempre) ---- */
function animateBattle(){
  if (!B) return;
  const en = $("b-enemy");
  if (en && ENEMIES[B.enemy].src) en.style.backgroundPosition = (-[0,1,2,1][tick%4]*ENEMIES[B.enemy].w)+"px 0";
  document.querySelectorAll(".psp").forEach(p => {
    const sk = SKINS[+p.dataset.i], bx = sk.box, s = sk.bs || 4, f = tick % sk.idleFrames, cw = sk.cw || sk.cell, ch = sk.ch || sk.cell;
    p.style.backgroundPosition = (-(f*cw+bx[0])*s)+"px "+(-(sk.rows.r*ch+bx[1])*s)+"px";
  });
}
setInterval(() => { tick++; animateBattle(); }, 220);

/* ---- toques en los botones ---- */
$("app").addEventListener("click", ev => {
  const t = ev.target.closest("[data-act],[data-heal],[data-back],[data-end],[data-quit],[data-up],[data-lvl],[data-close]");
  if (!t) return;
  if (t.dataset.up) { spend(t.dataset.up); return; }
  if (t.dataset.lvl) { lvlOpen = true; renderHud(); return; }
  if (t.dataset.close) { lvlOpen = false; renderHud(); return; }
  if (!B) return;
  if (t.dataset.act === "heal") { picking = true; renderBattle(); }
  else if (t.dataset.act) act(t.dataset.act);
  else if (t.dataset.heal) { picking = false; act("heal", t.dataset.heal); }
  else if (t.dataset.back) { picking = false; renderBattle(); }
  else if (t.dataset.end) endBattle();
  else if (t.dataset.quit && confirm("¿Salir de la batalla para todos?")) endBattle();
});

/* ---- escuchar la batalla en la base de datos ---- */
bref.on("value", snap => { B = snap.val(); renderBattle(); scheduleEnemy(); awardXp(); renderHud(); });
cref.on("value", snap => { CH = snap.val() || {}; renderHud(); if (B) renderBattle(); });
