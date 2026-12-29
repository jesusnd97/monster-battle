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

const BATALLA_VERSION = 9;           // si arriba en el mapa dice otro número, tienes una copia vieja de este archivo

/* ---- fuerza, ataques especiales y efectos ---- */
const STR_DMG = 2;                   // cada punto de Fuerza suma este daño a los golpes físicos
const SPECIAL_CHANCE = 0.35;         // probabilidad de que un monstruo use su ataque especial
const FXSHEETS = {fire:"Fire_Effect_and_Bullet_16x16.png", water:"Water_Effect_and_Bullet_16x16.png",
                  green:"Green_Effect_and_Bullet_16x16.png", purple:"Purple_Effect_and_Bullet_16x16.png"};
const FXA = {                        // animaciones: x,y = cuadro (16 px) donde empieza   n = cuadros
  hit:{x:10,y:8,n:3}, ring:{x:14,y:5,n:4}, swirl:{x:14,y:4,n:4}, burst:{x:30,y:0,n:6}, seal:{x:14,y:12,n:4}
};
const fxMissing = [];                // si falta alguna imagen de efectos, el juego lo avisa arriba en el mapa
Object.keys(FXSHEETS).forEach(k => { const im = new Image(); im.onerror = () => { fxMissing.push(FXSHEETS[k]); renderHud(); }; im.src = FXSHEETS[k]; });

/* ---- magia: se desbloquea al nivel 10. Cada tipo de hechizo existe en los 4 elementos ---- */
const MAGIC_LVL = 10;                // nivel del jugador para empezar a usar magia
const MAG_MAX = 5, MAG_BONUS = 0.25, MAG_GAIN = 10;   // nivel de magia máximo | +25% de daño por nivel | % de progreso por hechizo lanzado
const WAND_SHARE = 0.5;              // varitas y libros suman la mitad de su poder a los hechizos
const SPELLS = [                     // lvl = nivel del jugador que lo desbloquea   pow = poder base   k = animación
  {id:"bola", title:"Bola elemental", lvl:10, cost:8,  pow:16, k:"burst", info:"bola de daño directo",
   names:{fire:"Bola de fuego", water:"Bola de agua", green:"Bola de espinas", purple:"Bola de sombras"}},
  {id:"dot",  title:"Daño con el tiempo", lvl:12, cost:12, pow:9,  k:"swirl", turns:3, info:"daño en cada turno",
   names:{fire:"Llamas ardientes", water:"Corriente helada", green:"Veneno vivo", purple:"Maldición lenta"}},
  {id:"aoe",  title:"Daño en área", lvl:13, cost:16, pow:24, k:"ring",  info:"daño en área",
   names:{fire:"Lluvia de fuego", water:"Marejada", green:"Tormenta de hojas", purple:"Explosión oscura"}}
];

/* ---- dinero, objetos y tienda ---- */
const REST_COST = 5;                 // monedas por descansar con el posadero (vida y maná al máximo)
const ITEMS = {                      // objetos de la mochila
  /* pociones: hp/mp = lo que recuperan al instante   price = precio en la tienda */
  pocionVida: {name:"Poción de vida", img:"pot_clay.png", hp:40, price:15},
  pocionMana: {name:"Poción de maná", img:"pot_blue.png", mp:25, price:12},
  /* comida: eatHp/eatMp = puntos que se recuperan POCO A POCO después de comer (estilo Tibia) */
  zanahoria: {name:"Zanahoria", img:"carrot.png",    eatHp:12},
  maiz:      {name:"Maíz",      img:"corn.png",      eatHp:14},
  elote:     {name:"Elote",     img:"corn_1.png",    eatHp:18},
  tomate:    {name:"Tomate",    img:"tomato.png",    eatHp:16},
  repollo:   {name:"Repollo",   img:"cabbage.png",   eatHp:16, eatMp:6},
  girasol:   {name:"Girasol",   img:"sunflower.png", eatHp:8,  eatMp:20},
  calabaza:  {name:"Calabaza",  img:"pumpkin.png",   eatHp:36}
};
const REGEN_EVERY = 4000, REGEN_HP = 2, REGEN_MP = 2, POOL_CAP = 80;   // cada 4 s recuperas 2 de vida y 2 de maná mientras haya comida
const SHOP = ["pocionVida","pocionMana"];                 // lo que vende el posadero
const FOOD_CHANCE = 0.40;                                    // probabilidad de que caiga comida
const POOLS = {comida:["zanahoria","maiz","elote","tomate","repollo","girasol","calabaza"]};   // listas de objetos que pueden caer
Object.assign(ITEMS, EQITEMS, FOODS_EXTRA, TREASURES);       // catálogo completo (objetos.js)
Object.assign(POOLS, EQPOOLS); POOLS.comida.push(...Object.keys(FOODS_EXTRA));
const DROP_FOOD = {pool:"comida", chance:FOOD_CHANCE};
const G = (n, chance) => ({pool:"equipo"+n, chance});        // G(3, .1) = 10% de soltar equipo de nivel 3 (1 común ... 5 legendario)
/* Cada monstruo suelta monedas (coins) y objetos (items: lista de {pool, chance}).
   Pools de equipo: equipo1 ... equipo5. También existe TREASURES (tesoros para vender) si los quieres como drop. */
const LOOT = {
  rata:{coins:[1,3], items:[DROP_FOOD, G(1,.06)]},        murcielago:{coins:[2,4], items:[DROP_FOOD, G(1,.06)]},
  slime:{coins:[3,6], items:[DROP_FOOD, G(1,.08), G(2,.02)]},   cangrejo:{coins:[3,5], items:[DROP_FOOD, G(1,.08), G(2,.03)]},
  lobo:{coins:[6,10], items:[DROP_FOOD, G(1,.04), G(2,.08)]},   goblin:{coins:[8,14], items:[DROP_FOOD, G(2,.10), G(3,.03)]},
  esqueleto:{coins:[8,12], items:[DROP_FOOD, G(2,.06), G(3,.08)]}, zombi:{coins:[8,14], items:[DROP_FOOD, G(2,.06), G(3,.08)]},
  fantasma:{coins:[6,10], items:[DROP_FOOD, G(3,.08), G(4,.03)]},  troll:{coins:[20,30], items:[DROP_FOOD, G(3,.12), G(4,.12), G(5,.05)]}
};

/* sp = ataque especial: type aoe (golpea a todos) | heavy (golpe fuerte) | drain (roba vida)   el/k = efecto visual
   res = resistencias por elemento, ej. res:{fire:0.5, water:1.5} (0.5 = resiste, 1.5 = débil; si no lo pones, daño normal)
   hp = vida con 1 jugador (sube si hay más)   atk = daño mínimo y máximo
   weight = qué tan seguido aparece   xp = experiencia que da            src/w/h = imagen y tamaño */
const ENEMIES = {
  rata: {name:"Rata", hp:28, atk:[4,8], weight:4, xp:5, src:"en_rata.png", w:131, h:70, res:{fire:0.5, water:1.5}, sp:{name:"Mordida infecciosa", type:"heavy", mult:1.7, el:"green", k:"swirl"}},
  murcielago: {name:"Murciélago", hp:26, atk:[5,9], weight:3, xp:10, src:"en_murcielago.png", w:63, h:90, res:{fire:0.5, water:1.5}, sp:{name:"Chillido sónico", type:"aoe", mult:0.7, el:"purple", k:"ring"}},
  slime: {name:"Slime de agua", hp:36, atk:[4,8], weight:3, xp:25, src:"en_slime.png", w:86, h:80, res:{green:0.5, water:1.5}, sp:{name:"Oleada viscosa", type:"aoe", mult:0.7, el:"water", k:"ring"}},
  cangrejo: {name:"Cangrejo", hp:42, atk:[6,10], weight:2, xp:15, src:"en_cangrejo.png", w:107, h:75, res:{water:0.5, fire:1.5}, sp:{name:"Pinzazo brutal", type:"heavy", mult:1.8, el:"water", k:"hit"}},
  lobo: {name:"Lobo", hp:50, atk:[7,12], weight:2, xp:50, src:"en_lobo.png", w:152, h:80, res:{fire:0.5, water:1.5},sp:{name:"Aullido salvaje", type:"aoe", mult:0.75, el:"purple", k:"swirl"}},
  goblin: {name:"Goblin", hp:48, atk:[8,13], weight:2, xp:75, src:"en_goblin.png", w:143, h:120, res:{fire:0.5, water:1.5},sp:{name:"Puñalada traicionera", type:"heavy", mult:1.9, el:"green", k:"hit"}},
  troll: {name:"Troll", hp:90, atk:[10,16], weight:1, xp:100, src:"en_troll.png", w:139, h:150, res:{fire:0.5, water:1.5},sp:{name:"Terremoto", type:"aoe", mult:0.85, el:"fire", k:"burst"}},
  esqueleto: {name:"Esqueleto", hp:40, atk:[7,11], weight:3, xp:20, src:"en_esqueleto.png", w:125, h:130, res:{fire:0.5, water:1.5},sp:{name:"Tajo maldito", type:"drain", mult:1.1, el:"purple", k:"swirl"}},
  zombi:     {name:"Zombi",     hp:55, atk:[8,12], weight:3, xp:30, emoji:"🧟", w:110, h:110, res:{fire:0.5, water:1.5},sp:{name:"Mordida podrida", type:"drain", mult:1.0, el:"green", k:"swirl"}},   // sin imagen todavía
  fantasma:  {name:"Fantasma",  hp:34, atk:[6,12], weight:3, xp:25, emoji:"👻", w:110, h:110, sp:{name:"Grito espectral", type:"aoe", mult:0.8, el:"purple", k:"seal"}},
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
let enemyTimer = null, lastBid = "", lastFxN = 0, picking = false, casting = false, tick = 0, lastSig = "", lastFxPlay = null;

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
  .mdl{position:absolute;inset:0;z-index:30;background:rgba(35,48,90,.6);display:flex;align-items:center;justify-content:center}
  .lvbox{background:#fffdf5;border:4px solid #23305a;border-radius:18px;padding:14px 4px 6px;width:94%;max-width:440px}
  .lvbox .acts{padding-bottom:8px}.lvt{font-size:12px;opacity:.7}
  .res small{display:block;font-size:20px;margin-top:6px}
  #stat{position:absolute;top:8px;left:8px;width:158px;z-index:5;background:rgba(255,253,245,.92);border:3px solid #23305a;border-radius:12px;padding:4px 8px 6px;font-weight:700}
  .stl{display:flex;justify-content:space-between;font-size:15px}
  .mb{position:relative;height:15px;margin-top:3px;border:2px solid #23305a;border-radius:8px;background:#dfe5f5;overflow:hidden}
  .mb i{position:absolute;left:0;top:0;bottom:0;transition:width .4s}
  .mb span{position:relative;font-size:10px;line-height:11px;padding-left:4px;font-weight:800;text-shadow:0 0 2px #fff}
  .hpb i{background:#ff8a6b}.mpb i{background:#6bb4ff}.xpb i{background:#ffd23f}
  .stb{display:flex;gap:6px;margin-top:5px}.stb .up{padding:0 8px;height:28px}
  #talk{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);z-index:5;height:42px;font-size:16px;padding:0 14px}
  .inv{padding:0 10px 6px}.row{display:flex;align-items:center;gap:10px;padding:6px 4px;border-bottom:2px dashed #c9cee0;font-weight:700}
  .row span{flex:1}.row .ico{flex:none}.row small{display:block;font-size:12px;font-weight:600;opacity:.7}.row .up{height:34px;min-width:64px}
  #chestfx{position:absolute;top:26px;left:50%;margin-left:-36px;width:72px;height:72px;z-index:25;pointer-events:none;
           background:url(chest_open.png) 0 0/288px 72px no-repeat;image-rendering:pixelated;animation:chestopen .8s steps(3) forwards}
  @keyframes chestopen{from{background-position:0 0}to{background-position:-216px 0}}
  #confetti{position:absolute;inset:0;z-index:26;pointer-events:none;overflow:hidden}
  #confetti i{position:absolute;top:-14px;width:8px;height:12px;animation:cfall 2.6s linear infinite}
  @keyframes cfall{to{transform:translateY(110vh) rotate(720deg)}}
  .bb.pas{background:#6b7aa8}.rl{font-size:13px}.fed{font-size:11px;margin-top:3px;color:#2a8a4a}
  .ico{display:inline-block;flex:none;vertical-align:middle;image-rendering:pixelated;background-repeat:no-repeat}
  .ico.emp{width:32px;height:32px;line-height:32px;text-align:center;font-size:22px;opacity:.45}
  .lvbox{max-height:92%;overflow:auto}.pm{position:relative}.bb.mag{background:#a24bd6}
  .fx{position:fixed;width:96px;height:96px;z-index:40;pointer-events:none;image-rendering:pixelated;background-repeat:no-repeat;background-size:3456px 1248px}
  @media (prefers-reduced-motion:reduce){#confetti i{animation:none}.hitfx,.lunge-r,.lunge-l,.healfx,.guardfx{animation:none}}
`;
document.head.appendChild(bst);

/* ---- niveles: estadísticas, XP y puntos (se guardan por teléfono) ---- */
function gearOf(c){                       // suma lo que da el equipo puesto
  const eq = (c && c.eq) || {}, g = {atk:0, mag:0, def:0, hp:0, mp:0, wand:null};
  Object.keys(eq).forEach(sl => {
    const it = ITEMS[eq[sl]]; if (!it) return;
    g.atk += it.atk||0; g.def += it.def||0; g.hp += it.hp||0; g.mp += it.mp||0;
    if (sl === "libro") g.mag += it.mag||0;
    if (sl === "arma" && it.cost) g.wand = it;
  });
  return g;
}
function baseStats(c){
  c = c || {};
  const g = gearOf(c), str = c.strB||0;
  const hp = PARTY_HP+UP.hp*(c.hpB||0)+g.hp, mp = BASE_MP+UP.mp*(c.mpB||0)+g.mp;
  return {lvl:c.lvl||1, xp:c.xp||0, pts:c.pts||0, hp, mp, df:Math.min(DEF_CAP, DEF_PCT*(c.dfB||0)+g.def),
          str, atkBonus:str*STR_DMG+g.atk,
          magLv:c.magLv||0, magXp:c.magXp||0, spellBonus:Math.round(WAND_SHARE*((g.wand ? g.wand.mag : 0)+g.mag)),
          wand:g.wand ? {name:g.wand.name, mag:g.wand.mag+g.mag, cost:g.wand.cost, elem:g.wand.elem} : null,
          hpNow:Math.min(hp, c.hp == null ? hp : c.hp), mpNow:Math.min(mp, c.mp == null ? mp : c.mp),   // vida y maná actuales
          coins:c.coins||0, inv:c.inv||{}, eq:c.eq||{}, hpPool:c.hpPool||0, mpPool:c.mpPool||0};
}
function makeLoot(b){                     // monedas (parejas; lo que sobra para quien hizo más daño) + objetos
  const o = order(b), n = o.length, L = LOOT[b.enemy] || {coins:[1,3]};
  const total = Math.max(n, Math.round(rnd(L.coins[0], L.coins[1]) * (0.6 + 0.4*n)));
  const rank = o.slice().sort((a,c) => (b.dmg[c]||0) - (b.dmg[a]||0));
  const base = Math.floor(total/n), rem = total - base*n, split = {}, items = [];
  rank.forEach((k,i) => { split[k] = base + (i < rem ? 1 : 0); });
  (L.items || []).forEach(d => { if (Math.random() < d.chance) { const p = POOLS[d.pool]; items.push(p[rnd(0, p.length-1)]); } });
  return {coins:total, split, items};
}
const myUpdate = fn => cref.child(myId).transaction(c => fn(c || {}));
function awardXp(){                       // al terminar: XP, monedas y guardar vida/maná (una sola vez por batalla)
  if (!B || (B.phase !== "won" && B.phase !== "lost") || !order(B).includes(role)) return;
  const won = B.phase === "won", bid = B.id, gain = won ? ENEMIES[B.enemy].xp : 0;
  const coins = won && B.loot ? (B.loot.split[role]||0) : 0, hpEnd = won ? Math.max(1, B.hp[role]) : 1, mpEnd = B.mp[role], casts = (B.ca||{})[role]||0;
  myUpdate(c => {
    if (c.lastBattle === bid) return;
    let lvl = c.lvl||1, xp = (c.xp||0)+gain, pts = c.pts||0;
    while (lvl < MAX_LVL && xp >= xpNeed(lvl)) { xp -= xpNeed(lvl); lvl++; pts++; }
    if (lvl >= MAX_LVL) xp = 0;
    c.lvl = lvl; c.xp = xp; c.pts = pts; c.lastBattle = bid;
    c.coins = (c.coins||0) + coins; c.hp = hpEnd; c.mp = mpEnd;
    if (casts && (c.lvl||1) >= MAGIC_LVL) {                  // cada hechizo lanzado sube el progreso de magia
      let mx = (c.magXp||0) + casts*MAG_GAIN, ml = c.magLv||0;
      while (ml < MAG_MAX && mx >= 100) { mx -= 100; ml++; }
      if (ml >= MAG_MAX) mx = 0;
      c.magLv = ml; c.magXp = mx;
    }
    return c;
  });
}
function spend(stat){                     // stat: hp | mp | df
  myUpdate(c => {
    if (!(c.pts > 0)) return;
    const s = baseStats(c);
    c.pts--; c[stat+"B"] = (c[stat+"B"]||0) + 1;
    if (stat === "hp") c.hp = s.hpNow + UP.hp;
    if (stat === "mp") c.mp = s.mpNow + UP.mp;
    return c;
  });
}
function useItem(id){
  const it = ITEMS[id];
  myUpdate(c => {
    const s = baseStats(c);
    if (!(s.inv[id] > 0)) return;
    if (it.eatHp || it.eatMp) {             // comida: se recupera poco a poco
      if (!((it.eatHp && s.hpNow < s.hp) || (it.eatMp && s.mpNow < s.mp))) return;
      c.inv = s.inv; c.inv[id]--;
      c.hpPool = Math.min(POOL_CAP, s.hpPool + (it.eatHp||0)); c.mpPool = Math.min(POOL_CAP, s.mpPool + (it.eatMp||0));
      return c;
    }
    if (!((it.hp && s.hpNow < s.hp) || (it.mp && s.mpNow < s.mp))) return;
    c.inv = s.inv; c.inv[id]--;
    if (it.hp) c.hp = Math.min(s.hp, s.hpNow + it.hp);
    if (it.mp) c.mp = Math.min(s.mp, s.mpNow + it.mp);
    return c;
  });
}
function regenTick(){
  myUpdate(c => {
    const s = baseStats(c); if (!s.hpPool && !s.mpPool) return;
    const dh = Math.min(REGEN_HP, s.hpPool), dm = Math.min(REGEN_MP, s.mpPool);
    c.hpPool = s.hpPool - dh; c.mpPool = s.mpPool - dm;
    c.hp = Math.min(s.hp, s.hpNow + dh); c.mp = Math.min(s.mp, s.mpNow + dm);
    return c;
  });
}
setInterval(() => { const c = CH[myId]; if (!B && c && ((c.hpPool||0) > 0 || (c.mpPool||0) > 0)) regenTick(); }, REGEN_EVERY);
const restNow = () => myUpdate(c => { const s = baseStats(c); if (s.coins < REST_COST) return; c.coins = s.coins - REST_COST; c.hp = s.hp; c.mp = s.mp; return c; });
const buyItem = id => myUpdate(c => { const s = baseStats(c); if (s.coins < ITEMS[id].price) return; c.coins = s.coins - ITEMS[id].price; c.inv = s.inv; c.inv[id] = (c.inv[id]||0) + 1; return c; });

function lvlPanel(){
  const c = baseStats(CH[myId]); if (!(c.pts > 0)) return "";
  return '<div class="acts"><div class="ask">✨ Tienes '+c.pts+' punto'+(c.pts>1?'s':'')+' para mejorar</div>'+
    '<button class="bb heal" data-up="hp">❤️ Vida<small>'+c.hp+' → '+(c.hp+UP.hp)+'</small></button>'+
    '<button class="bb guard" data-up="mp">🔷 Maná<small>'+c.mp+' → '+(c.mp+UP.mp)+'</small></button>'+
    '<button class="bb pas" data-up="df">🛡️ Defensa<small>-'+c.df+'% → -'+Math.min(DEF_CAP,c.df+DEF_PCT)+'%</small></button>'+
    '<button class="bb atk" data-up="str">💪 Fuerza<small>+'+c.str*STR_DMG+' → +'+(c.str+1)*STR_DMG+' daño</small></button></div>';
}
let invOpen = false, npcOpen = null, npcMsg = "", nearNpc = null;
const npcDef = id => { const me = P[role]; return me && (MAPS[me.m].npcs || []).find(n => n.id === id); };
function modal(id, html){
  let m = $(id);
  if (!html) { if (m) m.remove(); return; }
  if (!m) { m = document.createElement("div"); m.id = id; m.className = "mdl"; $("app").appendChild(m); }
  m.innerHTML = '<div class="lvbox">'+html+'</div>';
}
let eqOpen = false;
const SHEET16 = "spritesheet_16x16.png", ELEMNAME = {fire:"🔥 fuego", water:"💧 agua", green:"🍃 naturaleza", purple:"🌑 sombras"};
function ico(it, h){                      // dibujo de un objeto (de spritesheet_16x16.png o de su propio archivo)
  h = h || 32;
  if (it.ico) return '<span class="ico" style="width:'+h+'px;height:'+h+'px;background-image:url('+SHEET16+');background-size:'+(256*h/16)+'px '+(352*h/16)+'px;background-position:'+(-it.ico[0]*h)+'px '+(-it.ico[1]*h)+'px"></span>';
  return '<img src="'+it.img+'" style="height:'+h+'px;image-rendering:pixelated;vertical-align:middle">';
}
const statText = it => [it.atk && '⚔️+'+it.atk, it.mag && '✨ poder +'+Math.round(it.mag*WAND_SHARE), it.def && '🛡️+'+it.def+'%',
                        it.hp && '❤️+'+it.hp, it.mp && '🔷+'+it.mp].filter(Boolean).join(' ');
const itemRow = (id, it, extra, btn) => '<div class="row">'+ico(it,32)+'<span>'+it.name+extra+'<small>'+(it.slot ? statText(it) :
  (it.hp ? '+'+it.hp+' vida ' : '')+(it.mp ? '+'+it.mp+' maná' : '')+
  (it.eatHp||it.eatMp ? 'regenera poco a poco: '+(it.eatHp ? '+'+it.eatHp+' vida ' : '')+(it.eatMp ? '+'+it.eatMp+' maná' : '') : ''))+'</small></span>'+btn+'</div>';
const equipItem = id => myUpdate(c => {
  const it = ITEMS[id], inv = c.inv || {}; if (!it || !it.slot || !(inv[id] > 0)) return;
  c.eq = c.eq || {}; const old = c.eq[it.slot];
  inv[id]--; if (old) inv[old] = (inv[old]||0) + 1;
  c.eq[it.slot] = id; c.inv = inv; return c;
});
const unequip = sl => myUpdate(c => {
  const id = (c.eq || {})[sl]; if (!id) return;
  c.inv = c.inv || {}; c.inv[id] = (c.inv[id]||0) + 1; delete c.eq[sl]; return c;
});
function renderHud(){                     // barras de vida, maná y XP + mochila + equipo + ventanas
  const c = baseStats(CH[myId]);
  let st = $("stat");
  if (!st) { st = document.createElement("div"); st.id = "stat"; $("view").appendChild(st); }
  const mini = (cls, a, b2, txt) => '<div class="mb '+cls+'"><i style="width:'+pct(a,b2)+'%"></i><span>'+txt+'</span></div>';
  st.innerHTML = '<div class="stl"><b>Nv '+c.lvl+'</b><span>🪙 '+c.coins+'</span></div>'+
    mini("hpb", c.hpNow, c.hp, '❤️ '+c.hpNow+'/'+c.hp)+mini("mpb", c.mpNow, c.mp, '🔷 '+c.mpNow+'/'+c.mp)+
    mini("xpb", c.lvl < MAX_LVL ? c.xp : 1, c.lvl < MAX_LVL ? xpNeed(c.lvl) : 1, c.lvl < MAX_LVL ? '⭐ '+c.xp+'/'+xpNeed(c.lvl) : '⭐ MÁX')+
    (c.hpPool || c.mpPool ? '<div class="fed">🍖 regenerando…</div>' : '')+
    (fxMissing.length ? '<div class="fed" style="color:#c33">⚠️ Falta: '+fxMissing.join(", ")+'</div>' : '')+
    '<div class="stb"><button class="up" data-inv="1">🎒</button><button class="up" data-eq="1">🗡️</button>'+(c.pts > 0 ? '<button class="up" data-lvl="1">✨ '+c.pts+'</button>' : '')+'</div>';
  if (c.pts <= 0) lvlOpen = false;
  modal("lvlm", lvlOpen && !B ? lvlPanel()+'<div class="acts"><button class="bb back" data-closem="1">Cerrar</button></div>' : "");
  let ih = "";
  if (invOpen && !B) {
    ih = '<div class="ask">🎒 Mochila · 🪙 '+c.coins+'</div><div class="inv">';
    const ids = Object.keys(ITEMS).filter(id => c.inv[id] > 0 && (ITEMS[id].hp || ITEMS[id].mp || ITEMS[id].eatHp || ITEMS[id].eatMp));
    ids.forEach(id => { ih += itemRow(id, ITEMS[id], ' ×'+c.inv[id], '<button class="up" data-use="'+id+'">Usar</button>'); });
    if (!ids.length) ih += '<div class="row">Vacía. Compra pociones con el posadero 🍺</div>';
    ih += '</div><div class="acts"><button class="bb back" data-closem="1">Cerrar</button></div>';
  }
  modal("invm", ih);
  let eh = "";
  if (eqOpen && !B) {
    eh = '<div class="ask">🗡️ Equipo</div><div class="inv"><div class="row"><span>💪 Fuerza '+c.str+' (+'+c.str*STR_DMG+' daño) · ⚔️ Daño extra +'+c.atkBonus+
         ' · 🛡️ Defensa '+c.df+'%'+(c.lvl >= MAGIC_LVL ? ' · ✨ magia nv '+c.magLv+'/'+MAG_MAX+' (+'+Math.round(c.magLv*MAG_BONUS*100)+'% daño, '+c.magXp+'% al siguiente)' : '')+(c.spellBonus ? ' · poder de hechizos +'+c.spellBonus : '')+'</span></div>';
    EQSLOTS.forEach(sl => { const it = ITEMS[c.eq[sl.id]];
      eh += '<div class="row">'+(it ? ico(it,32) : '<span class="ico emp">'+sl.icon+'</span>')+'<span>'+sl.name+': '+(it ? it.name+'<small>'+statText(it)+'</small>' : '<small>vacío</small>')+'</span>'+
            (it ? '<button class="up" data-unequip="'+sl.id+'">Quitar</button>' : '')+'</div>'; });
    const own = Object.keys(ITEMS).filter(id => ITEMS[id].slot && c.inv[id] > 0);
    eh += '</div><div class="ask">Tus objetos</div><div class="inv">';
    own.forEach(id => { eh += itemRow(id, ITEMS[id], ' ×'+c.inv[id], '<button class="up" data-equip="'+id+'">Equipar</button>'); });
    if (!own.length) eh += '<div class="row">Todavía no tienes equipo. Los monstruos lo sueltan a veces.</div>';
    eh += '</div><div class="acts"><button class="bb back" data-closem="1">Cerrar</button></div>';
  }
  modal("eqm", eh);
  const n = npcOpen && !B ? npcDef(npcOpen) : null;
  let nh = "";
  if (n) {
    nh = '<div class="ask">'+n.name+'</div><div class="dlg" style="margin:6px 10px;min-height:0">'+(npcMsg || "¡Bienvenido a la taberna! ¿Qué se te ofrece?")+'</div><div class="inv">'+
      '<div class="row"><span>🛏️ Descansar<small>vida y maná al máximo</small></span><button class="up" data-rest="1">'+REST_COST+' 🪙</button></div>';
    SHOP.forEach(id => { nh += itemRow(id, ITEMS[id], '', '<button class="up" data-buy="'+id+'">'+ITEMS[id].price+' 🪙</button>'); });
    nh += '</div><div class="acts"><button class="bb back" data-closem="1">Adiós 👋</button></div>';
  }
  modal("npcm", nh);
}
setInterval(() => {                       // botón "Hablar" cuando hay un personaje cerca
  const me = P[role]; let near = null;
  if (me && !B) near = (MAPS[me.m].npcs || []).find(n => Math.abs(n.x-me.x)+Math.abs(n.y-me.y) <= 2) || null;
  let tb = $("talk");
  if (near && !npcOpen) {
    if (!tb) { tb = document.createElement("button"); tb.id = "talk"; tb.className = "up"; tb.dataset.talk = "1"; $("view").appendChild(tb); }
    tb.textContent = "💬 Hablar con "+near.name; nearNpc = near.id;
  } else if (tb) tb.remove();
}, 300);

/* ---- botín: cofre, confeti y reparto "necesito / codicia / paso" ---- */
let chestBid = "";
const rollLabel = {need:"🎲 Necesito", greed:"💰 Codicia", pass:"❌ Paso"};
function clearChest(){ ["chestfx","confetti"].forEach(id => { const x = $(id); if (x) x.remove(); }); chestBid = ""; }
function showChest(b){
  chestBid = b.id;
  const c = document.createElement("div"); c.id = "chestfx"; $("app").appendChild(c);
  if ((b.loot.items || []).length) {                  // cayó algo raro: confeti
    const cf = document.createElement("div"); cf.id = "confetti"; let s = "";
    for (let i = 0; i < 26; i++) s += '<i style="left:'+rnd(2,96)+'%;animation-delay:'+(rnd(0,15)/10)+'s;background:hsl('+rnd(0,360)+',90%,60%)"></i>';
    cf.innerHTML = s; $("app").appendChild(cf);
    setTimeout(() => { const x = $("confetti"); if (x) x.remove(); }, 4500);
  }
}
const lootPending = () => ((B.loot||{}).items || []).some((_, i) => !((B.loot.win||{})[i]));
function lootPanel(){
  const L = B.loot || {}, o = order(B);
  return (L.items || []).map((id, i) => {
    const it = ITEMS[id], rolls = (L.rolls||{})[i] || {}, win = (L.win||{})[i], mine = rolls[role];
    let h = '<div class="acts"><div class="ask">'+ico(it,32)+' ¡Cayó '+it.name+'!</div>';
    if (win) h += '<div class="ask">'+(win === "none" ? "Nadie la quiso" : "🏆 "+nameOf(win)+" se la lleva")+'</div><div class="ask rl">'+
                  o.map(k => nameOf(k).replace("Jugador ","J")+': '+rollLabel[rolls[k].c].slice(3)+(rolls[k].c === "pass" ? '' : ' '+rolls[k].r)).join(' · ')+'</div>';
    else if (!mine) ["need","greed","pass"].forEach(ch => { h += '<button class="bb '+(ch==="need"?'atk':ch==="greed"?'guard':'pas')+'" data-roll="'+i+'|'+ch+'">'+rollLabel[ch]+'</button>'; });
    else h += '<div class="ask">Elegiste '+rollLabel[mine.c]+' · esperando a los demás…</div>';
    return h+'</div>';
  }).join("");
}
function lootRoll(i, choice){             // necesito le gana a codicia; gana el número más alto (1-100)
  bref.transaction(b => {
    if (!b || b.phase !== "won" || !b.loot || !b.loot.items || !order(b).includes(role)) return;
    const L = b.loot; L.rolls = L.rolls || {}; L.rolls[i] = L.rolls[i] || {}; L.win = L.win || {};
    if (L.rolls[i][role] || L.win[i]) return;
    L.rolls[i][role] = {c:choice, r:choice === "pass" ? 0 : rnd(1,100)};
    const o = order(b);
    if (o.every(k => L.rolls[i][k])) {
      let best = null;
      ["need","greed"].some(kind => { o.forEach(k => { const x = L.rolls[i][k]; if (x.c === kind && (best === null || x.r > L.rolls[i][best].r)) best = k; }); return best !== null; });
      L.win[i] = best || "none";
    }
    return b;
  });
}
function awardLoot(){                     // el ganador guarda el objeto en su mochila (una sola vez)
  if (!B || B.phase !== "won" || !B.loot || !B.loot.items || !B.loot.win) return;
  const L = B.loot, bid = B.id;
  Object.keys(L.win).forEach(i => {
    if (L.win[i] !== role) return;
    myUpdate(c => {
      const got = c.lootBid === bid ? (c.lootIdx || []) : [];
      if (got.includes(+i)) return;
      c.lootBid = bid; c.lootIdx = got.concat(+i);
      c.inv = c.inv || {}; const id = L.items[i]; c.inv[id] = (c.inv[id]||0) + 1;
      return c;
    });
  });
}

const fxTarget = n => $(n === "enemy" ? "b-enemy" : "b-"+n);
function spawnFx(target, el, k){          // efecto (fuego, agua, naturaleza, sombras) sobre un personaje; sobrevive a que se redibuje la pantalla
  const a = FXA[k] || FXA.hit, sh = FXSHEETS[el]; if (!target || !sh) return;
  const r = target.getBoundingClientRect(), s = 6, f = document.createElement("div"); f.className = "fx";
  f.style.cssText = 'left:'+Math.round(r.left+r.width/2-48)+'px;top:'+Math.round(r.top+r.height*0.4-48)+'px;background-image:url('+sh+')';
  let i = 0; const show = () => { f.style.backgroundPosition = (-(a.x+i)*16*s)+"px "+(-a.y*16*s)+"px"; };
  show(); document.body.appendChild(f);
  const t = setInterval(() => { if (++i >= a.n) { clearInterval(t); setTimeout(() => f.remove(), 120); } else show(); }, 110);
}
function shakeFx(f){                      // sacudón / salto del último golpe
  const a = fxTarget(f.src), t = fxTarget(f.target);
  if (f.kind === "atk") { if (a) a.classList.add(f.src === "enemy" ? "lunge-l" : "lunge-r"); if (t) t.classList.add("hitfx"); }
  else if (f.kind === "heal" && t) t.classList.add("healfx");
  else if (f.kind === "guard" && t) t.classList.add("guardfx");
  if (f.kind === "mag" && t) t.classList.add("hitfx");
  if (f.target === "all") order(B).forEach(k => { const x = fxTarget(k); if (x) x.classList.add("hitfx"); });
}

/* ---- empezar una batalla (todos los jugadores entran) ---- */
function maybeEncounter(mid){ if (!B && Math.random() < ENCOUNTER) startBattle(mid); }
function startBattle(mid){
  const party = SLOTS.filter(k => PL[k]);
  const pool = [], allowed = (MAPS[mid] && MAPS[mid].enemies) || Object.keys(ENEMIES);     // cada mapa tiene su lista
  allowed.forEach(k => { for (let i=0;i<ENEMIES[k].weight;i++) pool.push(k); });
  const ek = pool[rnd(0, pool.length-1)], e = ENEMIES[ek];
  const emax = Math.round(e.hp * (0.6 + 0.4*party.length));
  const hp = {}, hpm = {}, mp = {}, mpm = {}, df = {}, lv = {}, guard = {}, dmg = {}, ab = {}, mg = {}, ml = {}, ca = {};
  party.forEach(k => { const s = baseStats(CH[PL[k].id]);
    hpm[k] = s.hp; hp[k] = Math.max(1, s.hpNow); mpm[k] = s.mp; mp[k] = s.mpNow; df[k] = s.df; lv[k] = s.lvl; guard[k] = false; dmg[k] = 0;
    ab[k] = s.atkBonus; mg[k] = s.spellBonus; ml[k] = s.magLv; ca[k] = 0; });
  bref.transaction(b => {
    if (b) return;                                   // ya hay una batalla
    return {id:Date.now()+"", phase:"fight", enemy:ek, ehp:emax, emax, party:party.join(","), hp, hpm, mp, mpm, df, lv, guard, dmg, ab, mg, ml, ca,
            turn:party[0], log:"¡Apareció "+e.name+"!", fx:{n:1, src:"", target:"", kind:"none", el:"", k:"", tk:""}};
  });
}

/* ---- acciones de los jugadores ---- */
function act(kind, target){
  bref.transaction(b => {
    if (!b || b.phase !== "fight" || b.turn !== role) return;
    const me = role, e = ENEMIES[b.enemy], nm = nameOf(me);
    let log, tgt = "enemy", el = "", k = "";
    b.guard[me] = false;
    if (kind === "atk") {                          // golpe físico: base + Fuerza + arma
      const d = rnd(ATK[0], ATK[1]) + ((b.ab||{})[me]||0); b.ehp = Math.max(0, b.ehp - d); b.dmg[me] = (b.dmg[me]||0) + d;
      log = nm+" ataca a "+e.name+": "+d+" de daño.";
    } else if (kind === "spell") {                 // target = "tipo:elemento", ej. "dot:fire"
      const parts = String(target).split(":"), sp = SPELLS.find(x => x.id === parts[0]), elem = parts[1];
      if (!sp || !ELEMNAME[elem] || b.lv[me] < sp.lvl || b.mp[me] < sp.cost) return;
      b.mp[me] -= sp.cost; b.ca[me] = (b.ca[me]||0) + 1;
      const rs = e.res && e.res[elem] != null ? e.res[elem] : 1;        // resistencia del monstruo a ese elemento
      const pw = (sp.pow + ((b.mg||{})[me]||0)) * (1 + MAG_BONUS*((b.ml||{})[me]||0));
      const d = Math.max(1, Math.round(rnd(Math.round(pw*0.85), Math.round(pw*1.15)) * rs));
      const note = rs < 1 ? " ¡Lo resiste!" : rs > 1 ? " ¡Es débil a este elemento!" : "";
      if (sp.id === "dot") { b.dot = {d, t:sp.turns, src:me, el:elem}; log = nm+" lanza "+sp.names[elem]+": "+e.name+" sufrirá "+d+" de daño durante "+sp.turns+" turnos."+note; }
      else { b.ehp = Math.max(0, b.ehp - d); b.dmg[me] = (b.dmg[me]||0) + d; log = nm+" lanza "+sp.names[elem]+": "+d+(sp.id === "aoe" ? " de daño en área." : " de daño mágico.")+note; }
      el = elem; k = sp.k;
    } else if (kind === "heal") {
      if (b.hp[target] === undefined || b.mp[me] < HEAL_COST) return;
      b.mp[me] -= HEAL_COST;
      const before = b.hp[target]; b.hp[target] = Math.min(b.hpm[target], before + rnd(HEAL[0], HEAL[1])); tgt = target;
      log = before <= 0 ? nm+" revive a "+nameOf(target)+"!" : (target === me ? nm+" se cura" : nm+" cura a "+nameOf(target))+": +"+(b.hp[target]-before)+" PS.";
    } else if (kind === "guard") {
      b.guard[me] = true; b.mp[me] = Math.min(b.mpm[me], b.mp[me] + GUARD_MP); tgt = me;
      log = nm+" se defiende y recupera maná.";
    } else return;
    if (b.ehp <= 0) { b.phase = "won"; log += " ¡"+e.name+" fue derrotado!"; b.loot = makeLoot(b); }
    else b.turn = nextTurn(b, me);
    b.log = log; b.fx = {n:b.fx.n+1, src:me, target:tgt, kind:kind === "spell" ? "mag" : kind, el, k, tk:""};
    return b;
  });
}
function enemyAct(){                      // cada turno: ataque normal, o (a veces) su ataque especial
  bref.transaction(b => {
    if (!b || b.phase !== "fight" || b.turn !== "enemy") return;
    const e = ENEMIES[b.enemy], o = order(b), alive = o.filter(k => b.hp[k] > 0), sh = k => nameOf(k).replace("Jugador ","J");
    const hit = (t, mult) => {
      let d = Math.max(1, Math.round(rnd(e.atk[0], e.atk[1]) * mult * (100 - (b.df[t]||0)) / 100));
      if (b.guard[t]) { d = Math.max(1, Math.round(d/2)); b.guard[t] = false; }
      b.hp[t] = Math.max(0, b.hp[t] - d); return d;
    };
    let pre = "", tk = "";
    if (b.dot && b.dot.t > 0) {                    // daño con el tiempo (quemadura, veneno...)
      const dd = Math.min(b.dot.d, b.ehp); b.ehp -= dd; b.dmg[b.dot.src] = (b.dmg[b.dot.src]||0) + dd; b.dot.t--; tk = b.dot.el;
      pre = e.name+" sufre "+dd+" de daño continuo. ";
      if (b.dot.t <= 0) delete b.dot;
      if (b.ehp <= 0) {
        b.phase = "won"; b.loot = makeLoot(b); b.log = pre+"¡"+e.name+" fue derrotado!";
        b.fx = {n:b.fx.n+1, src:"enemy", target:"none", kind:"none", el:"", k:"", tk}; return b;
      }
    }
    let log, target, el = "", k = "";
    if (e.sp && Math.random() < SPECIAL_CHANCE) {
      const sp = e.sp; el = sp.el; k = sp.k;
      if (sp.type === "aoe") { target = "all"; log = e.name+" usa "+sp.name+"! "+alive.map(t => sh(t)+" −"+hit(t, sp.mult)).join(", ")+"."; }
      else {
        const t = alive[rnd(0, alive.length-1)], d = hit(t, sp.mult); target = t;
        log = e.name+" usa "+sp.name+" contra "+nameOf(t)+": "+d+" de daño.";
        if (sp.type === "drain") { const h2 = Math.round(d/2); b.ehp = Math.min(b.emax, b.ehp + h2); log += " ¡Recupera "+h2+" de vida!"; }
      }
    } else {
      const t = alive[rnd(0, alive.length-1)], g = b.guard[t], d = hit(t, 1); target = t; el = e.sp ? e.sp.el : ""; k = "hit";
      log = e.name+" ataca a "+nameOf(t)+": "+d+" de daño."+(g ? " ¡Bloqueó parte del golpe!" : "");
    }
    if (o.every(x => b.hp[x] <= 0)) { b.phase = "lost"; log += " ¡Todo el grupo cayó!"; }
    else b.turn = nextTurn(b, "enemy");
    b.log = pre + log; b.fx = {n:b.fx.n+1, src:"enemy", target, kind:"atk", el, k, tk};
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
  if (!B) { if (el) el.remove(); picking = false; lastBid = ""; lastSig = ""; clearChest(); return; }
  if (!el) { el = document.createElement("div"); el.id = "battle"; $("app").appendChild(el); held = null; }
  const e = ENEMIES[B.enemy], party = order(B), inParty = party.includes(role);
  const myTurn = inParty && B.phase === "fight" && B.turn === role;
  if (!myTurn) picking = casting = false;
  const sig = JSON.stringify([B, picking, casting, CH[myId], role]);        // si nada cambió, no se redibuja
  if (sig === lastSig) return;
  lastSig = sig;
  const me = baseStats(CH[myId]);
  if (B.phase === "won" && B.loot && chestBid !== B.id) showChest(B);
  let h = '<div class="bf"><div class="einfo"><b>'+e.name+'</b>'+bar(B.ehp,B.emax)+'<small>'+B.ehp+' / '+B.emax+'</small>'+(B.dot && B.dot.t > 0 ? '<small> '+ELEMNAME[B.dot.el].slice(0,2)+'×'+B.dot.t+'</small>' : '')+'</div>';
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
  if (B.phase === "won") h += '<div class="res" style="align-items:flex-start;padding-top:104px">¡Victoria! 🎉'+(inParty && B.loot ? '<small>+'+e.xp+' XP · '+(me.lvl > B.lv[role] ? '¡Subiste al nivel '+me.lvl+'! ⭐' : 'Nv '+me.lvl)+'</small><small>🪙 +'+B.loot.split[role]+' monedas (botín: '+B.loot.coins+')</small>' : '')+'</div>';
  else if (B.phase === "lost") h += '<div class="res">Derrota…<small>Despiertas con 1 de vida 😵</small></div>';
  const who = B.turn === "enemy" ? e.name : nameOf(B.turn);
  h += '</div><div class="dlg">'+B.log+(B.phase==="fight" ? '<span class="tt'+(myTurn?' mine':'')+'">'+
       (myTurn ? "¡Tu turno! Elige una acción" : !inParty ? "Mirando la batalla 👀" : "Turno de "+who+"…")+'</span>' : '')+'</div>';
  if (B.phase !== "fight") h += (B.phase === "won" && inParty ? lootPanel()+lvlPanel() : '')+'<div class="acts"><button class="bb go" data-end="1"'+(B.phase === "won" && inParty && lootPending() ? ' disabled' : '')+'>Continuar</button></div>';
  else if (casting && myTurn) {
    const ml = (B.ml||{})[role]||0, mg = (B.mg||{})[role]||0, sp = SPELLS.find(x => x.id === casting);
    const pwr = s => Math.round((s.pow+mg)*(1+MAG_BONUS*ml)), cls = {fire:"atk", water:"guard", green:"heal", purple:"mag"};
    h += '<div class="acts"><div class="ask">✨ Magia · nivel '+ml+'/'+MAG_MAX+' (+'+Math.round(ml*MAG_BONUS*100)+'% daño)</div>';
    if (!sp) SPELLS.forEach(s => {                 // paso 1: tipo de hechizo
      const ok = B.lv[role] >= s.lvl;
      h += '<button class="bb mag" data-spell="'+s.id+'"'+(ok ? '' : ' disabled')+'>'+(ok ? s.title+'<small>'+s.info+' · −'+s.cost+' 🔷</small>' : '🔒 Nivel '+s.lvl+'<small>'+s.title+'</small>')+'</button>';
    });
    else {                                          // paso 2: elemento
      h += '<div class="ask">'+sp.title+' · elige el elemento</div>';
      Object.keys(ELEMNAME).forEach(el => { h += '<button class="bb '+cls[el]+'" data-spell="'+sp.id+':'+el+'"'+(B.mp[role] >= sp.cost ? '' : ' disabled')+'>'+sp.names[el]+
        '<small>'+(sp.turns ? pwr(sp)+' ×'+sp.turns+' turnos' : pwr(sp)+' de daño')+' · −'+sp.cost+' 🔷</small></button>'; });
    }
    h += '<button class="bb back" data-back="1">⬅️ Volver</button></div>';
  } else if (picking && myTurn) {
    h += '<div class="acts"><div class="ask">¿A quién curar? 💚 (−'+HEAL_COST+' 🔷)</div>';
    party.forEach(k => { h += '<button class="bb heal" data-heal="'+k+'">'+nameOf(k)+'<small>'+B.hp[k]+' / '+B.hpm[k]+'</small></button>'; });
    h += '<button class="bb back" data-back="1">⬅️ Volver</button></div>';
  } else {
    const d = myTurn ? '' : ' disabled', dm = myTurn && B.mp[role] >= HEAL_COST ? '' : ' disabled';
    const ab = (B.ab||{})[role]||0, hasMagic = B.lv[role] >= MAGIC_LVL;
    h += '<div class="acts"><button class="bb atk" data-act="atk"'+d+'>⚔️ Atacar<small>'+(ATK[0]+ab)+'–'+(ATK[1]+ab)+' de daño</small></button>'+
         (hasMagic ? '<button class="bb mag" data-act="casting"'+d+'>✨ Magia<small>nivel '+((B.ml||{})[role]||0)+'/'+MAG_MAX+' · 4 elementos</small></button>' : '')+
         '<button class="bb heal" data-act="heal"'+dm+'>💚 Curar<small>−'+HEAL_COST+' 🔷 · a un amigo</small></button>'+
         '<button class="bb guard" data-act="guard"'+d+'>🛡️ Defender<small>mitad de daño · +'+GUARD_MP+' 🔷</small></button></div>';
  }
  h += '<div class="bfoot"><a data-quit="1">Salir de la batalla</a></div>';
  el.innerHTML = h;
  animateBattle();

  /* efectos del último golpe (no en la primera pantalla de la batalla) */
  if (lastBid !== B.id) { lastBid = B.id; lastFxN = B.fx.n; lastFxPlay = null; }
  else if (B.fx.n !== lastFxN) {
    lastFxN = B.fx.n; lastFxPlay = {f:B.fx, t:Date.now()}; shakeFx(B.fx);
    if (B.fx.el) (B.fx.target === "all" ? order(B) : [B.fx.target]).forEach(k => spawnFx(fxTarget(k), B.fx.el, B.fx.k));
    if (B.fx.tk) spawnFx(fxTarget("enemy"), B.fx.tk, "swirl");
  } else if (lastFxPlay && Date.now() - lastFxPlay.t < 500) shakeFx(lastFxPlay.f);     // la pantalla se redibujó: repite el sacudón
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
  const t = ev.target.closest("[data-act],[data-heal],[data-back],[data-end],[data-quit],[data-up],[data-lvl],[data-close],[data-inv],[data-use],[data-talk],[data-rest],[data-buy],[data-closem],[data-roll],[data-eq],[data-equip],[data-unequip],[data-spell]");
  if (!t) return;
  const d = t.dataset;
  if (d.up) { spend(d.up); return; }
  if (d.lvl) { lvlOpen = true; renderHud(); return; }
  if (d.inv) { invOpen = true; renderHud(); return; }
  if (d.use) { useItem(d.use); return; }
  if (d.talk) { npcOpen = nearNpc; npcWave = nearNpc; npcMsg = ""; renderHud(); return; }
  if (d.eq) { eqOpen = true; renderHud(); return; }
  if (d.equip) { equipItem(d.equip); return; }
  if (d.unequip) { unequip(d.unequip); return; }
  if (d.closem || d.close) { lvlOpen = invOpen = eqOpen = false; npcOpen = npcWave = null; npcMsg = ""; renderHud(); return; }
  if (d.rest) {
    const s = baseStats(CH[myId]);
    if (s.hpNow >= s.hp && s.mpNow >= s.mp) { npcMsg = "¡Ya estás al máximo! 😄"; renderHud(); return; }
    restNow().then(r => { npcMsg = r.committed ? "¡Descansaste! Vida y maná al máximo 💤" : "No te alcanzan las monedas 🪙"; renderHud(); });
    return;
  }
  if (d.buy) { buyItem(d.buy).then(r => { npcMsg = r.committed ? "¡Gracias por tu compra!" : "No te alcanzan las monedas 🪙"; renderHud(); }); return; }
  if (!B) return;
  if (d.roll) { const p = d.roll.split("|"); lootRoll(+p[0], p[1]); return; }
  if (d.act === "heal") { picking = true; renderBattle(); }
  else if (d.act === "casting") { casting = "menu"; renderBattle(); }
  else if (d.spell) { if (d.spell.indexOf(":") > 0) { casting = false; act("spell", d.spell); } else { casting = d.spell; renderBattle(); } }
  else if (d.act) act(d.act);
  else if (d.heal) { picking = false; act("heal", d.heal); }
  else if (d.back) { if (casting && casting !== "menu") casting = "menu"; else picking = casting = false; renderBattle(); }
  else if (d.end) endBattle();
  else if (d.quit && confirm("¿Salir de la batalla para todos?")) endBattle();
});

/* ---- escuchar la batalla en la base de datos ---- */
bref.on("value", snap => { B = snap.val(); renderBattle(); scheduleEnemy(); awardXp(); awardLoot(); renderHud(); });
cref.on("value", snap => { CH = snap.val() || {}; renderHud(); if (B) renderBattle(); });

/* ---- número de versión (se ve abajo en el mapa) ---- */
$("reset").insertAdjacentHTML("afterend", ' <span style="opacity:.5;font-size:12px">· v'+BATALLA_VERSION+'</span>');
