/* ============================================================
   MAPAS — aquí editas TODOS los mapas del juego (explorar.html no se toca).
   1) SHEETS: las imágenes     2) SPR: dibujos recortados de las imágenes
   3) TILES: qué es cada letra 4) MAPS: los mapas (cada uno es una lista de filas)
   Para agregar un mapa: copia uno de MAPS, cámbiale el nombre y conéctalo con "warps".
   ============================================================ */
const SHEETS = {
  woods:"free_pixel_16_woods.png",   suelo:"ground_tileset.png",       casa:"interior_farm_tileset.png",
  paredes:"interior_walls_16x32.png", agua:"water_tileset_animated.png",
  pasto1:"tall_grass_a.png", pasto2:"tall_grass_b.png",
  arbusto:"bush_green.png", redondo:"bush_round.png", flores:"bush_flowers_yellow.png",
  posadero:"innkeeper_idle.png", posaderoSaludo:"innkeeper_wave.png"
};
const S = (sh,col,row) => [col*16, row*16, sh];      // un cuadro de 16x16: columna y fila dentro de la imagen

/* sh = imagen   x,y = esquina en la imagen   w,h = tamaño (en píxeles) */
const SPR = {
  tree:{sh:"woods",x:275,y:92,w:28,h:36},  pine:{sh:"woods",x:308,y:97,w:25,h:31},  bigtree:{sh:"woods",x:275,y:10,w:59,h:70},
  rock:{sh:"woods",x:224,y:36,w:16,h:12},  stump:{sh:"woods",x:231,y:80,w:19,h:16}, mushrooms:{sh:"woods",x:228,y:70,w:10,h:9},
  flowersY:{sh:"woods",x:81,y:84,w:14,h:10}, flowersP:{sh:"woods",x:97,y:84,w:14,h:10},
  pasto1:{sh:"pasto1",x:0,y:0,w:16,h:14},  pasto2:{sh:"pasto2",x:0,y:0,w:16,h:14},
  arbusto:{sh:"arbusto",x:0,y:0,w:20,h:16}, redondo:{sh:"redondo",x:0,y:0,w:16,h:14}, florAm:{sh:"flores",x:0,y:0,w:22,h:16},
  w0:{sh:"paredes",x:0,y:0,w:16,h:32},  w1:{sh:"paredes",x:16,y:0,w:16,h:32}, w2:{sh:"paredes",x:32,y:0,w:16,h:32},
  w3:{sh:"paredes",x:48,y:0,w:16,h:32}, w4:{sh:"paredes",x:64,y:0,w:16,h:32}
};

/* Cada letra del mapa es uno de estos tiles:
   grounds = piso (varios = se mezclan)   deco = dibujo plano encima   obj = dibujo parado (árboles...)
   wall = pared alta (interiores)   door = dibuja una puerta   water = agua animada
   solid:true = no se puede pasar   grass:true = zona de monstruos   emoji = respaldo si falta la imagen */
const GR = {color:"#3f8f3f", grounds:[S("suelo",0,0),S("suelo",1,0),S("suelo",0,0),S("suelo",1,0),S("suelo",0,0),S("suelo",1,0),S("suelo",0,0),S("suelo",1,0),S("suelo",2,0),S("suelo",3,0)]};
const TILES = {
  /* --- afuera --- */
  ".": {...GR},                                                      // pasto
  "f": {...GR, deco:"flowersY", emoji:"🌼"},                         // flores amarillas
  "F": {...GR, deco:"flowersP", emoji:"🌸"},                         // flores rosas
  "g": {...GR, deco:["pasto1","pasto2"], grass:true, emoji:"🌾"},    // pasto alto (monstruos)
  "m": {...GR, deco:"mushrooms", emoji:"🍄"},                        // hongos
  "T": {...GR, obj:"tree", solid:true, emoji:"🌲"},                  // árbol
  "P": {...GR, obj:"pine", solid:true, emoji:"🌲"},                  // pino
  "B": {...GR, obj:"bigtree", solid:true, emoji:"🌳"},               // árbol gigante
  "r": {...GR, obj:"rock", solid:true, emoji:"🪨"},                  // roca
  "s": {...GR, obj:"stump", solid:true, emoji:"🪵"},                 // tronco
  "u": {...GR, obj:"arbusto", solid:true, emoji:"🌿"},               // arbusto verde
  "o": {...GR, obj:"redondo", solid:true, emoji:"🌿"},               // arbusto redondo
  "y": {...GR, obj:"florAm", solid:true, emoji:"🌼"},                // arbusto con flores
  "H": {...GR, solid:true, emoji:"🏠"},                              // casa (dibujo provisional)
  "E": {color:"#9b6b43", grounds:[S("suelo",4,0)], door:true},       // puerta de una casa (conéctala con un warp)
  "=": {color:"#9b6b43", grounds:[S("suelo",4,0),S("suelo",5,0),S("suelo",6,0),S("suelo",7,0)]},   // camino de tierra
  "a": {color:"#d9bf86", grounds:[S("suelo",11,0)]},                 // arena
  "c": {color:"#8a8fa0", grounds:[S("suelo",8,0),S("suelo",9,0),S("suelo",10,0)]},   // piedra
  "p": {color:"#8a5a3a", grounds:[S("suelo",14,4),S("suelo",15,4)]}, // tablas de madera
  "K": {color:"#40404f", grounds:[S("suelo",9,4),S("suelo",10,4),S("suelo",11,4),S("suelo",12,4)], solid:true},   // muro de roca
  "~": {color:"#2a5a9a", grounds:[S("agua",0,0)], water:true, solid:true},   // agua (animada)
  /* --- adentro --- */
  "x": {color:"#14111c", solid:true},                                // vacío negro
  "i": {color:"#8a5a3a", grounds:[S("casa",0,0),S("casa",1,0),S("casa",2,0)]},   // piso de madera
  "I": {color:"#6b4428", grounds:[S("casa",3,0),S("casa",4,0)]},     // piso de madera oscuro
  "k": {color:"#8a8fa0", grounds:[S("casa",5,0),S("casa",6,0)]},     // piso de piedra
  "D": {color:"#8a5a3a", grounds:[S("casa",0,0)], door:true},        // puerta (salida)
  "W": {color:"#d9cdbd", wall:"w0", solid:true},                     // pared lisa
  "V": {color:"#7a6070", wall:"w1", solid:true},                     // papel tapiz
  "R": {color:"#b5603c", wall:"w2", solid:true},                     // pared de ladrillo
  "N": {color:"#d9cdbd", wall:"w3", solid:true},                     // pared con ventana
  "J": {color:"#d9cdbd", wall:"w4", solid:true},                     // pared con repisa
  /* --- taberna --- */
  "z": {color:"#6b4428", grounds:[S("casa",3,0),S("casa",4,0)], fog:true, grass:true},   // NIEBLA (aquí aparecen monstruos)
  "q": {color:"#8a5a3a", grounds:[S("casa",0,0),S("casa",1,0),S("casa",2,0)], solid:true, emoji:"🍺"},       // barra
  "t": {color:"#8a5a3a", grounds:[S("casa",0,0),S("casa",1,0),S("casa",2,0)], solid:true, emoji:"🍽️"},      // mesa
  "h": {color:"#8a5a3a", grounds:[S("casa",0,0),S("casa",1,0),S("casa",2,0)], solid:true, emoji:"🪑"},       // silla
  "b": {color:"#8a5a3a", grounds:[S("casa",0,0),S("casa",1,0),S("casa",2,0)], solid:true, emoji:"🛢️"}       // barril
};

/* ---- los mapas ----  spawn = dónde aparecen los jugadores (solo el mapa inicial)
   warps = puertas: al pisar el cuadro (x,y) apareces en el mapa "to", cuadro (tx,ty)  */
const START_MAP = "exterior";
const MAPS = {
  exterior: {
    bg:"#3f8f3f", spawn:[[3,3],[4,3],[3,4]],
    warps:[{x:5, y:4, to:"casa", tx:5, ty:7}, {x:8, y:4, to:"taberna", tx:10, ty:16}],
    enemies:["rata","murcielago","slime","cangrejo","lobo","goblin","troll"],   // monstruos de este mapa
    rows:[
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "T...........=T...f......................................T",
      "T........T..=..........f...............................TT",
      "T....H.fH...=....Hf.H.T.................................T",
      "T....E..E...=f....T.....f...............................T",
      "T.......f...=.T....f....................................T",
      "T=====================================================..T",
      "T.....T..f..=.......f..T................................T",
      "T.T.f.......=.ggggggggggg.f.............................T",
      "T.........f.=.ggggggggggg...............................T",
      "T..~~~~~~~.T=.ggggggggggg...............................T",
      "T..~~~~~~~.f=.ggggggggggg...............................T",
      "T..~~~~~~~..=.ggggggggggg...............................T",
      "Tf.~~~~~~~..=.ggggggggggg...............................T",
      "T..~~~~~~~..=.ggggggggggg...............................T",
      "T.f~~~~~~~..=fgggggggggggT..............................T",
      "T..~~~~~~~..=......f.T..................................T",
      "T..f........=.f..T.......f..............................T",
      "T........f..=T......f...................................T",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT"
    ]
  },
  casa: {
    bg:"#14111c",
    warps:[{x:5, y:8, to:"exterior", tx:5, ty:5}],
    rows:[
      "xxxxxxxxxxxx",
      "xWWNWWVVJWWx",
      "xiiiiiiiiiix",
      "xiiiiiiiiiix",
      "xiiIIIIiiiix",
      "xiiIIIIiiiix",
      "xiiiiiiiiiix",
      "xiiiiiiiiiix",
      "xxxxxDxxxxxx"
    ]
  },
  taberna: {
    bg:"#14111c",
    warps:[{x:10, y:17, to:"exterior", tx:8, ty:5}],
    enemies:["rata","esqueleto","zombi","fantasma"],   // monstruos de la niebla
    /* personajes: idle/wave = imágenes   cw,ch = tamaño del cuadro   frames = cuadros   feet = fila de los pies */
    npcs:[{id:"posadero", name:"Posadero", x:6, y:2, face:"d", idle:"posadero", wave:"posaderoSaludo", cw:24, ch:32, frames:4, feet:30}],
    rows:[
      "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "xWWNWWJJWWNWWVVVWNWWWxRRRRRRRx",
      "xiibibibiiiiiiiiiiiiixbzzzzzbx",
      "xiiqqqqqqqiiiiiiiiiiixzzzzzzzx",
      "xiiiiiiiiiiiiiiiiitiixzzzzzzzx",
      "xiiiiiiiiiiiiiiiiiiiixzzzzzzzx",
      "xbiiiiiiIIIIIIiiiiiiixzzzzzzzx",
      "xbiiiiiiIIIIIIiiiiiiixzzzzzzzx",
      "xiihthiiIIIIIIihthiiiizzzzzzzx",
      "xiiiiiiiIIIIIIiiiiiiiizzzzzzzx",
      "xiiiiiiiIIIIIIiiiiiiiizzzzzzzx",
      "xiiiiiiiIIIIIIiiiiiiixzzzzzzzx",
      "xiihthiiiiiiiiihthiiixzzzzzzzx",
      "xiiiiiihthihthiiiiiiixzzzzzzzx",
      "xiiiiiiiiiiiiiiiiiiiixzzzzzzzx",
      "xiiiiiiiiiiiiiiiiiiiixzzzzzzzx",
      "xiiiiiiiiiiiiiiiiiiiixbzzzzzbx",
      "xxxxxxxxxxDxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
    ]
  }
};
