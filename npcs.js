/* ============================================================
 * КОШАЧЬЯ СЕМЕЙКА 2: НОВОГОДНЯЯ СУЕТА — npcs.js (файл №3)
 * Нужны глобальные window.THREE (r128 и новее) и window.GAME.
 *
 * API:
 *   initNPCs()            создать всех персонажей
 *   updateNPCs(dt)        вызывать каждый кадр (dt в секундах)
 *   spawnSecretFather()   Отец (сам появится в 30-й миссии)
 *   talkToNearestNPC()    для своей кнопки разговора (E уже подключена)
 *   attackNPCs(dmg)       удар Тёмки по врагам рядом
 *
 * Что ожидается от GAME (всё, кроме scene и player, необязательно):
 *   rooms   { kitchen:{x,z,w,d,y}, ... } (x,z — центр) либо {minX,maxX,minZ,maxZ}
 *   doors   [{a:'kitchen', b:'hallway', x, z}] — чтобы не ходить сквозь стены
 *   props   { sofa, table, bed, radiator, aviary, bowl, birch } — свои объекты мебели
 *   showDialogue(имя, текст, [{text, action}]), closeDialogue(), showSubtitle(текст)
 *   currentMission / completedMissions, stealth, feast, paused
 *   damagePlayer(урон, npc), findPath(from, to)
 * ============================================================ */
(function () {
  'use strict';

  var T, G;
  var list = [], byId = {};
  var extras = [];               // всё, что добавлено в сцену (для перезапуска)
  var mats = {};
  var S = null;                  // общее состояние
  var anchors = {};
  var listenersReady = false;

  /* ---------- КОМНАТЫ ---------- */
  var DEF = {
    kitchen: { x: -6, z: -4, w: 5, d: 5 },
    boiler: { x: -11, z: -4, w: 4, d: 4 },
    hallway: { x: -1, z: -4, w: 4.6, d: 5 },
    living: { x: -6, z: 2, w: 5, d: 6 },
    corridor: { x: -1, z: 2, w: 4, d: 6 },
    hall: { x: 5, z: 2, w: 7, d: 7 },
    grandmaBedroom: { x: 5, z: -4.5, w: 6, d: 5 },
    irinaRoom: { x: -1, z: 8, w: 5, d: 5 },
    veranda: { x: -11, z: 2, w: 4, d: 5 },
    yard: { x: -3, z: 16, w: 14, d: 9 },
    aviary: { x: -12, z: 15, w: 4.5, d: 4 },
    coop: { x: 7, z: 17, w: 4, d: 5 },
    neighbor: { x: 17, z: 12, w: 10, d: 13 },
    gangYard: { x: -16, z: 23, w: 8, d: 7 },
    basement1: { x: -4, z: -4, w: 10, d: 6, y: -3 },
    birch: { x: -16, z: 8, w: 4, d: 4 }
  };
  window.NPC_DEFAULT_ROOMS = DEF;

  var ALIAS = {
    kitchen: ['kitchen', 'кухня'], boiler: ['boiler', 'boilerRoom', 'котельная'],
    hallway: ['hallway', 'entry', 'entrance', 'прихожая'], living: ['living', 'livingRoom', 'гостиная'],
    corridor: ['corridor', 'коридор'], hall: ['hall', 'bigHall', 'zal', 'зал', 'Большой Зал'],
    grandmaBedroom: ['grandmaBedroom', 'babushkaBedroom', 'спальня бабушки'],
    irinaRoom: ['irinaRoom', 'irina', 'комната Ирины'], veranda: ['veranda', 'веранда'],
    yard: ['yard', 'courtyard', 'двор'], aviary: ['aviary', 'вольер'], coop: ['coop', 'chickenCoop', 'курятник'],
    neighbor: ['neighbor', 'neighborYard', 'соседи'], gangYard: ['gangYard', 'gang', 'улица'],
    basement1: ['basement1', 'basement', 'подвал1', 'Подвал №1'], birch: ['birch', 'береза', 'берёза']
  };
  var HATA = ['corridor', 'hall', 'grandmaBedroom', 'irinaRoom'];
  var roomCache = {};

  function toRect(r) {
    if (!r) return null;
    var y = r.floorY !== undefined ? r.floorY : null;
    if (r.minX !== undefined) return { x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2, w: r.maxX - r.minX, d: r.maxZ - r.minZ, y: y || r.y || 0 };
    if (r.isObject3D || r.isBox3 || r.bounds || (r.min && r.max)) {
      var b = r.isObject3D ? new T.Box3().setFromObject(r) : (r.isBox3 ? r : (r.bounds || r));
      if (b.minX !== undefined) return toRect(b);
      return { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, w: b.max.x - b.min.x, d: b.max.z - b.min.z, y: y !== null ? y : b.min.y };
    }
    var c = r.center || r.position || r;
    var s = r.size || r;
    if (c.x === undefined || c.z === undefined) return null;
    return { x: c.x, z: c.z, w: s.w || s.width || s.x || 4, d: s.d || s.depth || (r.size ? s.z : 0) || 4, y: y !== null ? y : (c.y || 0) };
  }

  function room(key) {
    if (roomCache[key]) return roomCache[key];
    var src = G.rooms, found = null, names = ALIAS[key] || [key], i, j;
    if (src) {
      for (i = 0; i < names.length && !found; i++) {
        if (Array.isArray(src)) {
          for (j = 0; j < src.length; j++) if (src[j] && (src[j].name === names[i] || src[j].id === names[i])) found = src[j];
        } else found = src[names[i]];
      }
    }
    var rc = toRect(found);
    if (!rc) { var d = DEF[key] || DEF.yard; rc = { x: d.x, z: d.z, w: d.w, d: d.d, y: d.y || 0 }; }
    roomCache[key] = rc;
    return rc;
  }
  function inRoom(p, key, pad) {
    var r = room(key); pad = pad || 0;
    return Math.abs(p.x - r.x) <= r.w / 2 + pad && Math.abs(p.z - r.z) <= r.d / 2 + pad && Math.abs(p.y - r.y) < 1.8;
  }
  function roomAt(p) {
    for (var k in DEF) if (k !== 'yard' && inRoom(p, k)) return k;
    return inRoom(p, 'yard') ? 'yard' : null;
  }
  // Точка внутри комнаты: u,v в долях от -0.5 до 0.5
  function wp(key, u, v, act, dur) {
    var r = room(key);
    return { x: r.x + u * r.w, y: r.y, z: r.z + v * r.d, act: act || 'idle', dur: dur || 3, room: key };
  }
  function at(name, dx, dz, act, dur, extra) {
    var a = anchors[name];
    var p = { x: a.x + dx, y: a.floor, z: a.z + dz, act: act, dur: dur, room: a.room };
    for (var k in extra) p[k] = extra[k];
    return p;
  }

  /* ---------- УТИЛИТЫ ---------- */
  function mat(color, opts) {
    var key = color + JSON.stringify(opts || {});
    if (!mats[key]) {
      var o = { color: color, roughness: 0.85, metalness: 0 };
      for (var k in opts) o[k] = opts[k];
      mats[key] = new T.MeshStandardMaterial(o);
    }
    return mats[key];
  }
  function mesh(geo, m, parent, x, y, z) {
    var o = new T.Mesh(geo, typeof m === 'number' ? mat(m) : m);
    o.position.set(x || 0, y || 0, z || 0);
    o.castShadow = true;
    if (parent) parent.add(o);
    return o;
  }
  function box(w, h, d, c, p, x, y, z) { return mesh(new T.BoxGeometry(w, h, d), c, p, x, y, z); }
  function ball(r, c, p, x, y, z, sx, sy, sz) {
    var o = mesh(new T.SphereGeometry(r, 16, 12), c, p, x, y, z);
    if (sx !== undefined) o.scale.set(sx, sy, sz);
    return o;
  }
  function cyl(r1, r2, h, c, p, x, y, z) { return mesh(new T.CylinderGeometry(r1, r2, h, 10), c, p, x, y, z); }
  function cone(r, h, c, p, x, y, z, seg) { return mesh(new T.ConeGeometry(r, h, seg || 8), c, p, x, y, z); }
  function group(p, x, y, z) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); if (p) p.add(g); return g; }
  function toScene(o) { G.scene.add(o); extras.push(o); return o; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function damp(rate, dt) { return 1 - Math.exp(-rate * dt); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function angleLerp(a, b, k) { return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k; }
  function flat(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

  function playerObj() {
    var p = G.player;
    if (!p) return null;
    return p.isObject3D ? p : (p.mesh || p.model || p.group || p.object || p);
  }
  function playerPos() { var o = playerObj(); return o && o.position ? o.position : null; }
  function isStealth() {
    var p = G.player || {};
    return !!(G.stealth || G.isStealth || p.stealth || p.isStealth || p.isCrouching || p.isSneaking);
  }
  function sameFloor(a, b) { return Math.abs(a.y - b.y) < 1.6; }
  function missionNo() {
    var v = G.completedMissions !== undefined ? G.completedMissions : G.missionsCompleted;
    if (Array.isArray(v)) v = v.length;
    if (v === undefined) {
      var m = G.currentMission !== undefined ? G.currentMission : (G.missionIndex !== undefined ? G.missionIndex : G.mission);
      v = typeof m === 'number' ? Math.max(0, m - 1) : (m && m.id ? m.id - 1 : 0);
    }
    return v || 0;
  }
  function stage() { return Math.max(0, Math.min(9, Math.floor(missionNo() / 3))); }
  function emit(name, detail) { window.dispatchEvent(new CustomEvent(name, { detail: detail })); }

  function subtitle(text) { if (G.showSubtitle) G.showSubtitle(text); }
  function say(n, text, cool) {
    var pp = playerPos();
    if (S.dialog || S.time < (n.nextSay || 0) || S.time < S.nextSub) return;
    if (pp && (!sameFloor(pp, n.root.position) || flat(pp, n.root.position) > 10)) return;
    n.nextSay = S.time + (cool || 8);
    S.nextSub = S.time + 1.6;
    subtitle(n.name + ': ' + text);
  }
  function hurtPlayer(n, dmg) {
    if (S.time < S.invuln) return;
    S.invuln = S.time + 1.2;
    var pp = playerPos(), p = n.root.position;
    if (pp) {
      var dx = pp.x - p.x, dz = pp.z - p.z, l = Math.hypot(dx, dz) || 1;
      pp.x += dx / l * 0.55; pp.z += dz / l * 0.55;
    }
    if (G.damagePlayer) G.damagePlayer(dmg, n);
    else if (G.player && typeof G.player.health === 'number') G.player.health = Math.max(0, G.player.health - dmg);
    emit('npc:attack', { id: n.id, damage: dmg });
  }

  function label(text, color) {
    var c = document.createElement('canvas'); c.width = 384; c.height = 64;
    var x = c.getContext('2d');
    x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 7; x.strokeStyle = 'rgba(10,10,20,.85)'; x.strokeText(text, 192, 32);
    x.fillStyle = color || '#fff'; x.fillText(text, 192, 32);
    var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    s.scale.set(1.2, 0.2, 1);
    return s;
  }

  /* ---------- МОДЕЛЬ ЧЕТВЕРОНОГОГО ---------- */
  function makeQuad(c) {
    var root = group(), rig = group(root);
    var L = c.len, R = c.rad, H = c.leg, HR = c.head;
    var fur = c.color, belly = c.belly !== undefined ? c.belly : fur, dark = c.stripe !== undefined ? c.stripe : fur;
    var cy = H + R * 0.8;
    var torso = group(rig, 0, cy, 0);

    var tube = cyl(R, R, L, fur, torso); tube.rotation.x = Math.PI / 2;
    ball(R * (c.chest || 1.06), fur, torso, 0, 0, L / 2);
    ball(R, fur, torso, 0, 0, -L / 2);
    ball(R * 0.78, belly, torso, 0, -R * 0.3, L * 0.3, 1, 0.9, 1.2);
    if (c.stripe !== undefined && !c.scar) {
      for (var i = 0; i < 4; i++) {
        var st = mesh(new T.TorusGeometry(R * 0.99, R * 0.075, 6, 18, Math.PI), dark, torso, 0, 0, -L / 2 + L * (i + 0.3) / 3.6);
        st.scale.z = 1.6;
      }
    }
    if (c.patch !== undefined) ball(R * 0.85, c.patch, torso, 0, R * 0.3, -L * 0.15, 1.1, 0.85, 1.25);

    // голова
    var head = group(rig, 0, cy + R * 0.75, L / 2 + R * 0.55);
    ball(HR, fur, head, 0, 0, 0, c.cat ? 1.12 : 1, 0.95, 1);
    var snout = c.snout || 0;
    if (snout) {
      var sn = cyl(HR * 0.33, HR * 0.55, snout, c.muzzle || belly, head, 0, -HR * 0.2, HR * 0.6 + snout / 2);
      sn.rotation.x = Math.PI / 2;
    }
    var mz = HR * 0.82 + snout;
    ball(HR * 0.3, c.muzzle || belly, head, -HR * 0.2, -HR * 0.28, mz, 1, 0.75, 0.8);
    ball(HR * 0.3, c.muzzle || belly, head, HR * 0.2, -HR * 0.28, mz, 1, 0.75, 0.8);
    ball(HR * (c.cat ? 0.11 : 0.2), c.nose || 0x171214, head, 0, -HR * 0.14, mz + HR * 0.25);
    var jaw = group(head, 0, -HR * 0.45, HR * 0.35);
    ball(HR * 0.3, c.muzzle || belly, jaw, 0, -HR * 0.03, HR * 0.3 + snout * 0.6, 1, 0.45, 1.2 + snout / HR);
    ball(HR * 0.16, 0xd9606e, jaw, 0, HR * 0.07, HR * 0.3 + snout * 0.6, 1, 0.3, 1.3);

    var eyes = [];
    [-1, 1].forEach(function (s) {
      var e = group(head, s * HR * 0.4, HR * 0.14, HR * 0.84);
      ball(HR * 0.2, mat(c.eye || 0xd99a22, { emissive: c.eye || 0xd99a22, emissiveIntensity: 0.25, roughness: 0.2 }), e, 0, 0, 0, 1, 1, 0.6);
      ball(HR * 0.12, 0x08080a, e, 0, 0, HR * 0.09, c.cat ? 0.5 : 1, 1.15, 0.6);
      ball(HR * 0.04, mat(0xffffff, { emissive: 0xffffff }), e, HR * 0.05, HR * 0.06, HR * 0.16);
      eyes.push(e);
    });
    var ears = [];
    [-1, 1].forEach(function (s) {
      var e = group(head, s * HR * 0.62, HR * 0.68, -HR * 0.05);
      if (c.ears === 'fold') {            // вислоухая шотландка: ушки сложены вперёд
        var f = cone(HR * 0.34, HR * 0.45, c.earColor || fur, e, 0, 0, HR * 0.16, 4);
        f.rotation.x = 1.9; f.scale.z = 0.45;
      } else if (c.ears === 'floppy') {
        ball(HR * 0.4, c.earColor || dark, e, s * HR * 0.28, -HR * 0.55, 0, 0.35, 1.5, 0.8);
      } else if (c.ears === 'round') {
        ball(HR * (c.earSize || 0.32), c.earColor || fur, e, 0, HR * 0.14, 0, 1, 1, 0.3);
        ball(HR * 0.18, 0xe7a0a8, e, 0, HR * 0.14, HR * 0.09, 1, 1, 0.2);
      } else {
        var o = cone(HR * 0.34, HR * (c.earH || 0.7), c.earColor || fur, e, 0, HR * 0.2, 0, 4);
        o.rotation.z = -s * 0.28;
        var inner = cone(HR * 0.18, HR * (c.earH || 0.7) * 0.65, 0xd98d95, e, 0, HR * 0.17, HR * 0.13, 4);
        inner.rotation.z = -s * 0.28; inner.scale.z = 0.4;
      }
      ears.push(e);
    });
    if (c.cat) {
      var pts = [];
      [-1, 1].forEach(function (s) {
        for (var k = -1; k <= 1; k++) pts.push(new T.Vector3(s * HR * 0.3, -HR * 0.24, mz), new T.Vector3(s * HR * 1.45, -HR * 0.24 + k * HR * 0.22, mz - HR * 0.25));
      });
      head.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0xf2f2f2 })));
    }
    if (c.stripe !== undefined && c.cat && !c.scar) for (var k = -1; k <= 1; k++) box(HR * 0.1, HR * 0.4, HR * 0.08, dark, head, k * HR * 0.24, HR * 0.68, HR * 0.68).rotation.x = -0.75;
    if (c.scar) {
      var scar = mat(0xe58b86, { emissive: 0x552222 });
      box(HR * 0.09, HR * 0.9, HR * 0.07, scar, head, HR * 0.43, HR * 0.16, HR * 1.0).rotation.z = 0.45;
      box(HR * 0.3, HR * 0.07, HR * 0.07, scar, head, HR * 0.55, HR * 0.4, HR * 0.95).rotation.z = 0.45;
    }
    if (c.collar !== undefined) {
      var col = mesh(new T.TorusGeometry(HR * 0.72, HR * 0.11, 8, 20), c.collar, head, 0, -HR * 0.55, -HR * 0.3);
      col.rotation.x = 1.15;
      ball(HR * 0.13, mat(0xf2c230, { metalness: 0.7, roughness: 0.3 }), head, 0, -HR * 0.95, HR * 0.2);
    }
    if (c.crown) {
      var gold = mat(0xffc81e, { metalness: 0.8, roughness: 0.25 });
      cyl(HR * 0.55, HR * 0.55, HR * 0.25, gold, head, 0, HR, 0);
      for (var q = 0; q < 6; q++) cone(HR * 0.13, HR * 0.4, gold, head, Math.cos(q * 1.047) * HR * 0.48, HR * 1.3, Math.sin(q * 1.047) * HR * 0.48);
    }

    // лапы: шарнир у плеча / бедра
    var legs = [];
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (p) {
      var len = H + R * 0.55, lw = c.legW || R * 0.3;
      var hip = group(rig, p[0] * R * 0.62, len, p[1] * L * 0.46);
      ball(lw * 1.45, fur, hip, 0, -lw, 0, 0.9, 1.3, 1);
      cyl(lw, lw * 0.8, len - lw, fur, hip, 0, -(len - lw) / 2, 0);
      ball(lw * 1.15, c.paw !== undefined ? c.paw : belly, hip, 0, -len + lw * 0.75, lw * 0.35, 1, 0.65, 1.35);
      legs.push(hip);
    });

    // хвост из сегментов
    var tail = [], n = 6, seg = (c.tail || L) / n, parent = group(rig, 0, cy + R * 0.4, -L / 2 - R * 0.75);
    var base = parent;
    for (var t = 0; t < n; t++) {
      var j = group(parent, 0, 0, t ? -seg : 0);
      var tr = (c.tailW || R * 0.25) * (c.fluffy ? 1 + Math.sin((t + 1) / 7 * Math.PI) * 0.7 : 1 - t * 0.09);
      var sg = cyl(tr, tr, seg, t % 2 && c.stripe !== undefined ? dark : (t === n - 1 && c.tip !== undefined ? c.tip : fur), j, 0, 0, -seg / 2);
      sg.rotation.x = Math.PI / 2;
      ball(tr, t === n - 1 && c.tip !== undefined ? c.tip : fur, j, 0, 0, -seg);
      tail.push(j); parent = j;
    }

    // густая шерсть: пучки по спине, щекам и груди
    if (c.tufts) {
      var tg = new T.ConeGeometry(R * 0.14, R * 0.48, 5), tm = mat(fur);
      for (var u = 0; u < c.tufts; u++) {
        var a = -2 + (u * 2.399) % 4, z = -L / 2 + ((u * 0.618) % 1) * (L + R * 0.5);
        var tf = mesh(tg, tm, torso, Math.sin(a) * R, Math.cos(a) * R, z);
        tf.rotation.z = -a; tf.rotation.x = -0.7;
      }
      [-1, 1].forEach(function (s) {
        for (var k = 0; k < 4; k++) cone(HR * 0.17, HR * 0.55, fur, head, s * HR * (0.98 - k * 0.04), -HR * (0.05 + k * 0.2), HR * 0.1).rotation.z = -s * (1.7 + k * 0.22);
      });
    }
    return { kind: 'quad', root: root, rig: rig, torso: torso, head: head, jaw: jaw, eyes: eyes, ears: ears, legs: legs, tail: tail, tailBase: base,
      cy: cy, H: H, R: R, L: L, headY: head.position.y, headZ: head.position.z, top: head.position.y + HR * 2.1 };
  }

  /* ---------- МОДЕЛЬ ЧЕЛОВЕКА ---------- */
  function makeHuman(c) {
    var root = group(), rig = group(root);
    var h = c.h, w = c.w || 1, skin = c.skin || 0xf0c2a0;
    var hipY = h * 0.47, thigh = hipY / 2, legs = [], knees = [], arms = [], elbows = [];
    var shoe = c.valenki ? 0x6e6a66 : (c.shoe || 0x33343c);
    [-1, 1].forEach(function (s) {
      var hip = group(rig, s * h * 0.055 * w, hipY, 0);
      cyl(h * 0.045 * w, h * 0.037 * w, thigh, c.pants, hip, 0, -thigh / 2, 0);
      var knee = group(hip, 0, -thigh, 0);
      ball(h * 0.037 * w, c.pants, knee);
      cyl(h * 0.035 * w, h * 0.028 * w, thigh, c.pants, knee, 0, -thigh / 2, 0);
      if (c.valenki) cyl(h * 0.044, h * 0.042, thigh * 0.8, shoe, knee, 0, -thigh * 0.6, 0);
      box(h * 0.075, h * 0.045, h * 0.13, shoe, knee, 0, -thigh + h * 0.022, h * 0.028);
      legs.push(hip); knees.push(knee);
    });
    var torso = group(rig, 0, hipY, 0), th = h * 0.31;
    ball(h * 0.092 * w, c.pants, torso, 0, h * 0.01, 0, 1.05, 0.7, 0.8);
    var chest = cyl(h * 0.105 * w * (c.shoulder || 1), h * 0.082 * w, th, c.shirt, torso, 0, th / 2, 0); chest.scale.z = 0.68;
    ball(h * 0.105 * w * (c.shoulder || 1), c.shirt, torso, 0, th, 0, 1, 0.35, 0.68);
    if (c.belly) ball(h * 0.1 * w, c.shirt, torso, 0, th * 0.3, h * 0.018, 1, 1, 0.9);
    if (c.apron !== undefined) box(h * 0.14, h * 0.27, h * 0.012, c.apron, torso, 0, th * 0.12, h * (c.belly ? 0.112 : 0.075));
    cyl(h * 0.025, h * 0.028, h * 0.05, skin, torso, 0, th + h * 0.035, 0);
    [-1, 1].forEach(function (s) {
      var sh = group(torso, s * (h * 0.11 * w * (c.shoulder || 1) + h * 0.022), th - h * 0.015, 0);
      var ul = h * 0.165;
      ball(h * 0.033 * w, c.shirt, sh);
      cyl(h * 0.03 * w, h * 0.025 * w, ul, c.shirt, sh, 0, -ul / 2, 0);
      var el = group(sh, 0, -ul, 0);
      cyl(h * 0.025 * w, h * 0.018, ul * 0.9, c.shirt, el, 0, -ul * 0.45, 0);
      ball(h * 0.025, skin, el, 0, -ul * 0.98, 0, 0.8, 1.2, 0.9);
      arms.push(sh); elbows.push(el);
    });
    var r = h * 0.073;
    var head = group(torso, 0, th + h * 0.05 + r * 0.9, 0);
    ball(r, skin, head, 0, 0, 0, 0.95, 1.08, 0.98);
    var eyes = [];
    [-1, 1].forEach(function (s) {
      var e = group(head, s * r * 0.34, r * 0.1, r * 0.92);
      ball(r * 0.14, 0xffffff, e, 0, 0, 0, 1.2, 0.8, 0.4);
      ball(r * 0.08, c.eye || 0x3a281c, e, 0, 0, r * 0.06, 1, 1, 0.5);
      eyes.push(e);
      box(r * 0.34, r * 0.07, r * 0.06, c.hair, head, s * r * 0.34, r * 0.34, r * 0.94).rotation.z = -s * 0.08;
      ball(r * 0.18, skin, head, s * r * 0.94, 0, 0, 0.45, 1, 0.8);
    });
    ball(r * 0.13, skin, head, 0, -r * 0.14, r * 1.0, 0.9, 1.2, 1);
    var mouth = box(r * 0.36, r * 0.08, r * 0.06, 0xa84450, head, 0, -r * 0.48, r * 0.87);
    var hair = c.hair;
    function cap(scale, theta, tilt) {
      var m = mesh(new T.SphereGeometry(r * scale, 18, 12, 0, Math.PI * 2, 0, theta), hair, head, 0, r * 0.04, -r * 0.02);
      m.rotation.x = tilt; m.scale.y = 1.08; return m;
    }
    if (c.style === 'hedgehog') {
      cap(1.03, 1.2, -0.3);
      for (var i = 0; i < 46; i++) {
        var a = i * 2.399, q = Math.sqrt(i / 46) * 0.95;
        var d = new T.Vector3(Math.sin(q) * Math.cos(a), Math.cos(q), Math.sin(q) * Math.sin(a) - 0.25).normalize();
        var sp = cone(r * 0.09, r * 0.25, hair, head, d.x * r * 1.07, d.y * r * 1.12, d.z * r * 1.05, 5);
        sp.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d);
      }
    } else if (c.style === 'scarf') {
      var sc = c.scarf || 0xc43a4b; hair = sc;
      cap(1.14, 1.75, -0.55);
      cone(r * 0.6, r * 0.9, sc, head, 0, -r * 0.45, -r * 0.9, 4).rotation.x = Math.PI + 0.3;
      ball(r * 0.18, sc, head, 0, -r * 1.02, r * 0.55);
      for (var j = 0; j < 9; j++) ball(r * 0.07, 0xffffff, head, Math.sin(j * 1.4) * r * 0.75, r * (0.8 + (j % 3) * 0.12), Math.cos(j * 1.4) * r * 0.6 - r * 0.25);
    } else {
      cap(1.09, 1.55, -0.5);
      if (c.style === 'long') {
        ball(r, hair, head, 0, -r * 0.55, -r * 0.5, 1.08, 1.55, 0.6);
        [-1, 1].forEach(function (s) { ball(r * 0.35, hair, head, s * r * 0.86, -r * 0.45, 0, 0.6, 2, 0.9); });
      } else if (c.style === 'bob') ball(r, hair, head, 0, -r * 0.2, -r * 0.34, 1.14, 1.05, 0.8);
      else if (c.style === 'pony') { ball(r * 0.4, hair, head, 0, r * 0.35, -r * 1.1); ball(r * 0.34, hair, head, 0, -r * 0.4, -r * 1.25, 0.8, 2.1, 0.8); }
    }
    if (c.mustache) box(r * 0.55, r * 0.13, r * 0.12, c.hair, head, 0, -r * 0.33, r * 0.94);

    var phone = group(elbows[1], 0, -h * 0.185, h * 0.022);
    box(h * 0.043, h * 0.085, h * 0.008, 0x16161c, phone);
    box(h * 0.037, h * 0.073, h * 0.002, mat(0x7ec8ff, { emissive: 0x4a90d9, emissiveIntensity: 0.9 }), phone, 0, 0, -h * 0.005);
    ball(h * 0.005, 0x555566, phone, -h * 0.01, h * 0.028, h * 0.005);
    phone.visible = false;
    var book = group(torso, 0, th * 0.55, h * 0.19);
    [-1, 1].forEach(function (s) {
      var half = group(book); half.rotation.y = -s * 0.25;
      box(h * 0.085, h * 0.11, h * 0.012, 0x7a2430, half, s * h * 0.043, 0, h * 0.006);
      box(h * 0.078, h * 0.1, h * 0.01, 0xf5efdc, half, s * h * 0.04, 0, -h * 0.003);
    });
    book.visible = false;
    return { kind: 'human', root: root, rig: rig, torso: torso, head: head, mouth: mouth, eyes: eyes, legs: legs, knees: knees,
      arms: arms, elbows: elbows, phone: phone, book: book, h: h, hipY: hipY, top: h + 0.18 };
  }

  /* ---------- РЕГИСТРАЦИЯ ---------- */
  function add(id, name, type, model, ways, o) {
    var n = { id: id, name: name, type: type, model: model, root: model.root, mesh: model.root, waypoints: ways,
      wi: 0, speed: 0.9, v: 0, phase: Math.random() * 6, wait: rand(0, 2), act: 'idle', yaw: 0, hp: 0, mode: 'route', path: [], radius: 1.8 };
    for (var k in o) n[k] = o[k];
    n.position = n.root.position;
    var w = ways[0];
    n.root.position.set(w.x, w.y, w.z);
    n.act = w.act; n.cur = null;
    n.lbl = label(name, n.hostile ? '#ff8b7a' : (model.kind === 'human' ? '#bfe3ff' : '#ffe2a8'));
    n.lbl.position.y = model.top;
    n.root.add(n.lbl);
    n.root.userData.npcId = id;
    n.talk = function () { openDialogue(n); };
    n.maxHp = n.hp;
    toScene(n.root);
    list.push(n); byId[id] = n;
    G.npcs.push(n);
    return n;
  }

  /* ---------- РЕКВИЗИТ ---------- */
  function anchor(name, roomKey, u, v, builder) {
    var r = room(roomKey), given = G.props && G.props[name];
    var p = { x: r.x + u * r.w, z: r.z + v * r.d, floor: r.y, room: roomKey };
    if (given) {
      var q = given.position || given;
      p.x = q.x; p.z = q.z;
      if (given.floorY !== undefined) p.floor = given.floorY;
    } else if (builder) {
      var g = group(null, p.x, p.floor, p.z);
      builder(g); toScene(g); p.obj = g;
    }
    anchors[name] = p;
    return p;
  }

  function buildProps() {
    anchor('sofa', 'living', 0, 0.3, function (g) {        // оранжевый диван
      box(2.2, 0.34, 0.85, 0xe8791f, g, 0, 0.2, 0);
      box(2.2, 0.55, 0.2, 0xd96a14, g, 0, 0.62, 0.42);
      [-1.18, 1.18].forEach(function (x) { box(0.18, 0.32, 0.9, 0xd96a14, g, x, 0.52, 0); });
      [-0.55, 0.55].forEach(function (x) { box(1.04, 0.1, 0.74, 0xf29238, g, x, 0.4, -0.02); });
    });
    anchor('fridge', 'kitchen', -0.34, -0.36, function (g) {
      box(0.7, 1.85, 0.65, 0xe9eef2, g, 0, 0.925, 0);
      box(0.71, 0.02, 0.66, 0x9aa3ab, g, 0, 1.2, 0);
      [1.45, 0.85].forEach(function (y) { box(0.04, 0.35, 0.05, 0x777f88, g, 0.24, y, 0.35); });
    });
    anchor('bowl', 'kitchen', 0.22, -0.28, function (g) {
      cyl(0.17, 0.13, 0.08, 0x3b82c4, g, 0, 0.04, 0);
      S.food = group(g, 0, 0.09, 0);
      for (var i = 0; i < 9; i++) ball(0.035, 0x8a4b24, S.food, Math.cos(i * 2.4) * i * 0.012, 0, Math.sin(i * 2.4) * i * 0.012);
      S.food.visible = false;
    });
    anchor('radiator', 'hallway', 0.42, -0.1, function (g) {
      for (var i = -4; i <= 4; i++) box(0.1, 0.55, 0.11, 0xf7f7f2, g, 0, 0.4, i * 0.12);
      [0.17, 0.63].forEach(function (y) { box(0.07, 0.07, 1.1, 0xe6e6df, g, 0, y, 0); });
    });
    anchor('bed', 'irinaRoom', 0.14, 0.05, function (g) {
      box(1.2, 0.32, 2.15, 0x8b5e3c, g, 0, 0.18, 0);
      box(1.14, 0.18, 2.08, 0xf2efe8, g, 0, 0.43, 0);
      box(1.25, 0.8, 0.1, 0x6f472c, g, 0, 0.5, -1.1);
      [-0.36, 0, 0.36].forEach(function (x, i) {          // 3 зелёные подушки
        ball(0.2, [0x3f9b52, 0x57b368, 0x2f8044][i], g, x, 0.62, -0.84, 1, 0.55, 1.1);
      });
    });
    anchor('table', 'hall', 0, 0, function (g) {
      box(2.8, 0.07, 1.05, 0xa8713f, g, 0, 0.76, 0);
      box(2.85, 0.02, 0.75, 0xc7303c, g, 0, 0.8, 0);
      [[-1.3, -0.44], [1.3, -0.44], [-1.3, 0.44], [1.3, 0.44]].forEach(function (p) { box(0.09, 0.74, 0.09, 0x6f472c, g, p[0], 0.37, p[1]); });
      for (var i = 0; i < 7; i++) {
        var x = -1.05 + i * 0.35;
        cyl(0.12, 0.09, 0.05, 0xf5f5f0, g, x, 0.84, i % 2 ? 0.18 : -0.18);
        ball(0.055, [0xff9a1f, 0x6fbf4a, 0xd63b3b][i % 3], g, x, 0.9, i % 2 ? 0.18 : -0.18);
      }
      box(2.4, 0.2, 0.55, 0x8a3d5c, g, 0, 0.36, -0.95);    // диванчик
      box(2.4, 0.45, 0.14, 0x7a3450, g, 0, 0.68, -1.27);
      [-0.9, -0.3, 0.3, 0.9].forEach(function (x) { box(0.45, 0.08, 0.45, 0x8b5e3c, g, x, 0.42, 0.95); });
      [-1.75, 1.75].forEach(function (x) { box(0.45, 0.08, 0.45, 0x8b5e3c, g, x, 0.42, 0); });
    });
    anchor('aviary', 'aviary', 0, 0, function (g) {
      var r = room('aviary'), W = r.w - 0.4, D = r.d - 0.4, green = mat(0x2f8f46), pts = [];
      function fence(x1, z1, x2, z2) {
        var len = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(len / 0.2), i;
        for (i = 0; i <= n; i++) { var x = lerp(x1, x2, i / n), z = lerp(z1, z2, i / n); pts.push(new T.Vector3(x, 0, z), new T.Vector3(x, 1.4, z)); }
        for (i = 0; i <= 7; i++) pts.push(new T.Vector3(x1, i * 0.2, z1), new T.Vector3(x2, i * 0.2, z2));
        cyl(0.04, 0.04, 1.5, green, g, x1, 0.75, z1);
      }
      fence(-W / 2, -D / 2, W / 2, -D / 2); fence(W / 2, -D / 2, W / 2, D / 2);
      fence(W / 2, D / 2, -W / 2, D / 2); fence(-W / 2, D / 2, -W / 2, -D / 2);
      g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0x3fae5a })));
      box(1.1, 0.75, 0.9, 0x9a6a3f, g, -W / 2 + 0.75, 0.38, -D / 2 + 0.65);
      var roof = cone(0.9, 0.5, 0x8a2f2a, g, -W / 2 + 0.75, 1.0, -D / 2 + 0.65, 4); roof.rotation.y = Math.PI / 4;
      box(0.45, 0.5, 0.04, 0x1c120b, g, -W / 2 + 0.75, 0.27, -D / 2 + 1.11);
      cyl(0.24, 0.2, 0.22, mat(0x9aa0a6, { metalness: 0.7, roughness: 0.35 }), g, W / 2 - 0.7, 0.11, D / 2 - 0.7);
    });
    anchor('birch', 'birch', 0, 0, function (g) {
      cyl(0.32, 0.55, 6, 0xece9df, g, 0, 3, 0);
      for (var i = 0; i < 16; i++) {
        var a = i * 2.2, y = 0.4 + i * 0.34, rr = 0.55 - y * 0.038;
        box(0.25, 0.07, 0.04, 0x252422, g, Math.sin(a) * rr, y, Math.cos(a) * rr).rotation.y = a;
      }
      [[0, 6.6, 0, 1.7], [-1.2, 5.8, 0.4, 1.1], [1.1, 5.9, -0.5, 1.2]].forEach(function (p) { ball(p[3], 0xdbe8ea, g, p[0], p[1], p[2], 1, 0.75, 1); });
    });
  }

  /* ---------- СОЗДАНИЕ ПЕРСОНАЖЕЙ ---------- */
  function buildCats() {
    var iriska = makeQuad({ cat: true, len: 0.34, rad: 0.13, leg: 0.12, head: 0.12, color: 0x55585f, belly: 0x7b7e85, ears: 'fold', eye: 0xe8a21c, fluffy: true, tail: 0.38 });
    add('iriska', 'Мама Ириска', 'family', iriska, [
      wp('kitchen', 0.1, 0.1, 'sniff', 3), wp('kitchen', -0.22, -0.2, 'sit', 4), wp('hallway', -0.2, 0.2, 'sniff', 3),
      wp('boiler', 0.1, 0.1, 'lie', 6), wp('kitchen', 0.25, -0.15, 'sniff', 4)], { speed: 0.75 });

    var barm = makeQuad({ cat: true, len: 0.34, rad: 0.14, leg: 0.12, head: 0.12, color: 0x8a5a30, belly: 0xc99a6a, stripe: 0x45270f, ears: 'fold', eye: 0xd9a21c, tail: 0.4 });
    add('barmaley', 'Бармалей', 'family', barm, [
      at('fridge', 0.15, 0.75, 'sit', 6, { face: true }), at('bowl', -0.3, 0.15, 'sniff', 3),
      at('sofa', -0.75, -0.05, 'sleep', 8, { y: anchors.sofa.floor + 0.45 }), wp('hallway', -0.28, 0.3, 'sit', 3),
      at('fridge', 0.55, 0.9, 'sniff', 3)], { speed: 0.85, helper: true });

    [['mishka', 'Котёнок Мишка', 0x9a9da4, 0xc4c6cb], ['bantik', 'Бантик', 0x1d1c22, 0x35333c]].forEach(function (k, i) {
      var m = makeQuad({ cat: true, len: 0.14, rad: 0.075, leg: 0.065, head: 0.085, color: k[2], belly: k[3], eye: 0x5fb6e8, tail: 0.19, collar: i ? 0xe0407a : undefined });
      add(k[0], k[1], 'kitten', m, [
        wp('kitchen', -0.1 + i * 0.2, 0.2, 'idle', 0.4), wp('hallway', 0, 0.15 - i * 0.1, 'sit', 1.5),
        wp('boiler', 0.15, -0.1 + i * 0.2, 'sniff', 1), wp('kitchen', 0.3, 0.3, 'idle', 0.3), wp('hallway', -0.25, -0.2 + i * 0.2, 'idle', 0.3)],
        { speed: 1.9 - i * 0.1, sib: i ? 'mishka' : 'bantik' });
    });
  }

  function buildDogs() {
    var baikal = makeQuad({ len: 0.68, rad: 0.24, leg: 0.34, head: 0.2, snout: 0.17, color: 0x4a3524, belly: 0xb08455, patch: 0x1e1712, muzzle: 0xb9b2a6, ears: 'point', earH: 0.9, eye: 0x6b4418, tail: 0.55, tailW: 0.065, collar: 0x5a3a20 });
    var a = anchors.aviary, ar = room('aviary');
    add('baikal', 'Пёс Байкал', 'baikal', baikal, [
      at('aviary', -ar.w * 0.22, 0.25, 'lie', 7), at('aviary', ar.w * 0.2, ar.d * 0.14, 'eat', 4),
      at('aviary', 0.1, -0.5, 'sit', 4), at('aviary', ar.w * 0.15, -ar.d * 0.2, 'idle', 3)], { speed: 0.7, pen: { x: a.x, z: a.z, w: ar.w - 1.2, d: ar.d - 1.2 } });

    var tosya = makeQuad({ len: 0.58, rad: 0.12, leg: 0.085, head: 0.115, snout: 0.12, color: 0x9a4f22, belly: 0xc98a52, ears: 'floppy', earColor: 0x5a2c14, eye: 0x3d2310, tail: 0.3, tailW: 0.035, collar: 0xff7a00 });
    var rad = anchors.radiator;
    var t = add('tosya', 'Такса Тося', 'tosya', tosya, [
      at('radiator', -0.7, 0.2, 'sit', 4), at('radiator', -1.2, -0.6, 'sniff', 3),
      at('radiator', -0.6, -0.8, 'lie', 6), at('radiator', -1.3, 0.7, 'idle', 3)], { speed: 0.8, leashLen: 1.9 });
    // оранжевый проводок
    var om = mat(0xff7a00, { emissive: 0x993d00, emissiveIntensity: 0.5 });
    var unit = new T.CylinderGeometry(0.014, 0.014, 1, 6);
    t.leash = [];
    for (var i = 0; i < 10; i++) t.leash.push(toScene(mesh(unit, om, null)));
    t.hook = new T.Vector3(rad.x - 0.08, rad.floor + 0.3, rad.z);
    toScene(mesh(new T.TorusGeometry(0.06, 0.016, 6, 14), om, null, t.hook.x, t.hook.y, t.hook.z)).rotation.y = Math.PI / 2;
  }

  function enemy(id, name, quad, ways, o) {
    var m = makeQuad(quad);
    o.hostile = true;
    return add(id, name, o.type || 'enemy', m, ways, o);
  }

  function buildEnemies() {
    function gang(id, name, col, scale, dx, hp, dmg) {
      var n = enemy(id, name, { cat: true, len: 0.34 * scale, rad: 0.13 * scale, leg: 0.13, head: 0.12 * scale, color: col, belly: 0xb9a58c, stripe: id === 'fang' ? 0x222222 : undefined, scar: id === 'scar', eye: 0x9be03a, tail: 0.38, legW: id === 'barrel' ? 0.055 : undefined },
        [wp('gangYard', dx, -0.3, 'sit', 3), wp('gangYard', dx + 0.15, 0.1, 'sniff', 2), wp('gangYard', -dx, 0.3, 'idle', 2), wp('gangYard', -0.1, -0.05, 'lie', 4)],
        { speed: 0.8, run: id === 'barrel' ? 1.7 : 2.4, hp: hp, dmg: dmg, sight: 4.5, home: 'gangYard', cry: 'Мр-р-ряу! Это наш двор, мелкий!' });
      return n;
    }
    gang('scar', 'Шрам', 0x8c6a52, 1.1, -0.3, 60, 10);
    gang('fang', 'Клык', 0x5f6f66, 1.0, 0.0, 45, 8);
    gang('barrel', 'Бочка', 0xc0813c, 1.45, 0.22, 90, 14);

    var buran = enemy('buran', 'Алабай Буран', { len: 0.95, rad: 0.36, leg: 0.48, head: 0.29, snout: 0.16, color: 0xf0ede4, belly: 0xffffff, ears: 'round', earSize: 0.25, eye: 0x5a3a18, tail: 0.6, tailW: 0.1, fluffy: true, collar: 0x8a1f1f, chest: 1.18, legW: 0.11 },
      [wp('neighbor', -0.32, -0.32, 'idle', 2), wp('neighbor', 0.3, -0.3, 'sniff', 3), wp('neighbor', 0.28, 0.3, 'sit', 3), wp('neighbor', -0.3, 0.28, 'idle', 2), wp('neighbor', 0, 0, 'lie', 5)],
      { type: 'buran', speed: 0.9, run: 2.7, dmg: 20, sight: 8, hear: 4.5, alert: 0, home: 'neighbor' });
    var sh = new T.CircleGeometry(8, 28, -Math.PI / 2 - 0.9, 1.8);
    var vis = new T.Mesh(sh, new T.MeshBasicMaterial({ color: 0xffdd55, transparent: true, opacity: 0.09, side: T.DoubleSide, depthWrite: false }));
    vis.rotation.x = -Math.PI / 2; vis.position.y = 0.035;
    buran.root.add(vis); buran.cone = vis;

    var king = enemy('ratking', 'Крысиный Король', { len: 0.42, rad: 0.2, leg: 0.1, head: 0.15, snout: 0.11, color: 0x4b4448, belly: 0x776a6c, muzzle: 0x8a7478, nose: 0xe6848e, ears: 'round', earSize: 0.45, earColor: 0x9a7076, eye: 0xff2a2a, tail: 0.75, tailW: 0.035, crown: true },
      [wp('basement1', 0.3, 0, 'sit', 4), wp('basement1', 0.35, -0.3, 'sniff', 2), wp('basement1', 0.15, 0.25, 'idle', 2), wp('basement1', 0.38, 0.28, 'idle', 3)],
      { speed: 0.7, run: 1.6, hp: 150, dmg: 16, sight: 5, home: 'basement1', cry: 'Пи-и-ик! Подвал №1 — моё королевство!' });
    king.lbl.position.y += 0.1;
    for (var i = 0; i < 5; i++) {
      enemy('rat' + i, 'Крыса', { len: 0.15, rad: 0.065, leg: 0.035, head: 0.06, snout: 0.055, color: 0x6a5f5c, belly: 0x9b8d88, nose: 0xe6848e, ears: 'round', earSize: 0.5, eye: 0xff4030, tail: 0.28, tailW: 0.012 },
        [wp('basement1', -0.35 + i * 0.13, -0.3, 'sniff', 1), wp('basement1', 0.3 - i * 0.1, 0.3, 'idle', 0.5), wp('basement1', -0.2 + i * 0.05, 0.05, 'sniff', 1.5)],
        { speed: 1.1, run: 1.9, hp: 15, dmg: 4, sight: 3.5, home: 'basement1', cry: 'Пи-пи!' });
    }

    enemy('fox', 'Лесная Лиса', { len: 0.5, rad: 0.15, leg: 0.22, head: 0.14, snout: 0.13, color: 0xd9641e, belly: 0xf4ead8, muzzle: 0xf4ead8, paw: 0x2a1a12, ears: 'point', earH: 1.1, eye: 0xf2b81e, tail: 0.6, tailW: 0.085, fluffy: true, tip: 0xffffff },
      [wp('coop', -0.75, -0.3, 'sniff', 3), wp('coop', -0.5, 0.45, 'sit', 4), wp('coop', 0.5, 0.45, 'sniff', 2), wp('coop', -0.8, 0.2, 'idle', 2)],
      { speed: 0.8, run: 2.8, hp: 70, dmg: 12, sight: 4, home: 'coop', cry: 'Тяв! Курочки мои, а ты не мешай...' });
  }

  function buildPeople() {
    var seatY = anchors.table.floor;
    function seat(dx, dz, dur) { return at('table', dx, dz, 'sit', dur || 9, { y: seatY, yaw: dz < 0 ? 0 : dz > 0 ? Math.PI : (dx < 0 ? Math.PI / 2 : -Math.PI / 2), feastSeat: true }); }
    function person(id, name, cfg, ways, seatPoint, speed) {
      return add(id, name, 'human', makeHuman(cfg), ways, { speed: speed || 0.85, seat: seatPoint, radius: 1.9 });
    }
    var s;
    s = seat(-1.75, 0);
    person('babushka', 'Бабушка', { h: 1.56, w: 1.32, belly: true, hair: 0x9b9690, style: 'scarf', scarf: 0xc43a4b, shirt: 0x6b4f8a, pants: 0x4b3b52, apron: 0xf1e3c0, valenki: true },
      [wp('kitchen', 0.0, -0.22, 'cook', 6), wp('boiler', -0.1, -0.15, 'inspect', 4), wp('living', 0.1, -0.15, 'idle', 3), wp('hall', -0.3, 0.3, 'inspect', 3), wp('grandmaBedroom', 0, 0.1, 'sit', 5)], s, 0.75);
    var boil = room('boiler'), bg = group(null, boil.x - boil.w * 0.1, boil.y, boil.z - boil.d * 0.38);
    box(0.65, 1.1, 0.45, 0xfafafa, bg, 0, 0.75, 0); box(0.22, 0.1, 0.02, mat(0x44ff88, { emissive: 0x22aa55 }), bg, 0, 1.0, 0.235);
    cyl(0.07, 0.07, 0.9, 0xc0c4c8, bg, 0, 1.75, 0); if (!(G.props && G.props.boilerUnit)) toScene(bg);

    s = seat(-0.3, -0.9);
    person('alina', 'Алина', { h: 1.67, hair: 0x141116, style: 'long', shirt: 0xf4f1ea, pants: 0x2f3d66, shoe: 0xd9d9e0 },
      [wp('hall', -0.32, -0.3, 'read', 9), wp('living', -0.25, -0.05, 'phone', 6), wp('corridor', 0.2, -0.2, 'phone', 4), s], s, 0.85);
    s = seat(0.45, -0.9);
    var bed = anchors.bed;
    person('polina', 'Полина', { h: 1.65, hair: 0x6b4024, style: 'pony', shirt: 0xf08bb4, pants: 0x5566a8, shoe: 0xffffff },
      [at('bed', 0, 0, 'lie', 18, { y: bed.floor, yaw: 0 }), at('radiator', -2.4, 0.9, 'phone', 6), wp('kitchen', 0.1, 0.3, 'phone', 3), s], s, 0.8);
    s = seat(-1.0, -0.9);
    person('denis', 'Денис', { h: 1.70, hair: 0x5b371f, style: 'short', shirt: 0x3c8f6a, pants: 0x34353f, shoe: 0xe0e0e0 },
      [wp('living', 0.25, -0.2, 'phone', 7), s, wp('corridor', -0.2, 0.3, 'phone', 5), wp('yard', -0.1, -0.2, 'idle', 4)], s, 0.95);
    s = seat(-0.9, 0.95);
    person('veronika', 'Вероника', { h: 1.62, w: 1.1, hair: 0x7a3a22, style: 'bob', shirt: 0xb83256, pants: 0x2d2a36, apron: 0xffffff },
      [wp('kitchen', 0.28, 0.05, 'cook', 7), s, wp('kitchen', -0.1, 0.25, 'idle', 3), wp('yard', 0.2, -0.3, 'idle', 4)], s);
    s = seat(1.75, 0);
    person('valera', 'Валера', { h: 1.75, w: 1.15, shoulder: 1.08, hair: 0x4a3b2c, style: 'short', shirt: 0x3a5a80, pants: 0x2c2c30, mustache: true },
      [wp('yard', 0, 0.1, 'work', 6), wp('yard', 0.3, -0.15, 'idle', 3), wp('kitchen', -0.05, 0.05, 'idle', 3), s], s);
    s = seat(0.9, 0.95);
    person('ira', 'Ира', { h: 1.67, hair: 0xc59a58, style: 'long', shirt: 0x2f9a9e, pants: 0x3a3f55 },
      [wp('irinaRoom', -0.3, 0.2, 'phone', 5), wp('kitchen', 0.15, 0.2, 'cook', 6), s, wp('yard', -0.3, -0.1, 'idle', 4)], s);
    s = seat(-0.3, 0.95);
    person('violetta', 'Виолетта', { h: 1.62, hair: 0x2b1a16, style: 'long', shirt: 0x8d5bd1, pants: 0x222430 },
      [wp('kitchen', -0.15, 0.1, 'cook', 4), s, wp('hall', 0.32, -0.3, 'phone', 5), wp('yard', 0.1, 0.2, 'idle', 4)], s);
    s = seat(0.3, 0.95);
    person('sasha', 'Саша', { h: 1.86, w: 1.12, shoulder: 1.16, hair: 0x4a3420, style: 'hedgehog', shirt: 0x56633a, pants: 0x3f4a2c, shoe: 0x1b1b1b },
      [wp('yard', -0.2, 0.2, 'work', 7), wp('yard', 0.25, 0.25, 'attention', 3), wp('kitchen', 0.05, -0.02, 'idle', 3), s], s, 1.05);
  }

  /* ---------- ДВИЖЕНИЕ ---------- */
  function route(n, to) {
    var from = n.root.position;
    if (G.findPath) { var p = G.findPath(from.clone(), to, n); if (p && p.length) return p.concat([to]); }
    if (G.doors && G.doors.length) {
      var a = roomAt(from) || 'yard', b = to.room || roomAt(to) || 'yard';
      if (a !== b) {
        var q = [[a, []]], seen = {}; seen[a] = 1;
        while (q.length) {
          var cur = q.shift();
          if (cur[0] === b) return cur[1].concat([to]);
          G.doors.forEach(function (d) {
            var nx = d.a === cur[0] ? d.b : (d.b === cur[0] ? d.a : null);
            if (nx && !seen[nx]) { seen[nx] = 1; q.push([nx, cur[1].concat([{ x: d.x, y: room(nx).y, z: d.z }])]); }
          });
        }
      }
    }
    return [to];
  }

  // Плавный шаг к точке. Возвращает true, когда пришли.
  function moveTo(n, to, speed, dt, stop) {
    var p = n.root.position, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
    stop = stop || 0.08;
    var ty = to.y !== undefined ? to.y : p.y;
    if (d < 0.9 || Math.abs(ty - p.y) > 1.5) p.y = lerp(p.y, ty, damp(7, dt));
    else p.y = lerp(p.y, roomAt(p) ? room(roomAt(p)).y : ty, damp(5, dt));
    if (G.getGroundHeight && d >= 0.9) p.y = G.getGroundHeight(p.x, p.z);
    if (d <= stop) { n.v = lerp(n.v, 0, damp(10, dt)); return true; }
    n.v = lerp(n.v, speed * Math.min(1, 0.35 + d), damp(6, dt));
    var step = Math.min(n.v * dt, d);
    p.x += dx / d * step; p.z += dz / d * step;
    face(n, to, dt, 9);
    return false;
  }
  function face(n, to, dt, rate) {
    var p = n.root.position;
    if (Math.abs(to.x - p.x) + Math.abs(to.z - p.z) < 0.01) return;
    n.yaw = angleLerp(n.yaw, Math.atan2(to.x - p.x, to.z - p.z), damp(rate || 7, dt));
  }

  function follow(n, dt, speedMul) {
    var w = n.override || n.waypoints[n.wi];
    if (n.cur !== w) { n.cur = w; n.path = route(n, w); n.arrived = false; n.wait = w.dur; }
    if (!n.arrived) {
      n.act = 'walk';
      if (moveTo(n, n.path[0], n.speed * (speedMul || 1), dt)) {
        n.path.shift();
        if (!n.path.length) { n.arrived = true; n.act = w.act; }
      }
    } else {
      n.v = lerp(n.v, 0, damp(10, dt));
      n.act = w.act;
      var p = n.root.position;
      p.x = lerp(p.x, w.x, damp(3, dt)); p.y = lerp(p.y, w.y, damp(6, dt)); p.z = lerp(p.z, w.z, damp(3, dt));
      if (w.yaw !== undefined) n.yaw = angleLerp(n.yaw, w.yaw, damp(6, dt));
      else if (w.face) face(n, anchors.fridge, dt, 4);
      n.wait -= dt;
      if (n.wait <= 0 && !n.override) { n.wi = (n.wi + 1) % n.waypoints.length; }
    }
  }

  /* ---------- ИИ ---------- */
  function familyAI(n, dt) {
    if (n.id === 'barmaley') {
      var foe = null, pp = playerPos(), best = 4.5;
      list.forEach(function (e) {
        if (e.hostile && e.angry && !e.down && e.hp > 0 && pp && flat(e.root.position, pp) < best && sameFloor(e.root.position, n.root.position) && flat(e.root.position, n.root.position) < 9) { foe = e; best = flat(e.root.position, pp); }
      });
      if (foe) {                                   // помогает Тёмке в драке
        n.cur = null; n.act = 'walk';
        if (moveTo(n, foe.root.position, 2.4, dt, 0.55)) {
          n.act = 'attack'; face(n, foe.root.position, dt, 12);
          if (S.time > (n.hitAt || 0)) { n.hitAt = S.time + 1.1; damage(foe, 8, n); say(n, 'Тёмка, я с тобой! Получай, за нашу миску!', 7); }
        }
        return;
      }
      if (S.foodOn && !n.override) {
        var b = at('bowl', -0.28, 0.05, 'eat', 4);
        n.act = 'walk';
        if (moveTo(n, b, 2.0, dt)) {
          n.act = 'eat'; face(n, anchors.bowl, dt); S.eat += dt;
          say(n, 'Ням-ням-ням! Я первый увидел!', 20);
          if (S.eat > 6) { S.foodOn = false; n.cur = null; }
        }
        return;
      }
    }
    var sib = n.id === 'bantik' && !n.override ? byId[n.sib] : null;
    if (sib && !sib.arrived && flat(n.root.position, sib.root.position) < 4 && sameFloor(n.root.position, sib.root.position)) {
      n.cur = null; n.act = 'walk'; moveTo(n, sib.root.position, n.speed * 1.08, dt, 0.3);   // догонялки
    } else follow(n, dt);
    if (n.type === 'kitten' && !n.override) {
      if (Math.random() < dt * 0.06) say(n, pick(['Пи-и! Не догонишь!', 'Мя-а-а! Тёмка, играй с нами!', 'Пик! Ёлочный шарик!']), 12);
    } else if (Math.random() < dt * 0.025) {
      say(n, n.id === 'iriska' ? pick(['Мр-р... чую колбаску.', 'Где-то открыли сметану...']) : pick(['Мяу! Холодильник, откройся!', 'Я не толстый, я выросший здоровым!']), 20);
    }
  }

  function baikalAI(n, dt) {
    var p = n.root.position, stranger = null, pp = playerPos();
    list.forEach(function (e) { if (e.hostile && !e.down && e.id !== 'buran' && sameFloor(p, e.root.position) && flat(p, e.root.position) < 6) stranger = e; });
    n.wag = !!pp && flat(p, pp) < 3.5 && sameFloor(p, pp) && !stranger;
    if (stranger) {
      n.cur = null;
      var t = { x: Math.max(n.pen.x - n.pen.w / 2, Math.min(n.pen.x + n.pen.w / 2, stranger.root.position.x)), y: p.y, z: Math.max(n.pen.z - n.pen.d / 2, Math.min(n.pen.z + n.pen.d / 2, stranger.root.position.z)) };
      n.act = moveTo(n, t, 2.0, dt) ? 'bark' : 'walk';
      face(n, stranger.root.position, dt, 6);
      say(n, 'Р-р-ргав! Чужой у двора! Пшёл вон!', 6);
    } else {
      follow(n, dt);
      if (n.wag && n.arrived && n.act !== 'lie') { face(n, pp, dt, 4); say(n, 'Гав! А, это ты, малец. Заходи, расскажешь новости.', 18); }
    }
  }

  function tosyaAI(n, dt) {
    var p = n.root.position, rad = anchors.radiator, pol = byId.polina, pp = playerPos();
    var guard = pol && sameFloor(p, pol.root.position) && (inRoom(pol.root.position, 'hallway') || flat(pol.root.position, p) < 2);
    if (guard && !n.guard) say(n, 'ГАВ-ГАВ-ГАВ! Это МОЯ Полина! Никого не подпущу!', 4);
    n.guard = n.angry = guard;
    var reach = n.leashLen;
    if (guard) {
      n.wag = false;
      var target = null, best = reach + 1.4;
      var cand = list.filter(function (o) { return o !== n && o !== pol && o.root.visible && o.id !== 'barrel'; }).map(function (o) { return o.root.position; });
      if (pp) cand.push(pp);
      cand.forEach(function (c) {
        var d = Math.hypot(c.x - rad.x, c.z - rad.z);
        if (sameFloor(c, p) && d < best) { best = d; target = c; }
      });
      if (pp && sameFloor(pp, p) && Math.hypot(pp.x - rad.x, pp.z - rad.z) < reach + 0.5) target = pp;
      n.cur = null;
      if (target) {
        var arrived = moveTo(n, { x: target.x, y: rad.floor, z: target.z }, 2.4, dt, 0.45);
        face(n, target, dt, 12);
        n.act = arrived ? 'attack' : 'walk';
        if (target === pp && flat(p, pp) < 0.65) { n.act = 'attack'; hurtPlayer(n, 8); say(n, 'АМ! Ав-ав! Кусь за лапу!', 2.5); }
        else say(n, 'Р-р-гав! Гав! Назад!', 3);
      } else {
        n.act = 'bark'; if (pp) face(n, pp, dt);
        say(n, 'Гав! Гав!', 4);
      }
      list.forEach(function (o) {                  // никто не суётся в радиус поводка
        if (o === n || o === pol || o.model.kind !== 'quad' || !sameFloor(o.root.position, p)) return;
        var d = flat(o.root.position, p);
        if (d < 0.5 && d > 0.001) { o.root.position.x += (o.root.position.x - p.x) / d * (0.5 - d); o.root.position.z += (o.root.position.z - p.z) / d * (0.5 - d); }
      });
    } else {
      follow(n, dt);
      var near = pp && sameFloor(pp, p) && flat(p, pp) < 2.5;
      n.wag = true;
      if (near && n.arrived) { face(n, pp, dt); say(n, 'Тяв! Привет, котик! Почеши за ушком?', 16); }
    }
    var dx = p.x - rad.x, dz = p.z - rad.z, len = Math.hypot(dx, dz);
    if (len > reach) { p.x = rad.x + dx / len * reach; p.z = rad.z + dz / len * reach; }
  }

  var vA, vB, vC, vD, UP;
  function updateLeash(n) {
    var p = n.root.position, m = n.model;
    var fwd = m.headZ - 0.09;
    vB.set(p.x + Math.sin(n.yaw) * fwd, p.y + m.headY - 0.05 + m.rig.position.y, p.z + Math.cos(n.yaw) * fwd);
    var tension = Math.min(1, Math.hypot(p.x - anchors.radiator.x, p.z - anchors.radiator.z) / n.leashLen);
    var sag = n.guard ? 0 : (1 - tension) * 0.22 + 0.02, N = n.leash.length;
    vC.copy(n.hook);
    for (var i = 1; i <= N; i++) {
      var t = i / N;
      vA.copy(n.hook).lerp(vB, t);
      vA.y = Math.max(anchors.radiator.floor + 0.02, vA.y - Math.sin(t * Math.PI) * sag);
      var s = n.leash[i - 1];
      vD.subVectors(vA, vC);
      var L = vD.length();
      s.position.copy(vC).addScaledVector(vD, 0.5);
      s.scale.set(1, Math.max(L, 0.001), 1);
      s.quaternion.setFromUnitVectors(UP, vD.normalize());
      vC.copy(vA);
    }
  }

  function damage(e, amount, by) {
    if (!e || !e.hostile || e.down || e.maxHp <= 0) return false;
    e.hp -= amount; e.flash = 0.25; e.mode = 'recoil'; e.modeT = 0.45; e.angry = true;
    var src = by && by.root ? by.root.position : playerPos();
    if (src) { var dx = e.root.position.x - src.x, dz = e.root.position.z - src.z, l = Math.hypot(dx, dz) || 1; e.kx = dx / l * 3; e.kz = dz / l * 3; }
    if (e.hp <= 0) {
      e.down = S.time + 35; e.angry = false;
      say(e, 'Мя-а-у... ладно, сдаюсь! Отступаем!', 1);
      emit('npc:defeated', { id: e.id });
      if (G.onEnemyDefeated) G.onEnemyDefeated(e);
    }
    return true;
  }

  function enemyAI(n, dt) {
    var p = n.root.position, pp = playerPos(), home = n.waypoints[0];
    if (n.down) {                                   // побеждён: убегает и отсыпается
      n.act = moveTo(n, home, n.run, dt) ? 'sleep' : 'walk';
      if (S.time > n.down) { n.down = 0; n.hp = n.maxHp; n.cur = null; n.mode = 'route'; }
      return;
    }
    if (n.id === 'fox') {
      var scared = null;
      list.forEach(function (o) { if ((o.type === 'human' || o.type === 'baikal') && flat(o.root.position, p) < 2.5 && sameFloor(p, o.root.position)) scared = o; });
      if (scared) {
        n.cur = null; n.act = 'walk'; n.angry = false;
        var r = room('coop');
        moveTo(n, { x: r.x - r.w * 0.8, y: r.y, z: r.z + (scared.root.position.z > p.z ? -1 : 1) * r.d * 0.6 }, n.run, dt);
        return;
      }
    }
    var d = pp ? flat(p, pp) : 99;
    var sees = pp && sameFloor(p, pp) && inRoom(pp, n.home, 2) && d < n.sight * (isStealth() ? 0.45 : 1);
    if (n.mode === 'route') {
      if (sees) { n.mode = 'chase'; n.angry = true; say(n, n.cry, 8); }
      else { n.angry = false; follow(n, dt); }
      return;
    }
    n.cur = null;
    if (!pp || !sameFloor(p, pp) || !inRoom(pp, n.home, 3.5)) { n.mode = 'route'; n.angry = false; return; }
    n.modeT = (n.modeT || 0) - dt;
    if (n.mode === 'chase') {
      n.act = 'walk';
      var side = (n.id.charCodeAt(n.id.length - 1) % 3 - 1) * 0.5;    // окружают с разных сторон
      var ring = d > 1.6 ? { x: pp.x + side, y: p.y, z: pp.z - side } : pp;
      moveTo(n, ring, n.run, dt, 0.7);
      face(n, pp, dt, 10);
      if (d < 1.1) { n.mode = 'windup'; n.modeT = rand(0.35, 0.7); }
    } else if (n.mode === 'windup') {
      n.act = 'crouch'; face(n, pp, dt, 12);
      if (n.modeT <= 0) {
        n.mode = 'lunge'; n.modeT = 0.32; n.bit = false;
        var ld = d || 1; n.kx = (pp.x - p.x) / ld * 4; n.kz = (pp.z - p.z) / ld * 4;
      }
    } else if (n.mode === 'lunge') {
      n.act = 'attack'; p.x += n.kx * dt; p.z += n.kz * dt;
      if (!n.bit && d < 0.6) { n.bit = true; hurtPlayer(n, n.dmg); }
      if (n.modeT <= 0) { n.mode = 'recoil'; n.modeT = 0.5; n.kx *= -0.55; n.kz *= -0.55; }
    } else {                                        // отскок
      n.act = 'crouch'; p.x += (n.kx || 0) * dt; p.z += (n.kz || 0) * dt;
      n.kx *= 1 - damp(4, dt); n.kz *= 1 - damp(4, dt); face(n, pp, dt, 8);
      if (n.modeT <= 0) n.mode = 'chase';
    }
    var h = room(n.home);
    p.x = Math.max(h.x - h.w / 2 - 1.5, Math.min(h.x + h.w / 2 + 1.5, p.x));
    p.z = Math.max(h.z - h.d / 2 - 1.5, Math.min(h.z + h.d / 2 + 1.5, p.z));
  }

  function buranAI(n, dt) {
    var p = n.root.position, pp = playerPos();
    var d = pp ? flat(p, pp) : 99, inside = pp && inRoom(pp, n.home, 0.4);
    var sees = false, hears = false;
    if (pp && sameFloor(p, pp)) {
      var ang = Math.atan2(pp.x - p.x, pp.z - p.z) - n.yaw;
      ang = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)));
      sees = d < n.sight * (isStealth() ? 0.55 : 1) && ang < 0.9;
      var moved = S.lastP ? Math.hypot(pp.x - S.lastP.x, pp.z - S.lastP.z) / Math.max(dt, 0.001) : 0;
      hears = !isStealth() && moved > 0.5 && d < n.hear;
    }
    if (sees || hears) n.alert = Math.min(1, n.alert + dt * (sees ? 1.4 : 0.7));
    else n.alert = Math.max(0, n.alert - dt * 0.3);
    n.cone.material.color.setHex(n.alert > 0.95 ? 0xff3322 : n.alert > 0.3 ? 0xff9922 : 0xffdd55);
    n.cone.material.opacity = 0.08 + n.alert * 0.14;
    if (n.alert > 0.95 && inside) { n.angry = true; say(n, 'ГРРР-ГАВ!!! ЧУЖАК НА МОЁМ УЧАСТКЕ!', 6); }
    if (!inside || n.alert <= 0) n.angry = false;
    if (n.angry) {
      n.cur = null;
      n.act = moveTo(n, pp, n.run, dt, 0.9) ? 'attack' : 'walk';
      face(n, pp, dt, 8);
      if (flat(p, pp) < 1.15) hurtPlayer(n, n.dmg);
    } else if (n.alert > 0.3 && pp) {
      n.cur = null; n.act = 'idle'; n.v = 0; face(n, pp, dt, 2.5);
      say(n, 'Ррр... кто здесь шуршит?', 7);
    } else follow(n, dt);
  }

  function humanAI(n, dt) {
    var pp = playerPos(), p = n.root.position;
    if (n.id === 'babushka' && pp) {
      var r = roomAt(pp);
      var forbidden = HATA.indexOf(r) >= 0 && !isStealth() && sameFloor(p, pp);
      var d = flat(p, pp);
      var dot = d > 0.01 ? (Math.sin(n.yaw) * (pp.x - p.x) + Math.cos(n.yaw) * (pp.z - p.z)) / d : 1;
      var los = G.hasLineOfSight ? G.hasLineOfSight(p, pp) : (roomAt(p) === r || d < 3);
      if (!n.chasing && forbidden && los && S.time > (n.calm || 0) && (d < 2 || (d < 6 && dot > 0.3))) {
        n.chasing = true; n.nextSay = 0; S.nextSub = 0;
        say(n, 'А ну брысь из хаты, опять цветы раскопаешь!', 4);
        emit('npc:caught', { by: 'babushka' });
        if (G.onStealthFail) G.onStealthFail(n);
      }
      if (n.chasing) {
        if (!forbidden) { n.chasing = false; n.cur = null; n.calm = S.time + 3; say(n, 'То-то же! Сиди на кухне.', 3); }
        else {
          n.cur = null; n.act = 'shoo';
          moveTo(n, pp, 2.1, dt, 0.7);
          say(n, pick(['Брысь, кому говорю!', 'Ах ты ж разбойник усатый!', 'Веником сейчас получишь!']), 3);
          if (flat(p, pp) < 0.85) {
            var k = wp('kitchen', 0, 0.15);
            if (G.onBabushkaCatch) G.onBabushkaCatch(k);
            else pp.set(k.x, k.y + (pp.y - p.y > 0 ? pp.y - p.y : 0), k.z);
            n.chasing = false; n.calm = S.time + 5; n.nextSay = 0;
            say(n, 'Вот тебе кухня — там и сиди!', 4);
          }
          return;
        }
      }
    }
    follow(n, dt);
    if (n.id === 'polina' && n.arrived && n.act === 'phone' && byId.tosya && flat(p, byId.tosya.root.position) < 2.5) face(n, byId.tosya.root.position, dt, 3);
    if (Math.random() < dt * 0.012 && AMBIENT[n.id]) say(n, pick(AMBIENT[n.id]), 30);
  }

  var AMBIENT = {
    babushka: ['Ох, котёл опять гудит...', 'Холодец сам себя не сварит!'],
    alina: ['Так... дворецкий врёт. Это видно с третьей главы.', 'Ещё одна глава и спать.'],
    polina: ['Ну ещё пять минуточек полежу...', 'Тосенька, ты где моя булочка?'],
    denis: ['Ага, скрестил руки — значит, что-то скрывает!', 'Зрачки расширились. Интересно...'],
    veronika: ['Оливье режем крупно или мелко?'], valera: ['Где моя отвёртка? Гирлянда опять мигает.'],
    ira: ['Мандарины не трогать до праздника!'], violetta: ['Какая ёлочка выйдет красивая!'],
    sasha: ['Подъём за сорок пять секунд — это вам не шутки.', 'Снег расчистить? Есть!']
  };

  /* ---------- АНИМАЦИЯ ---------- */
  function animQuad(n, dt) {
    var m = n.model, a = n.act, k = damp(9, dt), t = S.time;
    var walking = a === 'walk' && n.v > 0.08;
    n.phase += dt * (walking ? 3 + n.v * 6 / Math.max(0.55, m.L * 2) : 1.6);
    var rigY = 0, tilt = 0, hy = m.headY, hz = m.headZ, hx = 0, jaw = 0, roll = 0;
    var lr = [0, 0, 0, 0], ls = [1, 1, 1, 1];
    var breath = Math.sin(t * 2.2 + n.phase * 0.1) * 0.022;
    if (walking) {
      var sw = Math.sin(n.phase), amp = n.v > 1.5 ? 0.85 : 0.55;
      lr = n.v > 1.5 ? [sw * amp, Math.sin(n.phase + 0.5) * amp, -sw * amp, -Math.sin(n.phase + 0.5) * amp] : [sw * amp, -sw * amp, -sw * amp, sw * amp];
      rigY = Math.abs(Math.cos(n.phase)) * m.H * 0.14;
      hy += Math.sin(n.phase * 2) * 0.008;
    } else if (a === 'sit') {
      tilt = -0.48; lr = [0, 0, -1.3, -1.3]; ls = [1.06, 1.06, 0.55, 0.55]; hy += m.L * 0.2; hz -= m.L * 0.1;
    } else if (a === 'lie' || a === 'sleep') {
      rigY = -m.H * 0.82; lr = [-1.35, -1.35, -1.4, -1.4]; ls = [0.75, 0.75, 0.65, 0.65];
      if (a === 'sleep') { hy -= m.R * 0.95; hx = 0.25; roll = 0.25; breath *= 2; }
    } else if (a === 'sniff' || a === 'eat') {
      hy -= m.R * 1.1; hz += m.R * 0.15; tilt = 0.14;
      hx = 0.55 + Math.sin(t * (a === 'eat' ? 11 : 6)) * 0.08;
      jaw = a === 'eat' ? Math.abs(Math.sin(t * 11)) * 0.35 : 0;
    } else if (a === 'bark') {
      var b = Math.max(0, Math.sin(t * 11));
      hx = -0.3 * b; jaw = b * 0.65; rigY = b * 0.025;
    } else if (a === 'attack') {
      var c = Math.sin(t * 13);
      rigY = Math.max(0, c) * m.H * 0.35; hz += Math.max(0, c) * m.R * 0.5; jaw = 0.3 + Math.abs(c) * 0.4;
      lr = [-0.5 - c * 0.5, -0.5 + c * 0.5, 0.35, 0.35];
    } else if (a === 'crouch') {
      rigY = -m.H * 0.32; lr = [-0.45, -0.45, 0.45, 0.45]; tilt = 0.12; hy -= m.R * 0.35; jaw = 0.2;
    }
    if (n.talking) jaw = Math.abs(Math.sin(t * 9)) * 0.3;
    m.rig.position.y = lerp(m.rig.position.y, rigY, walking ? damp(25, dt) : k);
    m.torso.rotation.x = lerp(m.torso.rotation.x, tilt, k);
    m.torso.scale.set(1 + breath, 1 + breath, 1);
    m.legs.forEach(function (l, i) {
      l.rotation.x = lerp(l.rotation.x, lr[i], walking ? damp(30, dt) : k);
      l.scale.y = lerp(l.scale.y, ls[i], k);
    });
    m.head.position.y = lerp(m.head.position.y, hy, k);
    m.head.position.z = lerp(m.head.position.z, hz, k);
    m.head.rotation.x = lerp(m.head.rotation.x, hx, k);
    m.head.rotation.z = lerp(m.head.rotation.z, roll, k);
    m.head.rotation.y = lerp(m.head.rotation.y, (a === 'sit' || a === 'idle') && !n.talking ? Math.sin(t * 0.7 + n.phase * 0.2) * 0.55 : 0, damp(3, dt));
    m.jaw.rotation.x = jaw;

    var blink = a === 'sleep' || ((t + n.seed) % 4.1) < 0.13 ? 0.1 : 1;
    m.eyes.forEach(function (e) { e.scale.y = blink; });
    m.ears.forEach(function (e, i) { e.rotation.x = ((t * 1.3 + n.seed + i * 2) % 6) < 0.2 ? -0.25 : (n.angry ? -0.55 : 0); });

    var wag = n.wag || (n.type === 'tosya' && !n.guard);
    var up = n.angry ? 0.95 : wag ? 0.55 : (a === 'walk' ? 0.6 : 0.2);
    if (a === 'sit') up = -0.25;
    var curl = a === 'sleep' || a === 'lie';
    m.tailBase.rotation.x = lerp(m.tailBase.rotation.x, curl ? -0.35 : up, k);
    m.tail.forEach(function (s, i) {
      var sway = wag ? Math.sin(t * 13 - i * 0.45) * 0.24 : Math.sin(t * 2.4 + n.seed - i * 0.6) * 0.13;
      s.rotation.y = lerp(s.rotation.y, curl ? 0.48 : sway, damp(wag ? 30 : 7, dt));
      s.rotation.x = lerp(s.rotation.x, curl ? -0.04 : (a === 'sit' ? 0.06 : 0.11), k);
    });
  }

  function animHuman(n, dt) {
    var m = n.model, a = n.act, t = S.time, k = damp(8, dt);
    var walking = (a === 'walk' || a === 'shoo') && n.v > 0.08;
    n.phase += dt * (walking ? 1.5 + n.v * 4.2 : 1);
    var leg = [0, 0], knee = [0, 0], ax = [0, 0], az = [-0.08, 0.08], el = [-0.15, -0.15];
    var rigY = 0, rigX = 0, rigZ = 0, torsoX = 0, headX = 0, headY = 0;
    if (walking) {
      var s = Math.sin(n.phase), c = Math.cos(n.phase);
      leg = [s * 0.5, -s * 0.5]; knee = [Math.max(0, -c) * 0.8, Math.max(0, c) * 0.8];
      ax = [-s * 0.4, s * 0.4]; rigY = Math.abs(c) * 0.028; torsoX = 0.05;
      if (a === 'shoo') { ax[1] = -2.3 + Math.sin(t * 12) * 0.5; el[1] = -0.4; torsoX = 0.18; }
    } else if (a === 'sit') {
      rigY = 0.52 - m.hipY; leg = [-1.5, -1.5]; knee = [1.5, 1.5]; ax = [-0.45, -0.45]; el = [-0.9, -0.9];
      if (S.feast && Math.sin(t * 1.3 + n.seed) > 0.6) { ax[1] = -1.0; el[1] = -1.7; }
      headY = Math.sin(t * 0.6 + n.seed) * 0.5;
    } else if (a === 'lie') {
      rigX = -Math.PI / 2; rigY = 0.66; rigZ = m.h * 0.47;
      ax = [-0.35, -0.75]; el = [-1.0, -1.65]; knee[0] = 0.15; leg[0] = -0.1; headX = 0.3;
    } else if (a === 'read') {
      ax = [-0.45, -0.45]; el = [-1.25, -1.25]; az = [0.05, -0.05]; headX = 0.35;
    } else if (a === 'phone') {
      ax[1] = -0.4; el[1] = -1.5; az[1] = -0.12; headX = 0.38;
      el[1] += Math.sin(t * 7) * 0.025;
    } else if (a === 'cook') {
      ax = [-0.7, -0.7]; el = [-0.8 + Math.sin(t * 5) * 0.2, -0.8 + Math.cos(t * 5) * 0.3]; headX = 0.3; torsoX = 0.08;
    } else if (a === 'work') {
      var w = Math.sin(t * 2.6);
      torsoX = 0.28 + w * 0.2; ax = [-0.8 - w * 0.4, -0.8 - w * 0.4]; el = [-0.4, -0.4];
    } else if (a === 'inspect') {
      torsoX = 0.3; headX = 0.1; headY = Math.sin(t * 1.4) * 0.4; ax = [0.3, 0.3];
    } else if (a === 'attention') {
      az = [0, 0];
    } else {
      headY = Math.sin(t * 0.5 + n.seed) * 0.5;
      ax = [Math.sin(t + n.seed) * 0.04, -Math.sin(t + n.seed) * 0.04];
    }
    if (n.talking) {
      headY = 0; headX = 0.12;
      if (a !== 'sit' && a !== 'lie') { ax[1] = -0.55 + Math.sin(t * 3) * 0.25; el[1] = -1.0 + Math.cos(t * 4) * 0.25; }
    }
    var lk = walking ? damp(25, dt) : k;
    for (var i = 0; i < 2; i++) {
      m.legs[i].rotation.x = lerp(m.legs[i].rotation.x, leg[i], lk);
      m.knees[i].rotation.x = lerp(m.knees[i].rotation.x, knee[i], lk);
      m.arms[i].rotation.x = lerp(m.arms[i].rotation.x, ax[i], lk);
      m.arms[i].rotation.z = lerp(m.arms[i].rotation.z, az[i], k);
      m.elbows[i].rotation.x = lerp(m.elbows[i].rotation.x, el[i], k);
    }
    m.rig.position.y = lerp(m.rig.position.y, rigY, walking ? damp(20, dt) : k);
    m.rig.position.z = lerp(m.rig.position.z, rigZ, k);
    m.rig.rotation.x = lerp(m.rig.rotation.x, rigX, k);
    m.torso.rotation.x = lerp(m.torso.rotation.x, torsoX, k);
    m.torso.scale.z = 1 + Math.sin(t * 1.8 + n.seed) * 0.02;
    m.head.rotation.x = lerp(m.head.rotation.x, headX, k);
    m.head.rotation.y = lerp(m.head.rotation.y, headY, damp(3, dt));
    m.mouth.scale.y = n.talking ? 1 + Math.abs(Math.sin(t * 10)) * 2.2 : 1;
    var blink = ((t + n.seed) % 3.7) < 0.12 ? 0.1 : 1;
    m.eyes.forEach(function (e) { e.scale.y = blink; });
    m.phone.visible = !n.talking && (a === 'phone' || a === 'lie');
    m.book.visible = !n.talking && a === 'read';
    n.lbl.position.y = a === 'lie' ? 1.3 : m.top + rigY;
  }

  /* ---------- ДИАЛОГИ: ТЕКСТЫ ---------- */
  var NEWS = [
    ['До Нового года ещё есть время, но суета уже началась.', 'Старый чемодан СССР на чердаке кто-то недавно двигал.'],
    ['Из кладовки достали коробку с игрушками.', 'В Подвале №1 по ночам что-то скребётся.'],
    ['Гирлянду распутали только наполовину.', 'Говорят, крысы таскают в подвал всё блестящее.'],
    ['Ёлку уже принесли, пахнет на весь дом!', 'За белым котлом сквозит, будто там щель.'],
    ['Мандарины спрятали, но я чую где.', 'На чердаке лежат газеты 1980-х и чей-то красный альбом.'],
    ['Бабушка поставила варить холодец.', 'Банда Шрама что-то вынюхивает у нашего забора.'],
    ['Стол в Большом Зале уже раздвинули.', 'В альбоме есть фото чёрного кота под Гигантской Берёзой.'],
    ['Все ищут подарки и делают вид, что не ищут.', 'У курятника видели рыжий хвост. Лиса кружит!'],
    ['Оливье режут тазами, до курантов рукой подать.', 'По ночам у берёзы горят два жёлтых глаза...'],
    ['Праздник вот-вот! Все бегают как ошпаренные.', 'Берёза и веранда ждут кого-то очень важного. Того, кто знает твоего отца.']
  ];
  // m — настроение, s — секреты, h — учёба/книги/праздник, f — еда, p — игра; qs/qh — уточняющие ветки
  var D = {
    iriska: { m: ['Мр-р. Обхожу кухню: вдруг кто уронит колбаску.', 'Хитрю потихоньку, сынок. Без хитрости в этом доме похудеешь.', 'Котят умыла, Бармалея отругала. Можно и на охоту за сметаной.', 'Настроение пушистое: в котельной сегодня тепло.'],
      s: ['В котельной за трубами есть лаз. Оттуда слышно всё, что говорят на кухне.', 'Чердак помнит старых хозяев. Там сундук с вещами из СССР и очень много пыли.', 'В Подвале №1 правит Крысиный Король. Один туда не ходи.', 'Про твоего отца спросишь позже... Когда подрастёшь.'],
      h: ['Учиться надо одному: делать глаза несчастнее, когда открывают холодильник.', 'Праздник хорош тем, что со стола часто падает. Дежурь снизу!'],
      f: ['Держи хвостик сосиски. Припрятала на чёрный день. Никому!', 'Вынюхала крошку сыра за холодильником. Уступаю ребёнку.'],
      p: ['Мр-р-р... Иди, за ушком умою.', 'Поиграем в засаду: ты ждёшь у миски, я отвлекаю бабушку.'],
      qs: ['А кто мой отец?', 'Большой, чёрный и гордый. Ушёл заправлять всеми котами района. Шрам у глаза получил, защищая нас. Больше пока не скажу.'],
      qh: ['Научи хитрить', 'Правило первое: сначала потрись, потом мяукни. Правило второе: в хату — только крадучись, на мягких лапах.'] },
    barmaley: { m: ['Голодный! Я всегда голодный, но сейчас особенно.', 'Охраняю холодильник. Метр восемьдесят пять чистого счастья!', 'Отлично! Меня не продали: вырос здоровый и привык к дому.', 'Сонный. Поел бы и лёг на оранжевый диван. Или наоборот.'],
      s: ['За диваном потеряна котлета прошлого года. Это главный секрет.', 'В Подвале №1 крысы прячут сухари. Пойдём отбивать вместе!', 'Банда Шрама боится, когда мы нападаем вдвоём.', 'На чердаке есть старая банка с надписью «ТУШЁНКА». Я мечтаю.'],
      h: ['Я учусь открывать холодильник. Пока на тройку.', 'Новый год — это когда колбаса стоит без охраны целых двенадцать ударов курантов!'],
      f: ['Поделиться?.. Ладно. Но только потому, что ты брат. Вот половинка.', 'Я всё съел. Прости. Стой, за щекой осталась!'],
      p: ['Бодаемся! Ой, ты полегче, я только поел.', 'Мр-р. Если что — зови в драку, я прикрою.'],
      qs: ['Поможешь в драке?', 'Всегда! Если Шрам, Клык или Бочка рядом с тобой — я прибегу сам.'],
      qh: ['Как открыть холодильник?', 'Нужен разбег, два котёнка как лестница и чтобы бабушка была в котельной.'] },
    mishka: { m: ['Пи-и! Я бегал! Много! Ещё буду!', 'Мне два месяца, я уже взрослый. Почти.', 'Бантик кусает мне хвост!', 'Хочу спать на диване под боком у мамы.'],
      s: ['Под белой батареей лежит пуговица. Тсс!', 'Я видел в котельной паука. Огромного, как я!', 'Мы родились второго ноября. Мама говорит, в ту ночь кто-то чёрный сидел у окна.', 'Из подвала пахнет крысами. Фу!'],
      h: ['А что такое Новый год? Он вкусный?', 'На ёлке шарики! Я все уроню!'], f: ['Пи-и, вот крошечка. Сам не доел.', 'У мамы молочко, а у меня только комочек из миски.'],
      p: ['Догонялки! Ты вода!', 'Мр-мр-мр... (обнимает лапками)'], qs: ['Кто сидел у окна?', 'Не знаю! У него глаза как два фонарика.'], qh: ['Что подарить тебе?', 'Бантик на верёвочке! Только не сестру, а настоящий.'] },
    bantik: { m: ['Мяу! Я самая быстрая чёрненькая в доме!', 'Ловлю хвост. Он первый начал!', 'Мишка опять уснул в тапке.', 'Всё хорошо, только миска пустая.'],
      s: ['Если сидеть тихо под столом, узнаешь все тайны взрослых.', 'В щель у котла дует холодный ветер. Там ход!', 'Бабушка прячет ключ в кармане фартука.', 'Во дворе ночью кто-то большой и чёрный смотрел на наш дом.'],
      h: ['Праздник — это много ног под столом. Весело!', 'Алина читает, а я лежу на книжке. Помогаю.'], f: ['На! Это был фантик. Но шуршит вкусно.', 'Поделюсь крошкой рыбки.'],
      p: ['Прыг на спину! Ха!', 'Пур-р... только хвост не трогай.'], qs: ['Куда ведёт ход?', 'Наверное, к крысам. Бармалей туда не пролезет!'], qh: ['Поможем с ёлкой?', 'Я наверху, ты внизу. Ловить будешь то, что я уроню.'] },
    baikal: { m: ['Кости ноют, семь лет — не щенок. Но двор держу.', 'Хожу от будки до кастрюли. Служба!', 'Ворчу. Без ворчания порядка не будет.', 'Увидел тебя — и хвост сам пошёл. Только никому.'],
      s: ['Под вольером старый лаз, ещё с тех времён, когда тут был советский погреб.', 'Лиса ходит со стороны леса, за курятником следы.', 'Буран соседский слышит хорошо. Крадись — и пройдёшь у него под носом.', 'Чёрного кота у берёзы знаю. Уважаемый. Я на него не лаю.'],
      h: ['Праздник — это салюты. Не люблю. Зато косточки дают.', 'Моя школа — двор. Урок первый: чужих не пускать.'],
      f: ['Бери корочку из кастрюли. Ты тощий.', 'Каши немного оставил. Ешь, пока не передумал.'],
      p: ['Ну... потрись. Только усами не щекочи.', 'Играть? Ладно, погоняй мой хвост. Один раз.'], qs: ['Расскажи про чёрного кота', 'Приходил мальцом к моей миске. Теперь вся округа перед ним хвост поджимает. Глаза у тебя его.'], qh: ['Как пройти мимо Бурана?', 'Иди крадучись, заходи со спины. Жёлтый сектор на земле — это куда он смотрит.'] },
    tosya: { m: ['Тяв! Скучаю по Минску, но тут пахнет интереснее.', 'Всё хорошо! Виляю!', 'Грею пузо у батареи.', 'Проводок короткий, зато нос длинный.'],
      s: ['За батареей стена тёплая и гулкая. Там пустота!', 'Мой нос чует: под полом прихожей кто-то ходит. Крысы!', 'Полина прячет конфеты под зелёной подушкой.', 'Я слышала ночью мужской кошачий бас на веранде.'],
      h: ['Полина учится в седьмом. Когда приносит пятёрку — мне перепадает сосиска.', 'В Минске на Новый год большая ёлка и много огней. Я лаяла на все!'],
      f: ['Вот мой сухарик. Но пока Полины нет!', 'Делюсь кусочком: ты вежливый.'], p: ['Виляю всей таксой! Почеши пузо!', 'Тяв! Бегай вокруг, а я запутаюсь в проводке.'],
      qs: ['Почему ты кусаешься при Полине?', 'Она моя! Как зайдёт — внутри всё кипит, и я никого не подпускаю. Потом стыдно...'], qh: ['Расскажи про Минск', 'Трамваи, подъезды, диван на пятом этаже. А тут двор, куры и ты!'] },
    babushka: { m: ['Ох, суета! Котёл проверь, холодец поставь, внуков накорми.', 'Ноги гудят, хорошо хоть в валенках тепло.', 'Настроение боевое: кто натопчет — тому веником.', 'Хорошо, милый. Все съехались, душа радуется.'],
      s: ['Белый котёл стоит на месте старой печи. За ней когда-то прятали консервы.', 'На чердаке мой сундук: платья, пионерский галстук Вероники и альбомы. Не лазь!', 'Подвал №1 ещё дед копал. Крысы там совсем обнаглели.', 'Был у нас чёрный котище... Умный как человек. Ушёл к берёзе и не вернулся.'],
      h: ['В наше время ёлку игрушками из ваты наряжали, и было счастье!', 'Внуки, учитесь! А то всё в телефонах.', 'За столом я с торца, Валера напротив. Котам за столом не место!'],
      f: ['Ладно уж, вот молочка блюдечко. Не привыкай!', 'На тебе шкурку от колбаски. В миску часто не наложишься.'],
      p: ['Ну-ну, подлиза... Мурчит-то как! Только в хату всё равно нельзя.', 'Ах ты мой хороший. Носки не цепляй!'],
      qs: ['Почему нельзя в хату?', 'Потому что цветы! Кто герань раскопал? То-то. Коридор, спальни и зал — не для хвостатых.'], qh: ['Что приготовить на праздник?', 'Холодец, оливье, селёдку под шубой. И чтоб ни один ус у стола не торчал!'] },
    alina: { m: ['Нормально. Дочитываю детектив, убийца почти пойман.', 'Немного устала: четверть закрывала.', 'Отлично, в айфоне тринадцатом новая глава.', 'Тихо! Тут самое напряжённое место.'],
      s: ['Я заметила: пыль на чердачной лестнице стёрта. Кто-то ходил!', 'По логике, тайник там, где бабушка никогда не убирает.', 'В альбоме одна фотография вырвана. Остался только чёрный хвост.', 'Следы у веранды кошачьи, но огромные. Улика номер один.'],
      h: ['Я в девятом, учусь на девять-десять. Секрет — не откладывать.', 'Сейчас читаю детектив: все подозревают садовника, а виновата тётя.', 'Подарок мечты — целая серия детективов.'],
      f: ['Вот кусочек сыра. Считай, гонорар за помощь следствию.', 'У меня только печенье. Отломлю краешек.'], p: ['Ложись рядом, будешь моим доктором Ватсоном.', 'Мурчи тише, я считаю подозреваемых.'],
      qs: ['Давай расследуем!', 'Принято. Осмотри подвал, потом веранду у берёзы. Все улики неси мне.'], qh: ['Кто убийца в книге?', 'Без спойлеров! Хотя... тот, у кого было слишком хорошее алиби.'] },
    polina: { m: ['Лежу. Это моё любимое настроение.', 'Лень вставать, но Тосю проведать надо.', 'Листаю ленту, всё норм.', 'Скучно... хотя ты смешной.'],
      s: ['Под кроватью кто-то шуршал. Я не проверяла — лень.', 'Ирина говорила, что на чердаке есть старый проигрыватель.', 'Тося всё время нюхает стену за батареей.', 'Я ночью видела в окне огромного чёрного кота. Сфоткать не успела.'],
      h: ['Учусь в седьмом на три-пять-шесть. Стабильность!', 'Уроки? На каникулах? Даже не произноси.', 'На праздник хочу просто лежать возле мандаринов.'],
      f: ['Возьми сама... а, ты же кот. Вот, конфетный фантик. Шучу, держи колбаску.', 'Лень идти к холодильнику. Ладно, вот печенька с тумбочки.'], p: ['Ложись на подушку. На зелёную можно.', 'Мурлычь, это лучше будильника.'],
      qs: ['Расскажи про Тосю', 'Такса из Минска. Добрая-добрая, но как я рядом — превращается в охранную крепость.'], qh: ['Может, сделаешь уроки?', 'Сделаю. В следующем году. Он как раз скоро!'] },
    denis: { m: ['Наблюдаю за людьми. И за котами.', 'Нормально. Сижу в телефоне, читаю про мимику.', 'Отлично, сегодня угадал, что мама прячет подарок.', 'Задумался. Ты мяукаешь на полтона выше, когда врёшь.'],
      s: ['Когда бабушка говорит про чердак, она смотрит влево. Там что-то есть.', 'Валера слишком быстро сменил тему про подвал. Подозрительно.', 'Дед, говорят, прятал коробку с советскими значками.', 'Все замолкают, когда речь о чёрном коте. Классическое избегание.'],
      h: ['Я в восьмом, учусь на пять-семь. Зато психологию учу сам.', 'Хочу научиться читать людей. Попросил книгу по психологии на Новый год.', 'За столом всё видно: кто тянется за оливье, тот счастлив.'],
      f: ['По глазам вижу — голодный. Диагноз точный. Держи.', 'Условный рефлекс: мяу — сосиска. Проверяем... работает.'], p: ['Ты трёшься о ногу — значит, доверяешь. Приятно.', 'Эксперимент: шевелю шнурком. Реакция мгновенная!'],
      qs: ['Прочитай меня!', 'Уши вперёд, хвост трубой, взгляд на карман... Ты любопытный, смелый и хочешь колбасы.'], qh: ['Зачем тебе психология?', 'Чтобы понимать, почему люди говорят «всё нормально», когда всё не нормально.'] },
    veronika: { m: ['Кручусь на кухне, рук не хватает!', 'Хорошо. Салаты под контролем.', 'Устала, но праздник того стоит.', 'Отлично! Вся семья в сборе.'],
      s: ['Мы в детстве прятались на чердаке среди старых валенок.', 'В подвале стояли банки с вареньем ещё с советских времён.', 'У веранды половица скрипит: раньше там был тайничок.', 'Помню чёрного котёнка у берёзы. Гордый был с пелёнок.'],
      h: ['Готовлю столько, что хватит до Рождества.', 'Главное — все за одним столом.'], f: ['Держи кусочек варёной курочки, пока мама не видит.', 'Вот обрезок колбасы из оливье.'], p: ['Ой, ласковый! Только не под ноги, у меня кастрюля.', 'Мурлыка. Погрел — и настроение лучше.'],
      qs: ['Что было на чердаке?', 'Диафильмы, санки и радиола. Найдёшь радиолу — вся семья ахнет.'], qh: ['Чем помочь к празднику?', 'Охраняй мандарины от Бармалея. Это подвиг.'] },
    valera: { m: ['Порядок. Чиню гирлянду уже в третий раз.', 'Дрова, снег, котёл — мужская программа.', 'Хорошо, морозец бодрит.', 'Ищу отвёртку. Не ты утащил?'],
      s: ['Под домом два уровня подвалов. Первый заняли крысы.', 'На чердаке лежит дедов приёмник «Океан».', 'У курятника сетка подрыта. Лиса работает.', 'Следы у берёзы — лапа с мою ладонь. Ну и кот!'],
      h: ['Мой праздник — когда гирлянда горит вся, а не половина.', 'Сижу с торца стола, напротив бабушки. Стратегическая позиция.'], f: ['Мужику надо есть. На сала кусочек.', 'Вот рыбий хвост с рыбалки.'], p: ['Ну иди сюда, боец.', 'Сильный растёшь, лапы крепкие.'],
      qs: ['Как попасть в подвал?', 'Люк возле кухни. Но сперва позови Бармалея, там Король с крысами.'], qh: ['Помочь с гирляндой?', 'Только не грызть провода! Уговор?'] },
    ira: { m: ['Хорошо, только забот полон рот.', 'Проверяю, все ли подарки спрятаны.', 'Бодро! Уже пахнет мандаринами.', 'Немного устала с дороги.'],
      s: ['В моей комнате за шкафом старая дверца, заклеенная обоями.', 'На чердаке чемодан с открытками из СССР.', 'Мыши... то есть крысы скребутся под прихожей.', 'Ночью у веранды кто-то мяукнул басом.'],
      h: ['Полине бы хоть одну книжку за каникулы.', 'Подарки — моя личная военная тайна.'], f: ['Держи мясной кусочек, только не на кровати!', 'Сметанки капельку налью.'], p: ['Красавчик. Шерсть только на подушках не оставляй.', 'Поглажу, пока руки чистые.'],
      qs: ['Что за дверцей?', 'Вот найдёшь ключ — вместе и узнаем.'], qh: ['Где подарки?', 'Так я тебе и сказала! Денис по твоим глазам всё прочтёт.'] },
    violetta: { m: ['Прекрасное настроение, новогоднее!', 'Режу бумажные снежинки.', 'Хорошо отдыхать у своих.', 'Немного замёрзла, погрей!'],
      s: ['На чердаке коробка со стеклянными игрушками: космонавты, кукурузка.', 'Я в детстве находила в подвале старую копилку.', 'Бабушка что-то шепчет, когда смотрит на берёзу.', 'На снегу у окна цепочка следов.'],
      h: ['Праздник люблю за огоньки и семейные истории.', 'Алине подарю детектив, только никому!'], f: ['Крабовую палочку будешь? Только по секрету.', 'Вот кусочек ветчины, пушистик.'], p: ['Какой мурчальник! Иди на ручки.', 'Лови бумажную снежинку!'],
      qs: ['Расскажи про игрушки', 'Им больше сорока лет. Самая ценная — красная звезда на макушку.'], qh: ['Кому что даришь?', 'Алине книгу, Денису психологию, а тебе — бантик!'] },
    sasha: { m: ['Нормально, боец. Увольнительная — лучшее время.', 'Отсыпаюсь после службы. Почти: снег сам не уберётся.', 'Порядок в части, порядок дома.', 'Бодр. Подъём в шесть даже в отпуске.'],
      s: ['Разведка докладывает: на чердаке люфтит доска у трубы.', 'В подвале противник — крысы. Заходить вдвоём.', 'Видел у забора троих котов. Дозор банды.', 'Ночью на посту у веранды стоял чёрный кот. Выправка — генеральская.'],
      h: ['На службе праздник — это мандарин и звонок домой. Дома в сто раз лучше.', 'Учись, рядовой Тёмка. Тактика — мать победы.'], f: ['Паёк делим по-братски. Держи тушёнку.', 'Сухпай вскрыт. Галета твоя.'], p: ['Упор лёжа принял! А, ты уже лежишь.', 'Отставить нежности... ладно, на минуту можно.'],
      qs: ['Научи драться', 'Ждёшь замах, отскакиваешь, бьёшь, пока противник отступает.'], qh: ['Как там служба?', 'Дисциплина, марш-броски и ёжик на голове. Скучаю по бабушкиным пирожкам.'] }
  };
  var ENEMY_TALK = {
    m: ['Настроение — кого-нибудь потрепать.', 'Чего уставился? Шагай, пока цел.', 'Скучно. Ты как раз вовремя.'],
    s: ['Секреты? Есть один: чёрный Босс велел тебя не калечить... сильно.', 'Под вашим домом добра полно. Крысы не дадут соврать.', 'Спроси у берёзы, малыш.'],
    h: ['Наш праздник — ваши мусорные баки первого января.', 'Учёба? Уличная академия, заочно.'],
    f: ['Еду? Ха! Свою добудь.', 'Ещё чего! Сами голодные.'],
    p: ['Поиграть? Можно. Когти готовь!', 'Мурлыкать тут вздумал... Брысь!'],
    qs: ['Кто такой чёрный Босс?', 'Кому положено — знает. Подрастёшь — сам придёт.'], qh: ['Может, мир?', 'Мир стоит три сосиски. Подумай.']
  };

  /* ---------- ДИАЛОГОВАЯ СИСТЕМА ---------- */
  var fallbackUI = null;
  function fallbackShow(name, text, opts) {
    if (!fallbackUI) {
      fallbackUI = document.createElement('div');
      fallbackUI.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);width:min(620px,94vw);max-height:75vh;overflow:auto;background:rgba(16,18,36,.95);color:#fff;border:2px solid #ffb347;border-radius:14px;padding:14px;z-index:10000;font:15px sans-serif';
      document.body.appendChild(fallbackUI);
    }
    fallbackUI.innerHTML = '';
    fallbackUI.style.display = 'block';
    var h = document.createElement('b'); h.textContent = name; h.style.color = '#ffb347';
    var p = document.createElement('p'); p.textContent = text; p.style.margin = '8px 0';
    fallbackUI.appendChild(h); fallbackUI.appendChild(p);
    opts.forEach(function (o) {
      var b = document.createElement('button');
      b.textContent = o.text;
      b.style.cssText = 'display:block;width:100%;text-align:left;margin:4px 0;padding:8px 10px;border-radius:8px;border:0;background:#2c3158;color:#fff;cursor:pointer';
      b.onclick = o.action;
      fallbackUI.appendChild(b);
    });
  }

  function show(n, text, options) {
    var token = ++S.token;
    var opts = options.map(function (o, i) {
      var run = function () {
        if (!S.dialog || token !== S.token) return;
        S.token++;
        setTimeout(o[1], 0);                       // переживает UI, который сам закрывает окно по клику
      };
      var t = (i + 1) + '. ' + o[0];
      return { text: t, label: t, action: run, callback: run, onSelect: run };
    });
    S.dialog = { npc: n, options: opts };
    var f = G.showDialogue;
    if (!f) fallbackShow(n.name, text, opts);
    else if (f.length === 1) f.call(G, { speaker: n.name, name: n.name, title: n.name, text: text, options: opts, choices: opts, npc: n });
    else f.call(G, n.name, text, opts);
  }

  function close() {
    if (!S || !S.dialog) return;
    var n = S.dialog.npc;
    n.talking = false; n.cur = null;
    S.dialog = null; S.token++;
    if (fallbackUI) fallbackUI.style.display = 'none';
    var f = G.closeDialogue || G.hideDialogue;
    if (f) f.call(G);
    emit('npc:dialogueEnd', { id: n.id });
  }
  window.closeNPCDialogue = close;

  function data(n) { return D[n.id] || ENEMY_TALK; }

  function mainMenu(n, text) {
    var d = data(n), st = stage(), human = n.type === 'human';
    function line(a) { return a[st % a.length]; }
    function answer(t, follow) {
      var o = [];
      if (follow) o.push([follow[0], function () { show(n, follow[1], [['Вернуться к разговору', function () { mainMenu(n, 'Что-нибудь ещё?'); }], ['Попрощаться', bye]]); }]);
      o.push(['Спросить о другом', function () { mainMenu(n, 'Ну, спрашивай.'); }], ['Попрощаться', bye]);
      show(n, t, o);
    }
    function bye() {
      var t = human ? 'Беги, Тёмка. Не шали!' : n.hostile ? 'Вали, пока отпускаю.' : 'Мр-р... то есть пока! Заглядывай.';
      show(n, t, [['(Уйти)', close]]);
    }
    show(n, text || greet(n), [
      ['Спросить, чем занят и как настроение', function () { answer(line(d.m) + ' ' + NEWS[st][0]); }],
      ['Расспросить о секретах дома, подвалах и чердаке СССР', function () { answer(line(d.s) + ' И ещё: ' + NEWS[st][1], d.qs); }],
      ['Поговорить об учёбе, книгах или празднике', function () { answer(line(d.h), d.qh); }],
      ['Попросить вкусняшку (ведь в миске на кухне пусто!)', function () {
        if (n.hostile) return answer(line(d.f));
        if (n.fed === st) return answer('Уже угощали! Еда тут появляется редко. Приходи после пары заданий.');
        n.fed = st;
        if (G.giveFood) G.giveFood(10, n);
        emit('npc:food', { id: n.id, amount: 10 });
        answer(line(d.f) + '  (+1 вкусняшка)');
      }],
      ['Помурлыкать и потереться о ноги / Поиграть', function () {
        if (!n.hostile) { n.hearts = 1.6; emit('npc:friend', { id: n.id }); }
        else { n.angry = true; n.mode = 'chase'; }
        answer(line(d.p));
      }],
      ['Попрощаться', bye]
    ]);
  }
  function greet(n) {
    if (n.hostile) return 'Ш-ш-ш! Чего тебе?';
    if (n.type === 'kitten') return 'Пи-и! Тёмка пришёл!';
    if (n.type === 'family') return 'Мяу, Тёмка! Что нового?';
    if (n.type === 'baikal') return 'Гр-гав. Здорово, малец.';
    if (n.type === 'tosya') return 'Тяв-тяв! Привет!';
    if (n.id === 'babushka') return 'О, явился, усатый. Чего мяукаешь?';
    return 'Ой, Тёмка! Мяу-мяу тебе тоже.';
  }

  function openDialogue(n) {
    if (S.dialog || !n.root.visible) return false;
    var pp = playerPos();
    if (n.type === 'tosya' && n.guard) {
      show(n, 'ГАВ!!! Р-Р-РАВ! Пока Полина рядом — никаких разговоров!', [['Отступить на безопасное расстояние', close]]);
      return true;
    }
    n.talking = true;
    if (pp) { n.yawTarget = Math.atan2(pp.x - n.root.position.x, pp.z - n.root.position.z); }
    emit('npc:talk', { id: n.id });
    if (G.onTalk) G.onTalk(n.id, n);
    if (n.id === 'father') fatherNode('start'); else mainMenu(n);
    return true;
  }

  function nearest() {
    var pp = playerPos(), best = null, bd = 1e9;
    if (!pp || !S) return null;
    list.forEach(function (n) {
      if (!n.root.visible || n.type === 'enemy' && n.down || n.id.indexOf('rat') === 0 && n.id !== 'ratking') return;
      var reach = n.type === 'tosya' && n.guard ? 2.6 : n.radius;
      var d = flat(pp, n.root.position);
      if (n.id === 'father') d -= 0.5;
      if (d < reach && d < bd && sameFloor(pp, n.root.position)) { best = n; bd = d; }
    });
    return best;
  }
  window.talkToNearestNPC = function () {
    if (!S || G.paused || performance.now() - S.lastE < 250) return false;
    S.lastE = performance.now();
    var n = nearest();
    return n ? openDialogue(n) : false;
  };

  /* ---------- ОТЕЦ ---------- */
  var FATHER = {
    start: ['...Так вот ты какой. Тёмка. Не пяться, сын. Да — сын. Я отец тебе и Бармалею. В районе меня зовут Уголь.', [['Ты... мой папа?', 'dad'], ['Докажи!', 'proof'], ['Где ты был всё это время?!', 'where']]],
    dad: ['Мне три года и четыре месяца. Три из них улица считает меня главным. Смотри на свои лапы — широкие, мои. Ириска знает. Она молчала, потому что я просил.', [['Почему просил молчать?', 'where'], ['Откуда шрам?', 'scar'], ['Чем ты занимаешься?', 'mafia']]],
    proof: ['Смелый. Хорошо. Мама мурлычет тебе на ночь три коротких и один длинный. Это я её научил.', [['...Это правда.', 'dad'], ['Откуда шрам у глаза?', 'scar']]],
    where: ['Рядом. Каждую ночь у берёзы. Когда котята родились второго ноября — сидел под окном. Будь я в доме, мои враги пришли бы туда за вами.', [['Какие враги?', 'enemy'], ['Маме было тяжело без тебя.', 'mom'], ['Чем ты занимаешься?', 'mafia']]],
    mom: ['Знаю. (Долго молчит.) Кто, по-твоему, оставлял на веранде рыбьи головы? Ириска — самая хитрая кошка, что я встречал. Одна такая на весь свет.', [['Вернись домой.', 'home'], ['Расскажи про врагов.', 'enemy']]],
    scar: ['Зима. Крысиный Король тогда полез из подвала к корзине с Бармалеем... и с тобой. Он получил по короне, я — вот это.', [['Спасибо, пап.', 'thanks'], ['Король всё ещё там.', 'enemy']]],
    thanks: ['(Отводит взгляд.) Не размокай. Кот благодарит делом. Береги брата и мелких.', [['А банда Шрама?', 'mafia'], ['Что ты хочешь от меня?', 'offer']]],
    mafia: ['Кошачья мафия района. Помойки, чердаки, тёплые трубы — всё по справедливости. Шрам, Клык и Бочка отбились от рук и решили, что я постарел.', [['Я их уже встречал.', 'gang'], ['Мафия — это плохо.', 'bad'], ['Что ты хочешь от меня?', 'offer']]],
    gang: ['Слышал. И как Бармалей рядом дрался, тоже слышал. Горжусь обоими. Только это были разведчики.', [['А кто за ними?', 'enemy']]],
    bad: ['Улица без порядка хуже. При мне котят не трогают и стариков кормят первыми. Подрастёшь — рассудишь сам.', [['Ладно. Что дальше?', 'offer'], ['Кто тебе угрожает?', 'enemy']]],
    enemy: ['За лесом объявился Рыжий Барон. Лиса у курятника — его глаза. К весне он придёт за домом, подвалами и тайником СССР на чердаке.', [['Что за тайник?', 'cache'], ['Я буду защищать дом!', 'offer']]],
    cache: ['Жестяная коробка с красной звездой. Внутри — карта ходов под всем посёлком, начерченная ещё прежним хозяином. Кто держит карту, тот держит район.', [['Где она?', 'key'], ['Зачем ты мне это говоришь?', 'offer']]],
    key: ['Ключ у меня. (Звякает медью из густой шерсти.) А замок найдёшь сам. Это будет уже другая история.', [['Что я должен сделать?', 'offer']]],
    home: ['Дом... Бабушка веником встретит. (Усмехается.) Когда разберусь с Бароном — приду на оранжевый диван. Слово Угля.', [['Договорились.', 'offer'], ['Я помогу разобраться!', 'offer']]],
    offer: ['Выбирай, сын. Идти со мной учиться улице, остаться хранителем дома — или сначала подумать. Я приму любое решение, кроме трусости.', [['Я пойду с тобой, отец.', 'endJoin'], ['Мой дом здесь. Я буду его хранить.', 'endHome'], ['Сначала спрошу маму и брата.', 'endThink']]],
    endJoin: ['Добро. Весной, когда сойдёт снег, жду у берёзы. Возьми Бармалея — и пусть сначала поест. С Новым годом, сын.', [['С Новым годом, папа! (Конец 2-й части)', null]], 'join'],
    endHome: ['(Кладёт тяжёлую лапу тебе на голову.) Ответ настоящего хозяина. Держи ключ. Если придёт Барон — мяукни трижды у берёзы. С Новым годом.', [['С Новым годом, папа! (Конец 2-й части)', null]], 'home'],
    endThink: ['Умно. Я в твои годы сперва бил, потом думал. Ответишь весной. А маме передай... три коротких и один длинный. С Новым годом.', [['С Новым годом! (Конец 2-й части)', null]], 'think']
  };
  function fatherNode(id) {
    var n = byId.father, node = FATHER[id];
    if (node[2]) {
      G.fatherChoice = node[2];
      emit('npc:fatherEnding', { choice: node[2] });
      if (G.onFatherEnding) G.onFatherEnding(node[2]);
    }
    var opts = node[1].map(function (o) {
      return [o[0], function () { if (o[1]) fatherNode(o[1]); else close(); }];
    });
    if (!node[2]) opts.push(['(Молча отойти — вернуться позже)', close]);
    show(n, node[0], opts);
  }

  window.spawnSecretFather = function () {
    if (!S || byId.father) return byId.father || null;
    var b = anchors.birch;
    var m = makeQuad({ cat: true, len: 0.52, rad: 0.2, leg: 0.21, head: 0.17, chest: 1.28, legW: 0.078, color: 0x0c0b10, belly: 0x1b1921, muzzle: 0x24212b, ears: 'point', eye: 0xffb300, scar: true, fluffy: true, tail: 0.66, tailW: 0.075, tufts: 130, collar: 0x8c1018 });
    [-1, 1].forEach(function (s) {                 // мощные плечи и бёдра
      ball(0.135, 0x0c0b10, m.torso, s * 0.14, 0.02, 0.22, 0.8, 1.15, 1);
      ball(0.125, 0x0c0b10, m.torso, s * 0.13, -0.01, -0.23, 0.8, 1.1, 1.05);
    });
    var n = add('father', 'Уголь — отец', 'father', m, [
      { x: b.x + 1.1, y: b.floor, z: b.z + 0.4, act: 'sit', dur: 8, room: 'birch' },
      { x: b.x + 0.4, y: b.floor, z: b.z + 1.3, act: 'idle', dur: 4, room: 'birch' },
      { x: b.x + 1.7, y: b.floor, z: b.z + 1.0, act: 'sit', dur: 6, room: 'birch' }], { speed: 0.55, radius: 2.4 });
    n.seed = 1;
    var glow = new T.PointLight(0xffa33a, 0.9, 4);
    glow.position.set(0, 1.1, 0.5); n.root.add(glow);
    S.nextSub = S.time + 3;
    subtitle('У Гигантской Берёзы зажглись два жёлтых глаза... Кто-то ждёт тебя, Тёмка.');
    emit('npc:father', { id: 'father' });
    return n;
  };

  /* ---------- ИНИЦИАЛИЗАЦИЯ ---------- */
  function heart(n) {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'); x.font = '46px serif'; x.textAlign = 'center'; x.fillStyle = '#ff5d8f'; x.fillText('♥', 32, 48);
    var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    s.scale.set(0.25, 0.25, 1); n.root.add(s); return s;
  }

  function setupInput() {
    if (listenersReady) return;
    listenersReady = true;
    window.addEventListener('keydown', function (e) {
      if (!S) return;
      if (S.dialog) {
        if (e.code === 'Escape') close();
        var num = /^(Digit|Numpad)([1-9])$/.exec(e.code);
        if (num && !e.repeat && !G.handlesDialogueKeys && S.dialog.options[num[2] - 1]) S.dialog.options[num[2] - 1].action();
        return;
      }
      if (e.code === 'KeyE' && !e.repeat) window.talkToNearestNPC();
    });
    var btn = document.getElementById('btn-talk') || document.getElementById('talkBtn');
    if (!btn && !G.hasTalkButton) {
      btn = document.createElement('button');
      btn.id = 'npc-talk-btn';
      btn.style.cssText = 'position:fixed;right:16px;bottom:96px;z-index:9999;padding:13px 18px;border-radius:999px;border:2px solid #fff;background:#e8791f;color:#fff;font:bold 15px sans-serif;display:none;cursor:pointer';
      document.body.appendChild(btn);
      S.btn = btn;
    }
    S.btnEl = btn;
    if (btn) btn.addEventListener('click', function () { window.talkToNearestNPC(); });
  }

  window.initNPCs = function () {
    T = window.THREE; G = window.GAME;
    if (!T || !G || !G.scene) { console.error('npcs.js: нужны window.THREE и window.GAME.scene'); return; }
    if (S && S.dialog) close();
    extras.forEach(function (o) { if (o.parent) o.parent.remove(o); });
    extras = []; list = []; byId = {}; anchors = {}; roomCache = {}; mats = {};
    if (!Array.isArray(G.npcs)) G.npcs = [];
    G.npcs.length = 0;
    var oldBtn = S && S.btn, oldEl = S && S.btnEl;
    S = { time: 0, nextSub: 0, invuln: 0, token: 0, lastE: 0, dialog: null, napT: 45, nap: 0, feastT: 100, feast: false, feastLeft: 0, foodT: rand(60, 110), foodOn: false, eat: 0, lastP: null, btn: oldBtn, btnEl: oldEl };
    vA = new T.Vector3(); vB = new T.Vector3(); vC = new T.Vector3(); vD = new T.Vector3(); UP = new T.Vector3(0, 1, 0);
    buildProps();
    buildCats();
    buildDogs();
    buildEnemies();
    buildPeople();
    list.forEach(function (n, i) { n.seed = i * 1.37; });
    setupInput();
    return list;
  };

  /* ---------- СОБЫТИЯ ДОМА: сон, праздник, еда ---------- */
  function houseEvents(dt) {
    // редкая еда в миске
    if (!S.foodOn) {
      S.foodT -= dt;
      if (S.foodT <= 0) { S.foodOn = true; S.eat = 0; S.foodT = rand(150, 260); subtitle('Дзынь! В миске на кухне появилась еда. Редкое чудо!'); emit('npc:foodInBowl', {}); }
    }
    G.foodInBowl = S.foodOn;
    if (S.food) S.food.visible = S.foodOn;
    // кошачий тихий час на оранжевом диване
    S.napT -= dt;
    if (S.napT <= 0) {
      var on = !S.nap; S.nap = on ? 1 : 0; S.napT = on ? 24 : 75;
      var y = anchors.sofa.floor + 0.45;
      [['iriska', 0.15, 0.03, -1.5], ['mishka', 0.47, -0.14, -1.0], ['bantik', 0.53, 0.14, -2.2], ['barmaley', 0.88, 0, 1.5]].forEach(function (c) {
        var n = byId[c[0]];
        n.override = on ? at('sofa', c[1], c[2], 'sleep', 30, { y: y, yaw: c[3] }) : null;
        n.cur = null;
      });
      if (on) say(byId.iriska, 'Мр-р... малыши, ко мне на диван. Тихий час.', 5);
    }
    // праздничное застолье
    if (S.feastLeft > 0) S.feastLeft -= dt;
    S.feastT -= dt;
    if (S.feastT <= 0) { S.feastT = 190; S.feastLeft = 45; }
    var feast = G.feast === true || (G.feast !== false && S.feastLeft > 0);
    if (feast !== S.feast) {
      S.feast = feast;
      list.forEach(function (n) {
        if (n.type !== 'human') return;
        n.override = feast ? n.seat : null; n.cur = null;
      });
      if (feast) subtitle('Все в Большой Зал, за праздничный стол!');
    }
  }

  window.updateNPCs = function (dt) {
    if (!S || !G || G.paused) return;
    dt = Math.min(Math.max(dt || 0.016, 0), 0.05);
    S.time += dt;
    var pp = playerPos();
    if (!byId.father && ((G.currentMission || 0) >= 30 || missionNo() >= 30)) window.spawnSecretFather();
    houseEvents(dt);

    list.forEach(function (n) {
      if (n.talking) {
        n.v = 0;
        if (pp) face(n, pp, dt, 8);
        if (n.act === 'walk' || n.act === 'shoo' || n.act === 'attack') n.act = n.model.kind === 'human' ? 'idle' : 'sit';
      } else if (n.type === 'family' || n.type === 'kitten') familyAI(n, dt);
      else if (n.type === 'baikal') baikalAI(n, dt);
      else if (n.type === 'tosya') tosyaAI(n, dt);
      else if (n.type === 'buran') buranAI(n, dt);
      else if (n.type === 'enemy') enemyAI(n, dt);
      else if (n.type === 'human') humanAI(n, dt);
      else { follow(n, dt); if (pp && flat(pp, n.root.position) < 3.5) face(n, pp, dt, 3); }

      if (!(n.act === 'lie' && n.model.kind === 'human' && n.arrived)) n.root.rotation.y = n.yaw;
      else n.root.rotation.y = n.yaw = 0;
      if (n.model.kind === 'human') animHuman(n, dt); else animQuad(n, dt);

      if (n.flash > 0) n.flash -= dt;
      var sq = n.flash > 0 ? 1 + Math.sin(n.flash * 40) * 0.08 : 1;
      n.root.scale.set(sq, 2 - sq, sq);
      if (n.hearts > 0) {
        if (!n.heart) n.heart = heart(n);
        n.hearts -= dt; n.heart.visible = n.hearts > 0;
        n.heart.position.set(Math.sin(S.time * 5) * 0.1, n.model.top + 0.1 + (1.6 - n.hearts) * 0.25, 0);
      }
      var pd = pp ? flat(pp, n.root.position) : 0;
      n.lbl.visible = pd < (n.id === 'father' ? 14 : 6) && (!pp || sameFloor(pp, n.root.position));
    });

    if (byId.tosya) updateLeash(byId.tosya);

    if (S.dialog && pp && flat(pp, S.dialog.npc.root.position) > 4) close();
    if (S.btnEl) {
      var near = !S.dialog && nearest();
      if (S.btn) {
        S.btn.style.display = near ? 'block' : 'none';
        if (near) { var tx = 'E · Поговорить: ' + near.name; if (S.btn.textContent !== tx) S.btn.textContent = tx; }
      }
    }
    if (pp) { if (!S.lastP) S.lastP = pp.clone ? pp.clone() : { x: pp.x, z: pp.z }; S.lastP.x = pp.x; S.lastP.z = pp.z; }
  };

  // Удар Тёмки: attackNPCs(урон, дальность)
  window.attackNPCs = function (dmg, range) {
    var pp = playerPos(), hit = 0;
    if (!pp || !S) return 0;
    list.forEach(function (n) {
      if (n.hostile && flat(pp, n.root.position) < (range || 1.1) && sameFloor(pp, n.root.position)) {
        if (n.id === 'buran') { n.alert = 1; return; }
        if (damage(n, dmg || 15)) hit++;
      }
    });
    return hit;
  };
})();
