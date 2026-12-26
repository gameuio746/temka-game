window.initWorld = function (scene) {
  const T = window.THREE;
  const G = (window.GAME = window.GAME || {});
  scene = scene || G.scene;
  G.scene = scene;
  G.colliders = G.colliders || [];
  G.interactables = G.interactables || [];
  G.rooms = G.rooms || {};
  G.inventory = G.inventory || [];
  if (typeof G.heat !== 'number') G.heat = 70;

  const S = 1 / 60, WH = 3.2, PI = Math.PI;
  const X = v => (1200 - v) * S, Z = u => (u - 720) * S;
  const root = new T.Group(); root.name = 'world'; scene.add(root);
  const roof = new T.Group(); roof.name = 'roof'; root.add(roof); G.roofGroup = roof;
  const yardRoof = new T.Group(); yardRoof.name = 'yardRoof'; root.add(yardRoof); G.yardRoofGroup = yardRoof;
  const sheds = [];
  const lk = parseInt(T.REVISION) >= 155 ? 3 : 1;
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* материалы и текстуры */
  const mats = {};
  const M = (c, o) => {
    const k = c + JSON.stringify(o || '');
    return mats[k] || (mats[k] = new T.MeshLambertMaterial(Object.assign({ color: c }, o)));
  };
  const glow = c => mats['g' + c] || (mats['g' + c] = new T.MeshBasicMaterial({ color: c }));
  const glass = (c, op) => M(c, { transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide });
  const tex = (draw, o) => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    draw(c.getContext('2d'));
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    if ('colorSpace' in t) t.colorSpace = 'srgb';
    return new T.MeshLambertMaterial(Object.assign({ map: t }, o));
  };
  const fill = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const dot = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const planks = (base, line) => tex(g => {
    fill(g, base, 0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      fill(g, `rgba(${i % 2 ? '255,220,160' : '60,30,0'},.09)`, 0, i * 32, 256, 32);
      fill(g, line, 0, i * 32, 256, 2); fill(g, line, (i * 97) % 256, i * 32, 2, 32);
    }
  });
  const tiles = (a, b, line) => tex(g => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      fill(g, (i + j) % 2 ? a : b, i * 64, j * 64, 64, 64); fill(g, line, i * 64, j * 64, 64, 2); fill(g, line, i * 64, j * 64, 2, 64);
    }
  });
  const rugTex = (bg, c1, c2) => tex(g => {
    fill(g, bg, 0, 0, 256, 256);
    g.lineWidth = 10; g.strokeStyle = c1; g.strokeRect(10, 10, 236, 236);
    g.lineWidth = 4; g.strokeStyle = c2; g.strokeRect(26, 26, 204, 204);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = 56 + i * 48, y = 56 + j * 48;
      g.strokeStyle = (i + j) % 2 ? c1 : c2; g.beginPath();
      g.moveTo(x, y - 20); g.lineTo(x + 20, y); g.lineTo(x, y + 20); g.lineTo(x - 20, y); g.closePath(); g.stroke();
      dot(g, c2, x, y, 4);
    }
  });
  const siding = (base, shade) => tex(g => {
    fill(g, base, 0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      g.strokeStyle = shade; g.lineWidth = 4; g.beginPath();
      for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + 26 + Math.sin(x / 256 * PI * 8) * 4);
      g.stroke();
    }
  }, { side: T.DoubleSide });
  const logs = (a, b) => tex(g => {
    for (let y = 0; y < 256; y += 32) { fill(g, a, 0, y, 256, 32); fill(g, b, 0, y + 24, 256, 8); for (let i = 0; i < 9; i++) fill(g, b, rnd() * 256, y + rnd() * 22, 24, 2); }
  }, { side: T.DoubleSide });
  const bricks = (a, line) => tex(g => {
    fill(g, a, 0, 0, 256, 256);
    for (let j = 0; j < 8; j++) { fill(g, line, 0, j * 32, 256, 3); for (let i = 0; i < 4; i++) fill(g, line, i * 64 + (j % 2) * 32, j * 32, 3, 32); }
  }, { side: T.DoubleSide });
  const pattern = (bg, c1, c2) => tex(g => {
    fill(g, bg, 0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64 + 32 + (j % 2) * 16, y = j * 64 + 32;
      g.strokeStyle = c1; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 14, 0, 4.5); g.stroke();
      dot(g, c2, x, y, 6); dot(g, c1, x + 22, y + 24, 4);
    }
  }, { side: T.DoubleSide });
  const birchWall = tex(g => {
    fill(g, '#e9d9b0', 0, 0, 256, 256);
    for (let i = 0; i < 4; i++) {
      const x = 20 + i * 64 + rnd() * 16; fill(g, '#f7f3ea', x, 0, 12, 256);
      for (let j = 0; j < 12; j++) fill(g, '#3b332b', x + rnd() * 5, rnd() * 256, 7, 3);
    }
    for (let i = 0; i < 220; i++) dot(g, ['#e2a21d', '#cf6a17', '#d9bc2f', '#8a9a32'][i % 4], rnd() * 256, rnd() * 190, 3 + rnd() * 3);
  }, { side: T.DoubleSide });
  const picture = (draw) => tex(draw, { emissive: 0x222222 });
  const textPic = (title, bg, fg, sub) => picture(g => {
    fill(g, bg, 0, 0, 256, 256); g.fillStyle = fg; g.textAlign = 'center';
    g.font = 'bold 40px sans-serif'; g.fillText(title, 128, 120); g.font = '24px sans-serif'; g.fillText(sub || '', 128, 170);
  });

  /* пакетная (instanced) сборка статики */
  const geos = {
    box: new T.BoxGeometry(1, 1, 1),
    cyl: new T.CylinderGeometry(0.5, 0.5, 1, 14),
    cone: new T.ConeGeometry(0.5, 1, 14),
    sph: new T.SphereGeometry(0.5, 12, 9),
    tor: new T.TorusGeometry(0.4, 0.1, 8, 18)
  };
  const batches = new Map(), tmp = new T.Object3D();
  const put = (geo, mat, x, y, z, sx, sy, sz, rx, ry, rz, parent) => {
    parent = parent || root;
    if (typeof mat === 'number') mat = M(mat);
    const key = geo + mat.uuid + parent.uuid;
    let b = batches.get(key);
    if (!b) batches.set(key, (b = { geo: geos[geo], mat, parent, list: [] }));
    tmp.position.set(x, y, z); tmp.rotation.set(rx || 0, ry || 0, rz || 0); tmp.scale.set(sx, sy, sz); tmp.updateMatrix();
    b.list.push(tmp.matrix.clone());
  };
  const col = (x, z, sx, sz, y0, y1) => {
    const b = new T.Box3(V3(x - sx / 2, y0 || 0, z - sz / 2), V3(x + sx / 2, y1 === undefined ? 2 : y1, z + sz / 2));
    G.colliders.push(b); return b;
  };
  const W = (x, y, z, sx, sy, sz, c, hit) => { put('box', c, x, y + sy / 2, z, sx, sy, sz); if (hit) col(x, z, sx, sz, y, y + sy); };
  const cyl = (x, y, z, d, h, c, hit) => { put('cyl', c, x, y + h / 2, z, d, h, d); if (hit) col(x, z, d, d, y, y + h); };
  const ball = (x, y, z, d, c, sy) => put('sph', c, x, y, z, d, sy || d, d);
  const cone = (x, y, z, d, h, c) => put('cone', c, x, y + h / 2, z, d, h, d);
  const rod = (a, b, d, c) => {
    const dir = b.clone().sub(a), mid = a.clone().add(b).multiplyScalar(0.5);
    const q = new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize()), e = new T.Euler().setFromQuaternion(q);
    put('cyl', c, mid.x, mid.y, mid.z, d, dir.length(), d, e.x, e.y, e.z);
  };
  const mesh = (geo, mat, x, y, z, parent) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); (parent || root).add(m); return m; };
  const uvPlane = (w, h, unit) => {
    const g = new T.PlaneGeometry(w, h), a = g.attributes.uv;
    for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * w / unit, a.getY(i) * h / unit);
    return g;
  };
  const wallPlane = (x, y, z, w, h, ry, mat, unit, parent) => { const m = mesh(uvPlane(w, h, unit || 2), mat, x, y, z, parent); m.rotation.y = ry; return m; };
  const floor = (x1, x2, z1, z2, mat, y, unit) => { const m = mesh(uvPlane(x2 - x1, z2 - z1, unit || 2.4), mat, (x1 + x2) / 2, y || 0.012, (z1 + z2) / 2); m.rotation.x = -PI / 2; return m; };

  /* помощники в координатах чертежа (u вправо, v вниз); низ чертежа = запад (-X) */
  const B = (u, v, y, du, dv, h, c, hit) => W(X(v), y, Z(u), dv * S, h, du * S, c, hit);
  const Cy = (u, v, y, d, h, c, hit) => cyl(X(v), y, Z(u), d, h, c, hit);
  const Sp = (u, v, y, d, c, sy) => ball(X(v), y, Z(u), d, c, sy);
  const Co = (u, v, y, d, h, c) => cone(X(v), y, Z(u), d, h, c);
  const DIR = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
  const edge = (u, v, du, dv, d, t, y, h, c) => {
    const [a, b] = DIR[d];
    B(u + a * (du - t) / 2, v + b * (dv - t) / 2, y, a ? t : du, b ? t : dv, h, c);
  };
  const legs = (u, v, du, dv, h, c) => [-1, 1].forEach(i => [-1, 1].forEach(j => B(u + i * (du / 2 - 4), v + j * (dv / 2 - 4), 0, 5, 5, h, c)));
  const table = (u, v, du, dv, h, c, solid) => { legs(u, v, du, dv, h - 0.08, c); B(u, v, h - 0.08, du, dv, 0.08, c); if (solid !== false) col(X(v), Z(u), dv * S, du * S, 0, h); };
  const chair = (u, v, back, c) => { table(u, v, 34, 34, 0.55, c, false); edge(u, v, 34, 34, back, 5, 0.55, 0.65, c); col(X(v), Z(u), 0.45, 0.45, 0, 1); };
  const sofa = (u, v, du, dv, back, c, c2) => {
    B(u, v, 0.08, du, dv, 0.34, c); edge(u, v, du, dv, back, 16, 0.42, 0.65, c);
    const horiz = back === 'n' || back === 's';
    (horiz ? ['w', 'e'] : ['n', 's']).forEach(d => edge(u, v, du, dv, d, 14, 0.42, 0.28, c));
    const len = (horiz ? du : dv) - 30, n = Math.max(1, Math.round(len / 70)), [a, b] = DIR[back];
    for (let i = 0; i < n; i++) {
      const o = -len / 2 + len / n * (i + 0.5);
      B(u + (horiz ? o : -a * 6), v + (horiz ? -b * 6 : o), 0.42, horiz ? len / n - 4 : du - 24, horiz ? dv - 24 : len / n - 4, 0.14, c2 || c);
    }
    legs(u, v, du, dv, 0.08, 0x3a2413);
    col(X(v), Z(u), dv * S, du * S, 0, 1);
  };
  const bed = (u, v, du, dv, head, blanket, pillows) => {
    const wood = 0x7a4a26, [a, b] = DIR[head];
    B(u, v, 0.12, du, dv, 0.25, wood); B(u, v, 0.37, du - 6, dv - 6, 0.2, 0xf1ece2);
    B(u - a * du * 0.14, v - b * dv * 0.14, 0.5, a ? du * 0.7 : du - 2, b ? dv * 0.7 : dv - 2, 0.12, blanket);
    edge(u, v, du + 4, dv + 4, head, 8, 0.12, 1.05, wood);
    edge(u, v, du + 4, dv + 4, { n: 's', s: 'n', w: 'e', e: 'w' }[head], 6, 0.12, 0.6, wood);
    const n = pillows.length, len = a ? dv : du;
    pillows.forEach((c, i) => {
      const o = -len / 2 + len / n * (i + 0.5);
      B(u + (a ? a * (du / 2 - 25) : o), v + (b ? b * (dv / 2 - 25) : o), 0.57, a ? 30 : len / n - 8, b ? 30 : len / n - 8, 0.18, c);
    });
    legs(u, v, du, dv, 0.12, wood);
    col(X(v), Z(u), dv * S, du * S, 0, 0.9);
  };
  const cabinet = (u, v, du, dv, h, c, front, doors, knob) => {
    B(u, v, 0, du, dv, h, c, true);
    const [a, b] = DIR[front], len = a ? dv : du, n = doors || Math.max(1, Math.round(len / 50));
    for (let i = 0; i < n; i++) {
      const o = -len / 2 + len / n * (i + 0.5);
      const pu = u + (a ? a * du / 2 : o), pv = v + (b ? b * dv / 2 : o);
      B(pu, pv, 0.1, a ? 2 : len / n - 5, b ? 2 : len / n - 5, h - 0.2, new T.Color(c).multiplyScalar(0.86).getHex());
      Sp(pu + a * 2, pv + b * 2, Math.min(h * 0.55, 1.2), 0.08, knob || 0xd9b45a);
    }
  };
  const rug = (u, v, du, dv, mat, y) => floor(X(v + dv / 2), X(v - dv / 2), Z(u - du / 2), Z(u + du / 2), mat, y || 0.025, Math.min(du, dv) * S);
  const jar = (u, v, y, c) => { Cy(u, v, y, 0.18, 0.22, glass(c, 0.75)); Cy(u, v, y + 0.22, 0.14, 0.04, 0xc9a227); };
  const pot = (u, v, y, c, plant) => { Cy(u, v, y, 0.3, 0.26, c); for (let i = 0; i < 6; i++) Sp(u + Math.cos(i) * 7, v + Math.sin(i) * 7, y + 0.36 + (i % 3) * 0.08, 0.2, plant || 0x3d8c3a); };
  const lamp = (u, v, y, c) => { Cy(u, v, y, 0.2, 0.04, 0x5a3a20); Cy(u, v, y, 0.04, 0.35, 0xb08d57); Co(u, v, y + 0.3, 0.38, 0.25, glow(c || 0xffd995)); };
  const boot = (u, v, c, y) => [-7, 7].forEach(o => { B(u + o, v, y || 0, 10, 20, 0.1, c); B(u + o, v + 5, (y || 0) + 0.1, 10, 9, 0.18, c); });
  const light = (x, y, z, c, i, d) => { const l = new T.PointLight(c, i * lk, d, 1); l.position.set(x, y, z); root.add(l); return l; };
  const L = (u, v, c, i, d) => light(X(v), 2.7, Z(u), c || 0xffc98a, i || 0.45, d || 11);

  /* гирлянды: все лампочки в одном InstancedMesh */
  const bulbs = [];
  const PAL = [0xff3b30, 0xffcc00, 0x34d158, 0x32a8ff, 0xff5fd2];
  const bulb = p => bulbs.push({ p, i: bulbs.length });
  const garlandW = (a, b, sag, needles) => {
    const n = Math.max(3, Math.ceil(a.distanceTo(b) * 3.2));
    let prev = a;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = a.clone().lerp(b, t);
      p.y -= Math.abs(Math.sin(t * PI * Math.max(1, Math.round(n / 8)))) * sag;
      bulb(p);
      if (i) rod(prev, p, needles ? 0.09 : 0.015, needles ? 0x1f5a2a : 0x20341f);
      prev = p;
    }
  };
  const gar = (u1, v1, u2, v2, y) => garlandW(V3(X(v1), y || 2.85, Z(u1)), V3(X(v2), y || 2.85, Z(u2)), 0.22, true);
  const fir = (x, y, z, h, lights) => {
    cyl(x, y, z, h * 0.1, h * 0.2, 0x5b3a1e);
    for (let i = 0; i < 4; i++) cone(x, y + h * (0.14 + i * 0.19), z, h * (0.68 - i * 0.13), h * 0.34, i % 2 ? 0x1f7a35 : 0x17652b);
    for (let i = 0; i < lights; i++) {
      const t = i / lights, a = t * PI * 2 * 6, r = h * 0.32 * (1 - t) + 0.05, py = y + h * (0.2 + t * 0.72);
      bulb(V3(x + Math.cos(a) * r, py, z + Math.sin(a) * r));
      if (i % 3 === 0) ball(x + Math.cos(a + 0.5) * r, py - 0.08, z + Math.sin(a + 0.5) * r, h * 0.05, PAL[i % 5]);
    }
    ball(x, y + h * 1.06, z, h * 0.09, glow(0xffe14a));
  };

  /* взаимодействия */
  const notify = (text, id) => {
    G.lastMessage = text;
    if (typeof G.showMessage === 'function') G.showMessage(text);
    window.dispatchEvent(new CustomEvent('world:message', { detail: { text, id } }));
  };
  const act = (id, name, x, y, z, fn, o) => {
    const it = Object.assign({ id, name, type: id.split('_')[0], position: V3(x, y, z), radius: 1.6, prompt: 'E — ' + name }, o);
    it.action = it.onInteract = it.interact = () => fn(it);
    G.interactables.push(it); return it;
  };
  const actP = (id, name, u, v, fn, o) => act(id, name, X(v), 0.8, Z(u), fn, o);
  const say = (id, name, u, v, text, o) => actP(id, name, u, v, () => notify(text, id), o);
  const teleport = (x, y, z) => {
    const p = G.player || G.cat, pos = p && (p.position || (p.mesh && p.mesh.position));
    G.floorY = y;
    if (pos) pos.set(x, y + (G.playerHeight || 0), z);
    if (typeof G.onTeleport === 'function') G.onTeleport(x, y, z);
    window.dispatchEvent(new CustomEvent('world:teleport', { detail: { x, y, z } }));
  };
  const room = (id, name, x1, x2, z1, z2, khata) => (G.rooms[id] = {
    id, name, minX: x1, maxX: x2, minZ: z1, maxZ: z2, x: (x1 + x2) / 2, z: (z1 + z2) / 2,
    center: V3((x1 + x2) / 2, 0, (z1 + z2) / 2), forbidden: !!khata, khata: !!khata
  });
  const roomP = (id, name, u1, u2, v1, v2, khata) => room(id, name, X(v2), X(v1), Z(u1), Z(u2), khata);

  /* ===== комнаты ===== */
  roomP('veranda', 'Веранда', 310, 850, 2110, 2370);
  roomP('prihozhaya', 'Прихожая', 340, 830, 1600, 2110);
  roomP('kotelnaya', 'Котельная', 140, 340, 1600, 2110);
  roomP('kitchen', 'Кухня', 830, 1300, 1600, 2110);
  roomP('gostinaya', 'Малая гостиная', 610, 1300, 1260, 1600);
  roomP('koburok', 'Кобурок', 340, 610, 1260, 1600);
  roomP('vanna', 'Ванна', 140, 340, 1260, 1435);
  roomP('tualet', 'Туалет', 140, 340, 1435, 1600);
  roomP('khata', 'Коридор (хата)', 610, 830, 630, 1260, true);
  roomP('spalnyaDevochek', 'Спальня Ирины, Алины и Полины', 830, 1300, 630, 1260, true);
  roomP('babushkina', 'Бабушкина спальня', 140, 610, 890, 1260, true);
  roomP('universalnaya', 'Универсальная комната', 140, 610, 520, 890, true);
  roomP('spalnyaDV', 'Спальня Дениса и Вероники', 140, 610, 200, 520, true);
  roomP('zal', 'Праздничный зал', 610, 1300, 200, 630, true);

  /* ===== полы ===== */
  const orange = planks('#c9782c', '#80430f'), wood = planks('#a8703f', '#5e371a'), pale = tiles('#d8d5cc', '#cbc7bd', '#9b978f');
  const pf = (u1, u2, v1, v2, mat) => floor(X(v2), X(v1), Z(u1), Z(u2), mat);
  pf(310, 850, 2110, 2370, planks('#b9844d', '#6b4322'));
  pf(340, 830, 1600, 2110, pale);
  pf(830, 1300, 1600, 2110, planks('#c89a62', '#8a5f34'));
  pf(610, 1300, 1260, 1600, wood);
  pf(340, 610, 1260, 1600, planks('#6e4c30', '#3d2715'));
  pf(140, 340, 1260, 1600, tiles('#eef3f5', '#dce6ea', '#9fb0b8'));
  pf(610, 830, 630, 1260, orange);
  pf(830, 1300, 630, 1260, wood);
  pf(140, 610, 200, 1260, wood);
  pf(610, 1300, 200, 630, wood);
  floor(X(2110), X(1600), Z(140), Z(340), tiles('#8d877c', '#7d776d', '#55514a'), -0.36);

  /* ===== стены ===== */
  const walls = [
    ['h', 200, 140, 1300], ['h', 520, 140, 610, [[465, 590]]], ['h', 630, 610, 1300, [[665, 825]]],
    ['h', 890, 140, 610], ['h', 1260, 140, 1300, [[665, 785]]], ['h', 1435, 140, 340],
    ['h', 1600, 140, 1300, [[690, 810]]], ['h', 2110, 140, 1300, [[375, 495]]], ['h', 2370, 310, 850, [[525, 660]]],
    ['v', 140, 200, 2110], ['v', 1300, 200, 2110],
    ['v', 340, 1260, 2110, [[1288, 1406], [1462, 1580], [1800, 1920]]],
    ['v', 610, 200, 630], ['v', 610, 630, 1260, [[700, 820], [1040, 1170]]], ['v', 610, 1260, 1600, [[1320, 1510]]],
    ['v', 830, 630, 1260, [[890, 1020]]], ['v', 830, 1600, 2110, [[1855, 1975]]],
    ['v', 310, 2110, 2370], ['v', 850, 2110, 2370]
  ];
  const segments = (a, b, gaps) => { const r = []; let s = a; (gaps || []).forEach(g => { r.push([s, g[0]]); s = g[1]; }); r.push([s, b]); return r; };
  const wallC = 0xefe6d6;
  walls.forEach(([t, f, a, b, gaps]) => {
    segments(a, b, gaps).forEach(([s, e]) => {
      const len = e - s + (e === b ? 6 : 0) + (s === a ? 6 : 0), mid = (s + e) / 2 + ((e === b ? 6 : 0) - (s === a ? 6 : 0)) / 2;
      const low = (t === 'v' && f === 140 && e > 1600) || (t === 'h' && (f === 1600 || f === 2110) && s < 340) || (t === 'v' && f === 340 && e > 1600);
      t === 'h' ? B(mid, f, low ? -0.36 : 0, len, 12, low ? WH + 0.36 : WH, wallC, true) : B(f, mid, low ? -0.36 : 0, 12, len, low ? WH + 0.36 : WH, wallC, true);
    });
    (gaps || []).forEach(([s, e]) => t === 'h' ? B((s + e) / 2, f, 2.65, e - s, 12, WH - 2.65, wallC) : B(f, (s + e) / 2, 2.65, 12, e - s, WH - 2.65, wallC));
  });

  /* обои и фасад: плоскости по сторонам с учётом проёмов */
  const skin = (t, f, a, b, sign, mat, y0, h, unit) => {
    const gaps = [];
    walls.forEach(w => { if (w[0] === t && w[1] === f) (w[4] || []).forEach(g => { if (g[1] > a && g[0] < b) gaps.push(g); }); });
    gaps.sort((p, q) => p[0] - q[0]);
    segments(a, b, gaps).forEach(([s, e]) => {
      if (e - s < 2) return;
      const m = (s + e) / 2, o = f + sign * 6.6;
      if (t === 'h') wallPlane(X(o), y0 + h / 2, Z(m), (e - s) * S, h, sign > 0 ? -PI / 2 : PI / 2, mat, unit);
      else wallPlane(X(m), y0 + h / 2, Z(o), (e - s) * S, h, sign > 0 ? 0 : PI, mat, unit);
    });
  };
  const paint = (u1, u2, v1, v2, mat, h) => {
    skin('h', v1, u1, u2, 1, mat, 0, h || WH); skin('h', v2, u1, u2, -1, mat, 0, h || WH);
    skin('v', u1, v1, v2, 1, mat, 0, h || WH); skin('v', u2, v1, v2, -1, mat, 0, h || WH);
  };
  paint(610, 830, 630, 1260, birchWall);
  paint(610, 1300, 200, 630, pattern('#f4f2ec', '#1c2b22', '#2f7d4a'));
  paint(830, 1300, 630, 1260, pattern('#bcd8ae', '#5d8a4e', '#88b476'));
  paint(140, 610, 890, 1260, pattern('#e8dcc0', '#b08a5a', '#9a5a48'));
  paint(140, 610, 520, 890, pattern('#e6d2bc', '#a4584a', '#c99a6a'));
  paint(140, 610, 200, 520, pattern('#d9d3e4', '#7b6a96', '#b59ac2'));
  paint(610, 1300, 1260, 1600, pattern('#efd9a6', '#b98b3e', '#c96a3a'));
  paint(140, 340, 1260, 1435, tiles('#f4f8fa', '#e3eef2', '#a9c0c8'), 2.2);
  paint(140, 340, 1435, 1600, tiles('#d7ebf2', '#c2dde8', '#8fb4c2'), 2.2);
  paint(830, 1300, 1600, 2110, pattern('#f6e7c8', '#d07c2e', '#e0a447'));
  paint(340, 610, 1260, 1600, M(0x6d5b49, { side: T.DoubleSide }));

  const white = siding('#f4f5f3', '#b9c0c4'), blue = siding('#2f8fc4', '#1d5f86');
  skin('h', 200, 140, 1300, -1, white, 0, WH);
  skin('v', 140, 200, 2110, -1, white, 0, WH);
  skin('v', 1300, 200, 2110, 1, white, 0, WH);
  skin('h', 2110, 140, 310, 1, white, 0, WH);
  skin('h', 2110, 850, 1300, 1, white, 0, WH);
  skin('h', 2370, 310, 850, 1, blue, 0, WH);
  skin('v', 310, 2110, 2370, -1, blue, 0, WH);
  skin('v', 850, 2110, 2370, 1, blue, 0, WH);
  paint(310, 850, 2110, 2370, siding('#5fb0d8', '#3d86ab'));
  [[310, 2376], [516, 2376], [669, 2376], [850, 2376]].forEach(([u, v]) => B(u, v, 0, 14, 5, WH, 0xf07a1a));
  B(580, 2378, 2.68, 555, 5, 0.16, 0xf07a1a);
  B(592, 2400, -0.01, 170, 50, 0.04, 0x8a5a30);

  const windowAt = (t, f, c, w, y) => {
    const hh = 1.2, y0 = y || 1.15, fr = 0xe8721c;
    const P = (o, y1, len, h, mat, d) => t === 'h' ? B(c + o, f, y1, len, d, h, mat) : B(f, c + o, y1, d, len, h, mat);
    P(0, y0, w, hh, glow(0xffdf9a), 15);
    P(0, y0 - 0.08, w + 10, 0.08, fr, 20); P(0, y0 + hh, w + 10, 0.08, fr, 18);
    P(-w / 2, y0, 6, hh, fr, 18); P(w / 2, y0, 6, hh, fr, 18); P(0, y0, 4, hh, fr, 17); P(0, y0 + hh * 0.6, w, 0.05, fr, 17);
  };
  [[300, 100], [760, 120], [1050, 120]].forEach(([u, w]) => windowAt('h', 200, u, w));
  [360, 700, 1070, 1345, 2050].forEach(v => windowAt('v', 140, v, v > 2000 ? 50 : 90, v > 2000 ? 1.8 : 1.15));
  [380, 1010, 1430, 1860].forEach(v => windowAt('v', 1300, v, 110));
  windowAt('v', 310, 2240, 90); windowAt('v', 850, 2240, 90); windowAt('h', 2110, 1070, 130);

  /* ===== двери и шторы ===== */
  const door = (id, name, t, f, a, b, c1, c2, sw, open) => {
    const w = (b - a) * S, g = new T.Group();
    g.position.set(t === 'h' ? X(f) : X(a), 0, t === 'h' ? Z(a) : Z(f));
    root.add(g);
    const part = (off, y, len, h, thick, mat) => {
      const m = mesh(geos.box, mat, t === 'h' ? 0 : -off, y, t === 'h' ? off : 0, g);
      m.scale.set(t === 'h' ? thick : len, h, t === 'h' ? len : thick);
    };
    part(w / 2, 1.3, w - 0.04, 2.6, 0.08, M(c1));
    if (c2 !== c1) { part(w / 2, 0.65, w - 0.05, 1.28, 0.09, M(c2)); }
    [0.75, 1.9].forEach(y => part(w / 2, y, w * 0.68, 0.8, 0.11, M(new T.Color(c1).multiplyScalar(0.9).getHex())));
    part(w * 0.88, 1.2, 0.1, 0.1, 0.24, M(0xd9b45a));
    const box = new T.Box3(), cx = t === 'h' ? X(f) : X((a + b) / 2), cz = t === 'h' ? Z((a + b) / 2) : Z(f);
    box.min.set(cx - (t === 'h' ? 0.1 : w / 2), 0, cz - (t === 'h' ? w / 2 : 0.1));
    box.max.set(cx + (t === 'h' ? 0.1 : w / 2), 2.6, cz + (t === 'h' ? w / 2 : 0.1));
    const it = act('door_' + id, name, cx, 0.8, cz, it => set(!it.open), { radius: 1.8, mesh: g, collider: box });
    const set = o => {
      it.open = o; g.rotation.y = o ? sw * 1.72 : 0;
      const i = G.colliders.indexOf(box);
      if (o && i >= 0) G.colliders.splice(i, 1);
      if (!o && i < 0) G.colliders.push(box);
      it.prompt = 'E — ' + (o ? 'закрыть: ' : 'открыть: ') + name;
    };
    set(open !== false);
  };
  door('ulica', 'Входная сине-оранжевая дверь', 'h', 2370, 525, 660, 0xf07a1a, 0x2478b0, 1);
  door('prihozhaya', 'Белая дверь в прихожую', 'h', 2110, 375, 495, 0xf6f4ee, 0xf6f4ee, 1);
  door('kitchen', 'Белая дверь на кухню', 'v', 830, 1855, 1975, 0xf6f4ee, 0xf6f4ee, 1);
  door('kotelnaya', 'Дверь в котельную', 'v', 340, 1800, 1920, 0x9a6a3c, 0x9a6a3c, 1);
  door('gostinaya', 'Дверь в гостиную', 'h', 1600, 690, 810, 0xf6f4ee, 0xf6f4ee, 1);
  door('vanna', 'Дверь в ванну', 'v', 340, 1288, 1406, 0xf6f4ee, 0xf6f4ee, 1);
  door('tualet', 'Дверь в туалет', 'v', 340, 1462, 1580, 0xf6f4ee, 0xf6f4ee, 1);
  door('khata', 'Дверь в хату', 'h', 1260, 665, 785, 0x9a6a3c, 0x9a6a3c, 1);
  door('dv', 'Белая дверь Дениса и Вероники', 'h', 520, 465, 590, 0xf6f4ee, 0xf6f4ee, 1);

  const curtains = (u, v1, v2) => {
    B(u, (v1 + v2) / 2, 2.62, 18, v2 - v1 + 20, 0.07, 0x8a6a3a);
    [[v1, 1], [v2, -1]].forEach(([v, s]) => {
      for (let i = 0; i < 4; i++) Cy(u + (i % 2) * 5 - 2, v + s * (3 + i * 4), 0.05, 0.14, 2.56, i % 2 ? 0x2e7d45 : 0x3c9656);
      B(u, v + s * 9, 1.1, 20, 20, 0.08, 0xd9b45a);
    });
  };
  curtains(830, 890, 1020); curtains(610, 1040, 1170); curtains(610, 700, 820);

  /* ===== 1. веранда ===== */
  sofa(815, 2215, 56, 140, 'e', 0x3d6f8f, 0xf08a2a);
  table(750, 2220, 40, 60, 0.55, 0x8a5a30); Cy(750, 2210, 0.55, 0.16, 0.18, 0xd8402a); Sp(750, 2235, 0.62, 0.16, 0xff8c1a);
  cabinet(345, 2335, 52, 50, 1.6, 0xf5f7f8, 'e', 1, 0x888888); pot(345, 2335, 1.6, 0xb5562f);
  [0.05, 0.45, 0.85].forEach((y, i) => {
    B(332, 2185, y, 30, 100, 0.05, 0x7a4a26);
    [2155, 2185, 2215].forEach((v, j) => boot(332, v, [0x3a2a1e, 0x1f2d44, 0x7c3424][(i + j) % 3], y + 0.05));
  });
  [2137, 2233].forEach(v => B(332, v, 0, 30, 5, 0.95, 0x5a3418));
  col(X(2185), Z(332), 100 * S, 0.5, 0, 1);
  chair(700, 2335, 's', 0x8a5a30);
  rug(590, 2320, 120, 56, rugTex('#7a4b2a', '#f08a2a', '#2478b0'));
  boot(470, 2350, 0x262626); boot(720, 2130, 0x6d3b22);
  L(580, 2240, 0xffc27a, 0.4, 8);

  /* ===== 2. прихожая ===== */
  for (let i = 0; i < 9; i++) B(505 + i * 10, 1612, 0.18, 8, 9, 0.75, 0xfafafa);
  B(545, 1612, 0.25, 96, 5, 0.08, 0xdddddd); B(545, 1612, 0.8, 96, 5, 0.08, 0xdddddd);
  col(X(1614), Z(545), 0.2, 1.6, 0, 1);
  const leash = [V3(X(1618), 0.86, Z(545)), V3(X(1630), 0.5, Z(555)), V3(X(1645), 0.05, Z(548)), V3(X(1662), 0.04, Z(575)), V3(X(1650), 0.04, Z(600))];
  leash.slice(1).forEach((p, i) => rod(leash[i], p, 0.05, 0xff7a00));
  put('tor', 0xff7a00, X(1650), 0.05, Z(612), 0.35, 0.35, 0.35, PI / 2);
  say('tosya_leash', 'Поводок таксы Тоси', 565, 1650, 'Оранжевый поводок Тоси привязан к батарее. Здесь нет двери в кобурок: идите через гостиную.');
  sofa(420, 1638, 135, 52, 'n', 0x6b4126, 0x84542f);
  table(640, 1638, 48, 45, 0.6, 0x8a5a30); pot(640, 1638, 0.6, 0x9b3d2b);
  cabinet(690, 2082, 250, 44, 2.5, 0xf4f4f0, 'n', 4, 0x777777);
  for (let i = 0; i < 4; i++) { B(600 + i * 60, 2058, 1.9, 4, 6, 0.08, 0x777777); }
  [[520, 2045, 0x2f2f35], [580, 2040, 0x8b4a2b], [640, 2045, 0x243a5e], [360, 2000, 0x555048]].forEach(b => boot(...b));
  rug(590, 1850, 130, 330, rugTex('#b9aa8c', '#8a6a48', '#d8cbb0'));
  L(585, 1850, 0xfff0d0, 0.5);

  /* ===== 3. котельная ===== */
  [[322, -0.36, 0.24], [292, -0.36, 0.12]].forEach(([u, y, h]) => B(u, 1860, y, 30, 130, h, 0x8a8278));
  const boilerX = X(1660), boilerZ = Z(165);
  B(165, 1660, 0.55, 36, 62, 1.15, 0xfbfbfb); B(184, 1660, 1.3, 3, 40, 0.25, 0x222a30);
  const lampM = new T.MeshBasicMaterial({ color: 0x551111 });
  mesh(geos.sph, lampM, boilerX, 1.0, Z(186)).scale.setScalar(0.14);
  const heatLight = light(boilerX, 1, boilerZ + 0.8, 0xff6a20, 0, 6);
  col(boilerX, boilerZ, 1.05, 0.6, -0.36, 1.7);
  [-18, 18].forEach(o => { rod(V3(X(1660 + o), 1.7, Z(160)), V3(X(1660 + o), 3.1, Z(160)), 0.1, 0xb8b8b8); rod(V3(X(1660 + o), 0.55, Z(160)), V3(X(1660 + o), -0.2, Z(160)), 0.1, 0xb87333); });
  act('boiler', 'Электрический котёл (вкл/выкл)', boilerX, 0.6, Z(210), it => {
    G.boilerOn = !G.boilerOn;
    lampM.color.set(G.boilerOn ? 0x44ff55 : 0x551111); heatLight.intensity = G.boilerOn ? 0.9 * lk : 0;
    notify(G.boilerOn ? 'Котёл включён — дом нагревается!' : 'Котёл выключен.', it.id);
  });
  const lowTable = (u, v, du, dv, c) => { B(u, v, 0.34, du, dv, 0.08, c); [-1, 1].forEach(i => [-1, 1].forEach(j => B(u + i * (du / 2 - 4), v + j * (dv / 2 - 4), -0.36, 5, 5, 0.7, c))); col(X(v), Z(u), dv * S, du * S, -0.36, 0.6); };
  lowTable(172, 1750, 50, 75, 0x8c8f93);
  lowTable(172, 1860, 50, 80, 0xf3f3f3);
  B(170, 1855, 0.42, 38, 56, 0.42, 0xfafafa); B(190, 1848, 0.47, 2, 32, 0.32, 0x26333d); B(190, 1875, 0.47, 2, 10, 0.32, 0xbbbbbb);
  say('microwave', 'Белая микроволновка', 215, 1860, 'Дзынь! Микроволновка греет оливье… нет, оливье не греют!');
  Cy(175, 1960, -0.36, 0.65, 0.5, 0xaab0b6, true); Cy(175, 1960, 0.14, 0.7, 0.05, 0x8d939a); Sp(175, 1960, 0.22, 0.12, 0x333333);
  say('pot_baikal', 'Кастрюля для Байкала', 210, 1960, 'Большая кастрюля с кашей для Байкала.');
  lowTable(172, 2060, 52, 90, 0x9a7b56); lowTable(255, 2080, 110, 46, 0x9a7b56);
  B(172, 2050, 0.42, 40, 50, 0.08, 0x2a2a2a); [[163, 2038], [181, 2062]].forEach(([u, v]) => Cy(u, v, 0.5, 0.2, 0.03, 0x111111));
  [1.0, 1.5].forEach((y, r) => { B(255, 2097, y, 110, 20, 0.05, 0x7a4a26); for (let i = 0; i < 6; i++) jar(212 + i * 17, 2095, y + 0.05, [0xd83a2a, 0xe7a521, 0x5a8f2a][(i + r) % 3]); });
  [0.5, 1.1, 1.7].forEach(y => B(318, 1990, y, 28, 90, 0.05, 0x6b6f75));
  [1950, 2030].forEach(v => B(318, v, -0.36, 28, 4, 2.15, 0x6b6f75));
  for (let i = 0; i < 5; i++) { B(318, 1958 + i * 16, 0.55, 14, 7, 0.3, [0xc0392b, 0x2c3e50, 0xf1c40f][i % 3]); Cy(318, 1958 + i * 16, 1.15, 0.12, 0.25, 0x8d939a); }
  B(318, 1975, 1.75, 20, 30, 0.22, 0xc0392b);
  col(X(1990), Z(318), 1.5, 0.45, -0.36, 1.8);
  L(240, 1850, 0xffb060, 0.4, 7);

  /* ===== 4. кухня ===== */
  [[880, 80], [960, 80], [1130, 80], [1215, 80]].forEach(([u, w]) => { cabinet(u, 1634, w - 2, 52, 0.9, 0xe2761f, 's', 2); B(u, 1634, 0.9, w, 56, 0.06, 0xe9e2d0); });
  B(1045, 1634, 0, 86, 52, 0.9, 0xd9dde0, true); B(1045, 1661, 0.2, 68, 2, 0.45, 0x252a30); B(1045, 1634, 0.9, 88, 56, 0.06, 0x2b2b2b);
  [[1025, 1620], [1065, 1620], [1025, 1648], [1065, 1648]].forEach(([u, v]) => { Cy(u, v, 0.96, 0.34, 0.04, 0x555555); Cy(u, v, 1.0, 0.16, 0.02, 0x111111); });
  B(880, 1634, 0.96, 52, 36, 0.02, 0x9aa4ab); Cy(880, 1618, 0.96, 0.06, 0.35, 0xd0d5d8);
  [870, 1045, 1215].forEach((u, i) => {
    [1.75, 2.2].forEach(y => B(u, 1618, y, 150, 22, 0.05, 0xc9651a));
    for (let j = 0; j < 7; j++) {
      const x = u - 60 + j * 20;
      if (i === 0) { Cy(x, 1618, 1.8, 0.05, 0.14, glass(0xcfeaff, 0.6)); Co(x, 1618, 1.92, 0.15, 0.14, glass(0xcfeaff, 0.6)); Cy(x, 1618, 2.25, 0.14, 0.2, glass(0xcfeaff, 0.6)); }
      else if (i === 1) { Cy(x, 1618, 1.8, 0.3, 0.04, 0xf4f4f4); Cy(x, 1618, 1.84, 0.28, 0.04, 0x7fb8e0); Cy(x, 1618, 2.25, 0.2, 0.18, j % 2 ? 0xd8402a : 0xffffff); }
      else { jar(x, 1618, 1.8, [0x8a4b20, 0xd8402a, 0x6a8f2a][j % 3]); B(x, 1618, 2.25, 14, 14, 0.24, [0x2e8b57, 0xc0392b, 0xf1c40f][j % 3]); }
    }
  });
  Sp(1150, 1634, 1.12, 0.36, 0xd0d5d8, 0.3); Cy(1150, 1634, 1.26, 0.08, 0.06, 0x222222); rod(V3(X(1634), 1.1, Z(1158)), V3(X(1634), 1.28, Z(1172)), 0.06, 0xd0d5d8); put('tor', 0x222222, X(1634), 1.3, Z(1150), 0.3, 0.3, 0.3, 0, PI / 2);
  say('kettle', 'Чайник', 1150, 1690, 'Чайник закипает. Пахнет чаем с мандаринами!');
  table(1100, 1915, 140, 80, 0.75, 0x8b8f92); Cy(1100, 1915, 0.75, 0.4, 0.05, 0xffffff); for (let i = 0; i < 5; i++) Sp(1090 + i * 6, 1910 + (i % 2) * 9, 0.86, 0.15, 0xff8c1a);
  sofa(1155, 2065, 220, 66, 's', 0xe67a1e, 0xf59a3c); sofa(1262, 1950, 60, 156, 'e', 0xe67a1e, 0xf59a3c);
  for (let i = 0; i < 40; i++) Sp(1060 + rnd() * 190, 2045 + rnd() * 35, 0.54, 0.16, 0xf59a3c, 0.1);
  actP('rest_sofa', 'Пушистый диван кошачьей семьи', 1150, 2015, () => { G.energy = 100; G.heat = Math.min(100, G.heat + 5); notify('Мур-р-р… кошачья семья отдохнула.', 'rest_sofa'); });
  cabinet(875, 2070, 62, 58, 1.85, 0xf4f6f8, 'n', 1, 0x777777); B(875, 2040, 1.2, 58, 3, 0.03, 0x99a0a6);
  cabinet(948, 2070, 62, 58, 1.2, 0xe6e9ec, 'n', 1, 0x777777);
  say('fridge', 'Холодильник', 875, 2010, 'В холодильнике сметана, колбаса и новогодний холодец!');
  [[1005, 0xd8402a], [1030, 0x2f8fc4]].forEach(([u, c]) => { Cy(u, 2070, 0, 0.3, 0.09, c); Cy(u, 2070, 0.09, 0.23, 0.02, 0x9a6433); });
  actP('cat_bowl', 'Кошачья миска', 1018, 2040, () => { G.hunger = 100; notify('Хрум-хрум! Миска опустела.', 'cat_bowl'); });
  L(1065, 1850, 0xffc98a, 0.55);

  /* ===== 5. малая гостиная ===== */
  fir(X(1420), 0, Z(940), 2.75, 130); col(X(1420), Z(940), 1.2, 1.2, 0, 2);
  [[905, 1455, 0xd8402a], [975, 1452, 0x2f6fd0], [985, 1395, 0xf1c40f]].forEach(([u, v, c]) => { B(u, v, 0, 22, 22, 0.28, c); B(u, v, 0.28, 5, 23, 0.02, 0xffffff); B(u, v, 0.28, 23, 5, 0.02, 0xffffff); });
  cabinet(1190, 1295, 150, 45, 0.6, 0x6b4126, 's', 3);
  B(1190, 1290, 0.6, 40, 20, 0.08, 0x222222); B(1190, 1288, 0.66, 130, 7, 0.95, 0x111111);
  const tvM = textPic('LG', '#101318', '#e8e8e8', 'Smart TV'), tvOn = textPic('С НОВЫМ ГОДОМ!', '#1a3f8a', '#ffe680', 'LG Smart TV');
  const tv = wallPlane(X(1292.5), 1.13, Z(1190), 2.05, 0.85, -PI / 2, tvM, 2);
  tv.geometry = new T.PlaneGeometry(2.05, 0.85);
  actP('tv_lg', 'Телевизор LG Smart TV', 1190, 1350, () => { tv.material = tv.material === tvM ? tvOn : tvM; });
  table(1060, 1295, 48, 45, 0.65, 0x8a5a30);
  B(1060, 1295, 0.65, 30, 24, 0.1, 0xb3262b); B(1060, 1295, 0.77, 34, 9, 0.07, 0x8e1c20); Cy(1060, 1300, 0.74, 0.14, 0.03, 0xf0e6d0);
  say('phone_home', 'Домашний телефон', 1060, 1345, 'Дзынь-дзынь! Бабушка спрашивает, накрыт ли стол.');
  sofa(1010, 1555, 210, 66, 's', 0xd8c29a, 0xe6d5b0);
  for (let i = 0; i < 8; i++) { B(940 + i * 20, 1530, 0.57, 10, 10, 0.015, i % 2 ? 0x8a5a48 : 0x4f7a78); B(940 + i * 20, 1575, 0.8, 9, 14, 0.14, i % 2 ? 0x4f7a78 : 0x8a5a48); }
  sofa(1225, 1540, 92, 88, 's', 0x6b3f22, 0x84542f);
  B(1282, 1430, 1.3, 22, 80, 0.05, 0x8a5a30); B(1282, 1415, 1.35, 10, 18, 0.03, 0x111111); B(1282, 1445, 1.35, 10, 12, 0.09, 0xffffff); rod(V3(X(1430), 1.37, Z(1282)), V3(X(1445), 1.42, Z(1282)), 0.02, 0xffffff);
  say('charger', 'Полка с телефоном на зарядке', 1240, 1430, 'Телефон заряжен на 100%.');
  pot(1268, 1365, 0, 0xb5562f); Sp(1268, 1365, 0.75, 0.18, 0xe8457a);
  B(850, 1268, 1.1, 30, 4, 0.4, 0xffffff); Sp(850, 1273, 1.3, 0.12, glow(0x34d158));
  const garNames = ['Статичный', 'Переливание', 'Мигание', 'Волна', 'Выкл'];
  G.garlandMode = G.garlandMode || 0; G.garlandModes = garNames;
  G.setGarlandMode = m => { G.garlandMode = ((m % 5) + 5) % 5; notify('Гирлянды: ' + garNames[G.garlandMode], 'garland'); };
  actP('garland_switch', 'Переключатель гирлянд', 850, 1300, () => G.setGarlandMode(G.garlandMode + 1));
  L(960, 1430, 0xffc070, 0.6);

  /* ===== 6. кобурок, ванна, туалет ===== */
  rug(475, 1430, 150, 190, rugTex('#4d0f1c', '#8a2233', '#b08a5a'));
  cabinet(560, 1290, 82, 46, 2.3, 0x5a3418, 's', 2);
  B(470, 1288, 0, 68, 40, 0.06, 0xd9b45a); B(470, 1288, 0.55, 68, 40, 0.05, 0xd9b45a); B(470, 1288, 1.1, 68, 40, 0.05, 0xd9b45a);
  for (let i = 0; i <= 8; i++) B(437 + i * 8.2, 1307, 0, 2, 2, 1.1, 0xe8e2d0);
  [-1, 1].forEach(s => B(470 + s * 33, 1270, 0, 3, 3, 1.1, 0xe8e2d0));
  Co(470, 1288, 1.15, 0.8, 0.4, 0xb5562f); col(X(1288), Z(470), 0.7, 1.15, 0, 1.2);
  Sp(395, 1295, 0.25, 0.55, 0xc0392b, 0.42); Cy(395, 1295, 0.4, 0.2, 0.08, 0x222222);
  [-10, 10].forEach(o => Cy(395 + o, 1307, 0, 0.14, 0.12, 0x111111));
  rod(V3(X(1300), 0.35, Z(385)), V3(X(1330), 0.08, Z(370)), 0.09, 0x333333); rod(V3(X(1330), 0.08, Z(370)), V3(X(1345), 0.9, Z(357)), 0.06, 0x999999);
  col(X(1300), Z(392), 0.5, 0.7, 0, 0.8);
  B(490, 1591, 1.75, 220, 5, 0.12, 0x6b4126);
  for (let i = 0; i < 6; i++) { B(400 + i * 36, 1586, 1.7, 3, 7, 0.1, 0xd9b45a); if (i % 2 === 0) { B(400 + i * 36, 1581, 0.8, 28, 10, 0.95, [0x3d4a63, 0x6d2a2a, 0x4a5a34][i / 2]); Sp(400 + i * 36, 1581, 1.78, 0.25, 0x333333); } }
  table(565, 1550, 50, 48, 0.55, 0x8a5a30); [0, 1, 2].forEach(i => B(565 + i * 3, 1550 - i * 3, 0.55 + i * 0.025, 34, 26, 0.02, i % 2 ? 0xd8d2c0 : 0xf2eee0));
  say('newspaper', 'Столик с газетами', 540, 1520, 'Газета «Сельская новь»: ожидается снегопад и мандарины.');
  B(560, 1268, 2.45, 66, 5, 0.6, 0x3a2413); [2.55, 2.75, 2.95].forEach(y => B(560, 1273, y, 46, 3, 0.04, 0xc9a36a));
  L(470, 1430, 0x8a6a55, 0.18, 6);

  B(196, 1296, 0, 92, 54, 0.55, 0xfdfdfd, true); B(196, 1296, 0.552, 74, 38, 0.01, 0xa9dcf0); Cy(155, 1296, 0.55, 0.06, 0.4, 0xd0d5d8);
  B(272, 1292, 0, 46, 46, 0.9, 0xfafafa, true); put('tor', 0xb8c0c6, X(1316), 0.45, Z(272), 0.52, 0.52, 0.3); Sp(272, 1313, 0.45, 0.32, 0x33465a, 0.32);
  say('washer', 'Белая стиральная машина', 272, 1340, 'Стиралка урчит. Лучше в барабан не лезть!');
  Cy(178, 1405, 0, 0.18, 0.75, 0xf4f4f4); Cy(178, 1405, 0.75, 0.62, 0.16, 0xffffff); col(X(1405), Z(178), 0.6, 0.65, 0, 1); Cy(162, 1405, 0.91, 0.05, 0.22, 0xd0d5d8);
  [0.3, 0.8, 1.3].forEach((y, i) => { B(255, 1418, y, 54, 22, 0.05, i % 2 ? 0xffffff : 0xf08a2a); [-16, 0, 16].forEach((o, j) => Cy(255 + o, 1418, y + 0.05, 0.13, 0.22, [0x2f8fc4, 0xe8457a, 0x34a853][j])); });
  [228, 282].forEach(u => B(u, 1418, 0, 3, 22, 1.35, 0xf08a2a)); col(X(1418), Z(255), 0.4, 0.95, 0, 1.4);
  Cy(180, 1515, 0, 0.35, 0.38, 0xffffff); Cy(182, 1515, 0.38, 0.62, 0.12, 0xffffff); put('tor', 0xeeeeee, X(1515), 0.51, Z(182), 0.7, 0.7, 0.4, PI / 2);
  B(153, 1515, 0.45, 16, 46, 0.6, 0xffffff); col(X(1515), Z(175), 0.8, 0.9, 0, 1);
  const mirrorM = M(0xcfe6f2, { emissive: 0x334455 });
  B(148, 1462, 1.1, 3, 40, 0.9, mirrorM);
  [0.8, 1.35].forEach(y => B(245, 1586, y, 70, 20, 0.05, 0x9a6a3c));
  Cy(230, 1586, 1.4, 0.18, 0.04, 0xd8402a); for (let i = 0; i < 6; i++) Cy(245 + i * 5, 1584 + (i % 2) * 6, 0.85 + (i % 3) * 0.015, 0.09, 0.015, 0xe4b93c);
  Cy(262, 1586, 1.4, 0.14, 0.2, 0x7fb8e0);
  actP('magnet', 'Полка с магнитом и монетками', 245, 1555, () => { if (!G.inventory.includes('Монетки')) G.inventory.push('Монетки'); notify('Вы нашли монетки и магнит!', 'magnet'); });
  [1593, 1607].forEach(v => { B(240, v, 2.25, 64, 3, 0.6, 0x222a30); B(240, v + (v < 1600 ? -1 : 1), 2.3, 52, 3, 0.5, glow(0xff9a4a)); });
  say('peek_window', 'Смотровое окошко в котельную', 240, 1545, 'Через окошко видно котёл и банки в котельной.');
  L(230, 1345, 0xeef6ff, 0.3, 5); L(230, 1520, 0xeef6ff, 0.2, 4);

  /* ===== 7. коридор (хата) ===== */
  rug(720, 735, 100, 150, rugTex('#8a3a22', '#e0a447', '#f4e3c0'));
  rug(720, 1150, 100, 150, rugTex('#8a3a22', '#e0a447', '#f4e3c0'));
  const carpet = rug(720, 945, 112, 210, rugTex('#7a2a1c', '#d98c2b', '#f4e3c0'), 0.045);
  B(720, 945, 0.012, 92, 92, 0.012, 0x0d0a08);
  const lid = new T.Group(); lid.position.set(X(898), 0.028, Z(720)); root.add(lid);
  const lidM = mesh(geos.box, M(0x6b4126), -46 * S, 0, 0, lid); lidM.scale.set(92 * S, 0.035, 92 * S);
  mesh(geos.tor, M(0x333333), -75 * S, 0.04, 0, lid).rotation.x = PI / 2;
  lid.children[1].scale.setScalar(0.3);
  act('lyuk_podval1', 'Ковёр в коридоре', X(945), 0.5, Z(720), it => {
    if (!it.opened) { it.opened = true; carpet.position.x += 3.6; lid.rotation.z = -1.9; it.prompt = 'E — спуститься в Подвал №1'; notify('Под ковром люк!', it.id); }
    else teleport(58.5, 0, -220);
  });
  Cy(636, 1222, 0, 0.55, 0.45, 0xa0522d, true); Cy(636, 1222, 0.45, 0.5, 0.03, 0x3b2716);
  Cy(636, 1222, 0.45, 0.08, 0.9, 0x6b4a2a); for (let i = 0; i < 14; i++) Sp(636 + rnd() * 28 - 14, 1222 + rnd() * 28 - 14, 1.2 + rnd() * 0.6, 0.3, 0x3d8c3a);
  actP('dig_tree', 'Деревце в горшке (раскопать)', 660, 1195, it => {
    if (it.dug) return notify('Тут уже всё раскопано.', it.id);
    it.dug = true; G.inventory.push('Старинная ёлочная игрушка');
    for (let i = 0; i < 16; i++) Sp(655 + rnd() * 30 - 8, 1200 + rnd() * 34 - 12, 0.04, 0.14, 0x3b2716, 0.07);
    mesh(geos.sph, glow(0xff3b6b), X(1195), 0.16, Z(660)).scale.setScalar(0.24);
    notify('Вы раскопали старинную ёлочную игрушку!', it.id);
  });
  table(805, 690, 34, 80, 0.75, 0x6d1f2c);
  Cy(805, 690, 0.75, 0.24, 0.06, glass(0xbfe6ff, 0.6)); Cy(805, 690, 0.81, 0.16, 0.35, glass(0xbfe6ff, 0.55)); Sp(805, 690, 1.28, 0.2, 0xd8334a);
  B(821, 815, 0.15, 4, 100, 2.55, 0xd9b45a); B(818.5, 815, 0.24, 2, 88, 2.37, M(0xb8d8e8, { emissive: 0x446677 }));
  say('mirror', 'Огромное зеркало', 780, 815, 'Из зеркала смотрит очень важный кот.');
  L(720, 790, 0xffb45a, 0.4, 8); L(720, 1120, 0xffb45a, 0.4, 8);

  /* ===== 8. спальня девочек ===== */
  rug(1060, 900, 250, 170, rugTex('#7a2233', '#d9c2a0', '#b0596a'));
  bed(1150, 1150, 270, 180, 'e', 0x3f9a5a, [0x6fc47f, 0x2e7d45, 0x8fd69a]);
  table(875, 695, 70, 75, 0.72, 0x8a7b68); B(875, 695, 0.725, 66, 70, 0.006, 0xaaa394); B(875, 695, 0.74, 2, 70, 0.004, 0x55483a);
  [[862, 690], [892, 712], [870, 722]].forEach(([u, v]) => {
    Sp(u, v, 0.08, 0.13, 0x111111, 0.08); Sp(u + 4, v, 0.09, 0.07, 0x222222);
    for (let i = 0; i < 8; i++) rod(V3(X(v), 0.1, Z(u)), V3(X(v + (i % 4) * 5 - 7), 0.01, Z(u + (i < 4 ? -9 : 9))), 0.015, 0x111111);
  });
  for (let i = 0; i < 5; i++) rod(V3(X(660), 0.65, Z(840 + i * 10)), V3(X(690), 0.2, Z(838)), 0.006, 0xdddddd);
  say('spiders', 'Старый пыльный стол-книжка', 900, 750, 'Апчхи! Под столом живут пауки.');
  cabinet(1110, 668, 290, 58, 2.75, 0x5a3418, 's', 5);
  const hide = actP('hide_wardrobe', 'Спрятаться в огромном шкафу', 1110, 735, it => {
    G.hidden = !G.hidden;
    const p = G.player || G.cat; if (p) { const m = p.mesh || p; if ('visible' in m) m.visible = !G.hidden; }
    it.prompt = G.hidden ? 'E — вылезти из шкафа' : 'E — спрятаться в огромном шкафу';
    notify(G.hidden ? 'Тсс… вас не видно.' : 'Вы вылезли из шкафа.', it.id);
  });
  hide.hidePosition = V3(X(668), 0, Z(1110));
  cabinet(1268, 900, 45, 110, 0.6, 0x6b4126, 'w', 2); B(1268, 900, 0.6, 34, 64, 0.13, 0xb8bcc2); B(1250, 885, 0.65, 2, 18, 0.03, glow(0x32a8ff)); Cy(1268, 915, 0.73, 0.22, 0.01, 0xd8e4f0);
  say('dvd', 'DVD-плеер', 1215, 900, 'В DVD-плеере диск с новогодними мультиками.');
  chair(900, 800, 'w', 0x6d1f2c);
  lamp(1275, 1025, 0.55); cabinet(1275, 1025, 36, 40, 0.55, 0x6b4126, 'w', 1);
  L(1060, 940, 0xd8ffc8, 0.45);

  /* ===== 9. бабушкина спальня ===== */
  rug(350, 1075, 270, 110, rugTex('#d8c7a4', '#a4584a', '#5e7a52'));
  bed(232, 945, 165, 84, 'w', 0xc9a0a8, [0xffffff]);
  bed(232, 1205, 165, 84, 'w', 0x9fb4cc, [0xffffff]);
  sofa(480, 1217, 170, 62, 's', 0x3f7a4a, 0x55985f);
  cabinet(505, 925, 180, 52, 1.2, 0x171717, 's', 4, 0xb0b0b0);
  B(470, 918, 1.2, 72, 36, 0.65, 0x6b4a32); B(462, 937, 1.28, 46, 2, 0.48, 0x3f5a5e); [1.35, 1.55].forEach(y => Sp(498, 938, y, 0.08, 0xd0d0d0));
  rod(V3(X(918), 1.85, Z(470)), V3(X(910), 2.25, Z(445)), 0.02, 0xaaaaaa); rod(V3(X(918), 1.85, Z(470)), V3(X(910), 2.25, Z(495)), 0.02, 0xaaaaaa);
  B(562, 925, 1.2, 46, 34, 0.22, 0xc9a36a); [[552, 0xd8334a], [566, 0x2f6fd0], [576, 0xf1c40f]].forEach(([u, c]) => Sp(u, 925, 1.47, 0.22, c));
  rod(V3(X(915), 1.45, Z(545)), V3(X(935), 1.75, Z(585)), 0.02, 0xdddddd);
  say('knitting', 'Коробка для вязания', 540, 985, 'Клубки! Очень хочется их покатать.');
  chair(345, 920, 'n', 0x8a5a30);
  L(350, 1075, 0xffd0a0, 0.45, 9);

  /* ===== 10. универсальная комната ===== */
  rug(375, 705, 250, 150, rugTex('#6d1426', '#b33a4a', '#e0b070'));
  sofa(365, 575, 82, 72, 'n', 0xf2f0ea, 0xffffff);
  cabinet(225, 545, 150, 38, 1.5, 0x8a5a30, 's', 3);
  [175, 225, 275].forEach((u, i) => pot(u, 545, 1.5, [0xb5562f, 0xf2f0ea, 0x2f8fc4][i]));
  gar(150, 568, 300, 568, 1.45);
  table(172, 710, 48, 130, 0.65, 0x8a5a30);
  [[665, '#6fa8dc'], [710, '#d8a15a'], [755, '#8fbf7a']].forEach(([v, c]) => {
    const art = picture(g => { fill(g, c, 0, 0, 256, 256); fill(g, '#fff', 0, 190, 256, 66); dot(g, '#ffe066', 190, 60, 30); g.fillStyle = '#1f5a2a'; g.beginPath(); g.moveTo(90, 60); g.lineTo(40, 200); g.lineTo(140, 200); g.fill(); });
    B(162, v, 0.65, 4, 38, 0.55, 0xc99a3a); wallPlane(X(v), 0.93, Z(164.6), 0.52, 0.45, PI / 2, art, 1).geometry = new T.PlaneGeometry(0.52, 0.45);
  });
  sofa(400, 852, 180, 62, 's', 0xa88a64, 0xbda07a);
  { const u = 555, v = 845;
    Sp(u, v, 0.45, 0.7, 0xd8332a, 0.8); Sp(u, v, 1.05, 0.55, 0xf1c40f); Sp(u, v - 14, 0.98, 0.25, 0xffe9a0);
    [-14, 14].forEach(o => { Sp(u + o, v, 1.35, 0.22, 0x2f6fd0); Sp(u + o * 1.6, v - 6, 0.55, 0.28, 0x2f6fd0, 0.5); Sp(u + o, v - 20, 0.16, 0.34, 0x2f6fd0); Sp(u + o / 2.2, v - 17, 1.12, 0.07, 0x111111); });
    Sp(u, v - 19, 1.02, 0.08, 0x3a2413); col(X(v), Z(u), 0.8, 0.8, 0, 1.3); }
  say('bear', 'Разноцветный плюшевый медведь', 540, 800, 'Мягкий красно-жёлто-синий мишка. Мур!');
  table(205, 852, 56, 46, 0.6, 0x6b4126); B(205, 852, 0.6, 44, 22, 0.3, 0x8a2f22); B(198, 840, 0.65, 18, 3, 0.2, 0xd8c8a0); Sp(218, 839, 0.75, 0.12, 0xd9d9d9); rod(V3(X(852), 0.9, Z(222)), V3(X(860), 1.4, Z(238)), 0.02, 0xcccccc);
  actP('radio', 'Радио', 250, 820, it => { G.radioOn = !G.radioOn; notify(G.radioOn ? '♪ «В лесу родилась ёлочка…»' : 'Радио выключено.', it.id); });
  L(375, 700, 0xffc090, 0.45, 9);

  /* ===== 11. Денис и Вероника ===== */
  rug(420, 320, 85, 210, rugTex('#7a1c4a', '#c24a7a', '#e8c0a0'));
  bed(265, 370, 210, 150, 'w', 0xe4ddd0, [0xffffff, 0xf0e4ea]);
  cabinet(570, 300, 62, 150, 2.55, 0x6b3f1e, 'w', 3);
  sofa(558, 462, 62, 62, 'e', 0x4a3428);
  B(595, 462, 0.95, 8, 40, 0.8, 0x1e1b22); B(595, 440, 1.0, 7, 9, 0.7, 0x1e1b22); B(595, 484, 1.0, 7, 9, 0.7, 0x1e1b22); B(590, 462, 1.3, 3, 8, 0.4, 0xe8e2d8); rod(V3(X(462), 1.75, Z(595)), V3(X(462), 1.95, Z(605)), 0.02, 0x999999);
  say('suit', 'Тёмный бабушкин костюм', 510, 455, 'Строгий костюм бабушки. Шерсть на нём будет заметна!');
  [1.35, 2.0].forEach(y => B(270, 214, y, 190, 24, 0.05, 0x8a5a30));
  lamp(205, 215, 1.4); Cy(260, 215, 1.4, 0.18, 0.35, 0x2f8fc4); Sp(260, 215, 1.86, 0.2, 0xe8457a);
  B(330, 210, 1.4, 34, 4, 0.4, 0xc99a3a);
  const viol = wallPlane(X(212.6), 1.6, Z(330), 0.48, 0.33, -PI / 2, textPic('♥', '#ffe4ee', '#d8336a', 'Виолетта'), 1); viol.geometry = new T.PlaneGeometry(0.48, 0.33);
  [240, 290].forEach((u, i) => B(u, 214, 2.05, 34, 16, 0.2, i ? 0x6d1f2c : 0x2e5e4a));
  cabinet(170, 255, 42, 44, 0.55, 0x6b4126, 'e', 1); lamp(170, 255, 0.55, 0xffc0a0);
  table(300, 486, 100, 40, 0.6, 0x8a5a30);
  L(330, 360, 0xf0c0e0, 0.4, 9);

  /* ===== 12. праздничный зал ===== */
  rug(980, 455, 440, 230, rugTex('#e8dcc0', '#9a2f2f', '#2e6a4a'));
  cabinet(636, 360, 40, 290, 0.9, 0x6b4126, 'e', 5);
  [1.35, 1.85, 2.35].forEach(y => B(632, 360, y, 32, 290, 0.04, mirrorM));
  B(620, 360, 0.9, 3, 290, 1.7, mirrorM);
  [218, 360, 502].forEach(v => B(636, v, 0.9, 40, 5, 1.7, 0x6b4126));
  for (let i = 0; i < 10; i++) { Cy(636, 232 + i * 28, 1.39, 0.12, 0.2, glass(PAL[i % 5], 0.7)); Sp(636, 246 + i * 28, 1.97, 0.18, PAL[(i + 2) % 5]); }
  gar(660, 218, 660, 502, 2.65);
  cabinet(930, 230, 200, 42, 1.0, 0x7a4a26, 's', 4);
  cabinet(1215, 245, 100, 60, 0.75, 0x8a5a30, 's', 2);
  B(1215, 238, 0.75, 76, 42, 0.62, 0x4a3a2c); B(1206, 260, 0.83, 50, 3, 0.46, 0x56737a); [0.95, 1.15].forEach(y => Sp(1243, 260, y, 0.08, 0xc8c8c8));
  B(1195, 268, 0.75, 34, 14, 0.08, 0xd9d9d9); [0, 1].forEach(i => { B(1225 + i * 20, 272, 0.75, 14, 8, 0.04, 0x222222); rod(V3(X(268), 0.79, Z(1200)), V3(X(272), 0.77, Z(1225 + i * 20)), 0.015, 0x111111); });
  say('console', 'Старый ТВ и приставка', 1200, 320, 'Вставлен картридж «9999 in 1». Классика!');
  B(1270, 380, 1.0, 40, 100, 0.06, 0xf08a2a); B(1270, 380, 1.6, 40, 100, 0.06, 0xf08a2a);
  [332, 428].forEach(v => B(1270, v, 0, 40, 5, 1.65, 0xf08a2a)); col(X(380), Z(1270), 1.7, 0.7, 0, 1.7);
  fir(X(355), 1.66, Z(1270), 0.75, 18);
  for (let i = 0; i < 8; i++) Sp(1262 + (i % 2) * 14, 375 + i * 7, 1.14, 0.18, 0xff8c1a);
  actP('mandarin', 'Мандарины', 1220, 395, () => { G.inventory.push('Мандарин'); notify('Ммм, мандарин!', 'mandarin'); });
  Cy(1260, 595, 0, 0.6, 0.5, 0x8a4a2a, true); for (let i = 0; i < 5; i++) Cy(1260 - i * 1.5, 595, 0.5 + i * 0.4, 0.2 - i * 0.02, 0.42, 0x8a6a3a);
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, top = V3(X(595), 2.5, Z(1254)), tip = V3(top.x + Math.cos(a) * 0.95, 2.05, top.z + Math.sin(a) * 0.95), mid = top.clone().lerp(tip, 0.5); mid.y = 2.65; rod(top, mid, 0.14, 0x2e8b3a); rod(mid, tip, 0.09, 0x3aa348); }
  sofa(1005, 588, 310, 64, 's', 0x8a7358, 0xa08a6c);
  table(975, 470, 270, 96, 0.78, 0x7a4a26);
  const cloth = tex(g => { fill(g, '#faf6ee', 0, 0, 256, 256); for (let i = 0; i < 40; i++) dot(g, i % 2 ? '#c0392b' : '#2e7d45', (i % 8) * 32 + 16, Math.floor(i / 8) * 52 + 16, 5); });
  B(975, 470, 0.782, 276, 100, 0.02, 0xfaf6ee); rug(975, 470, 276, 100, cloth, 0.805);
  [520, 420].forEach(v => B(975, v, 0.55, 276, 1.5, 0.24, 0xfaf6ee));
  for (let i = 0; i < 5; i++) [447, 494].forEach(v => { const u = 870 + i * 52; Cy(u, v, 0.81, 0.36, 0.025, 0xf2f2ff); Sp(u, v, 0.86, 0.18, [0xd8402a, 0xe7a521, 0x6a8f2a][i % 3], 0.09); Cy(u + 16, v, 0.81, 0.09, 0.2, glass(0xfff0b0, 0.7)); });
  fir(X(470), 0.81, Z(975), 0.6, 20);
  [905, 1045].forEach(u => { Cy(u, 470, 0.81, 0.5, 0.14, 0xf7f3e8); Sp(u, 470, 0.97, 0.32, u < 975 ? 0xf1d98a : 0xc0552a, 0.18); });
  [860, 935, 1010, 1085].forEach(u => chair(u, 392, 'n', 0x8a5a30));
  chair(806, 470, 'w', 0x8a5a30);
  chair(1146, 470, 'e', 0x8a5a30);
  const leaf = new T.Group(); root.add(leaf); leaf.visible = false;
  [800, 1150].forEach(u => { const m = mesh(geos.box, M(0xfaf6ee), X(470), 0.76, Z(u), leaf); m.scale.set(96 * S, 0.06, 80 * S); });
  actP('festive_table', 'Раздвинуть праздничный стол', 1190, 520, it => { leaf.visible = !leaf.visible; it.prompt = 'E — ' + (leaf.visible ? 'сложить' : 'раздвинуть') + ' стол'; notify(leaf.visible ? 'Стол раздвинут — всем хватит места!' : 'Стол сложен.', it.id); }, { radius: 1.4 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, x = X(450) + Math.cos(a) * 0.55, z = Z(975) + Math.sin(a) * 0.55; rod(V3(X(450), 2.85, Z(975)), V3(x, 2.65, z), 0.04, 0xd9b45a); ball(x, 2.72, z, 0.18, glow(0xffe9b0)); }
  L(820, 420, 0xffd29a, 0.55); L(1150, 420, 0xffd29a, 0.5);

  /* ===== гирлянды комнат, окон и фасада ===== */
  [[620, 210, 1290, 210], [1290, 215, 1290, 620], [150, 210, 600, 210], [150, 532, 450, 532], [150, 900, 600, 900], [840, 642, 1290, 642],
   [850, 1272, 1290, 1272], [1290, 1280, 1290, 1590], [840, 1700, 840, 1835], [1290, 1700, 1290, 2095], [360, 2098, 360, 1650],
   [150, 1270, 330, 1270], [618, 640, 618, 690], [822, 1040, 822, 1250], [350, 1270, 600, 1270]].forEach(a => gar(...a));
  [300, 760, 1050].forEach(u => [202 + 8, 202 - 16].forEach(v => gar(u - 62, v, u + 62, v, 2.45)));
  gar(134, 200, 134, 2110, 3.12); gar(1306, 200, 1306, 2110, 3.12); gar(140, 194, 1300, 194, 3.12);
  gar(140, 2117, 310, 2117, 3.12); gar(850, 2117, 1300, 2117, 3.12); gar(310, 2382, 850, 2382, 3.1);
  gar(304, 2110, 304, 2370, 3.1); gar(856, 2110, 856, 2370, 3.1); gar(1005, 2120, 1135, 2120, 2.45);

  /* ===== крыша ===== */
  const RX0 = X(2110), RX1 = X(200), RC = (RX0 + RX1) / 2, RL = RX1 - RX0 + 1, HW = Z(1300) + 0.6, RISE = 3.4;
  const ang = Math.atan(RISE / HW), slope = Math.hypot(HW, RISE);
  const slate = bricks('#8f969c', '#5d646b'), snowM = M(0xf4f8ff, { emissive: 0x222833 });
  [-1, 1].forEach(s => {
    const a = mesh(new T.BoxGeometry(RL, 0.12, slope), slate, RC, WH + RISE / 2, s * HW / 2, roof); a.rotation.x = s * ang;
    const b = mesh(new T.BoxGeometry(RL - 0.3, 0.14, slope * 0.8), snowM, RC, WH + RISE * 0.6 + 0.13, s * HW * 0.4, roof); b.rotation.x = s * ang;
  });
  const gable = new T.BufferGeometry();
  gable.setAttribute('position', new T.Float32BufferAttribute([0, 0, -HW + 0.5, 0, 0, HW - 0.5, 0, RISE - 0.2, 0], 3));
  gable.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 9, 0, 4.5, 2], 2));
  gable.computeVertexNormals();
  [RX0 - 0.05, RX1 + 0.05].forEach(x => mesh(gable, white, x, WH, 0, roof));
  const rb = (x, y, z, sx, sy, sz, c) => put('box', c, x, y, z, sx, sy, sz, 0, 0, 0, roof);
  rb(RX0 - 0.1, WH + 1.3, 0, 0.1, 1.3, 1.7, 0xe8721c); rb(RX0 - 0.16, WH + 1.3, 0, 0.06, 1.05, 1.45, glow(0xffdf9a)); rb(RX0 - 0.2, WH + 1.3, 0, 0.04, 1.1, 0.09, 0xe8721c);
  rb(2, WH + RISE, -2, 0.9, 1.8, 0.9, 0xa4452f); rb(2, WH + RISE + 0.95, -2, 1.1, 0.15, 1.1, snowM);
  const vr = mesh(new T.BoxGeometry((2370 - 2110) * S + 0.5, 0.12, 560 * S), slate, X(2245), WH + 0.3, Z(580), roof); vr.rotation.z = 0.1;
  const vs = mesh(new T.BoxGeometry((2370 - 2110) * S, 0.1, 540 * S), snowM, X(2240), WH + 0.42, Z(580), roof); vs.rotation.z = 0.1;
  for (let i = 0; i < 40; i++) put('cone', glass(0xcfeaff, 0.8), RX0 + i * RL / 40, WH - 0.05, (i % 2 ? 1 : -1) * (HW - 0.05), 0.08, 0.2 + rnd() * 0.25, 0.08, PI, 0, 0, roof);

  /* ===== двор ===== */
  const snowG = M(0xe9eef7), path = 0xb9b0a6;
  const ground = (x1, x2, z1, z2) => W((x1 + x2) / 2, -0.42, (z1 + z2) / 2, x2 - x1, 0.4, z2 - z1, snowG);
  const hx1 = X(2110), hx2 = X(1600), hz1 = Z(140), hz2 = Z(340);
  ground(-95, hx1, -75, 140); ground(hx2, 70, -75, 140); ground(hx1, hx2, -75, hz1); ground(hx1, hx2, hz2, 140);
  W((hx1 + hx2) / 2, -0.5, (hz1 + hz2) / 2, hx2 - hx1, 0.1, hz2 - hz1, 0x55514a);
  const drift = (x, z, d) => ball(x, 0, z, d, 0xf7faff, d * 0.35);
  for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1; drift(-14 + rnd() * 30, s * (10.2 + rnd() * 0.5), 0.7 + rnd()); }
  const pathW = (x1, z1, x2, z2) => W((x1 + x2) / 2, -0.02, (z1 + z2) / 2, Math.abs(x2 - x1) + 1.6, 0.025, Math.abs(z2 - z1) + 1.6, path);
  const pz = Z(592);
  pathW(-25, pz, -20.6, pz); pathW(-23, pz, -23, 22); pathW(-69, 4, -23, 4);

  const lantern = (x, z, lit) => {
    cyl(x, 0, z, 0.18, 2.8, 0x2b2f36, true); W(x, 2.8, z, 0.42, 0.42, 0.42, glow(0xffd27a)); cone(x, 3.22, z, 0.75, 0.3, 0x2b2f36); drift(x, z, 0.8);
    if (lit) light(x, 3, z, 0xffc060, 0.6, 14);
  };
  lantern(-22, -6, true); lantern(-22, 6); lantern(-37, 6, true); lantern(-56, 6); lantern(-30, 24, true); lantern(19, -14);

  const fenceRun = (x1, z1, x2, z2, c, h) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(len / 0.42), alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
    for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, z = z1 + (z2 - z1) * i / n; W(x, 0, z, 0.1, h - (i % 2) * 0.08, 0.1, c); }
    [0.35, h - 0.35].forEach(y => W((x1 + x2) / 2, y, (z1 + z2) / 2, alongX ? len : 0.07, 0.09, alongX ? 0.07 : len, c));
    W((x1 + x2) / 2, h, (z1 + z2) / 2, alongX ? len : 0.18, 0.07, alongX ? 0.18 : len, 0xf7faff);
    col((x1 + x2) / 2, (z1 + z2) / 2, alongX ? len : 0.2, alongX ? 0.2 : len, 0, h);
  };
  const F = 0x6e6258;
  fenceRun(-70, -40, -10, -40, F, 1.5); fenceRun(-7, -40, 50, -40, F, 1.5); fenceRun(50, -40, 50, 32, F, 1.5); fenceRun(-70, -40, -70, 32, F, 1.5);
  fenceRun(-70, 32, -25, 32, F, 1.5); fenceRun(-21, 32, 50, 32, F, 1.5);
  [-25, -21].forEach(x => { W(x, 0, 32, 0.5, 2, 0.5, 0xf2f2f2, true); ball(x, 2.1, 32, 0.6, 0xf7faff, 0.3); });
  const gate = new T.Group(); gate.position.set(-25, 0, 32); root.add(gate);
  for (let i = 0; i < 9; i++) { const m = mesh(geos.box, M(0xe8721c), 0.35 + i * 0.4, 0.75, 0, gate); m.scale.set(0.14, 1.4, 0.08); }
  [0.4, 1.1].forEach(y => { const m = mesh(geos.box, M(0xc9601a), 1.95, y, 0, gate); m.scale.set(3.5, 0.12, 0.1); });
  gate.rotation.y = 1.5;
  act('gate', 'Оранжевая калитка', -23, 0.8, 32, it => {
    const open = gate.rotation.y !== 0; gate.rotation.y = open ? 0 : 1.5;
    if (open) it.box = col(-23, 32, 3.5, 0.2, 0, 1.5); else if (it.box) G.colliders.splice(G.colliders.indexOf(it.box), 1);
  }, { radius: 2.5 });

  /* беседка с прозрачной крышей напротив веранды */
  { const cx = -29, cz = pz, o = 0xe8721c;
    floor(cx - 3, cx + 3, cz - 3, cz + 3, planks('#c98a4a', '#8a5a28'), 0.02);
    [-3, 3].forEach(a => [-3, 3].forEach(b => W(cx + a, 0, cz + b, 0.22, 2.8, 0.22, o, true)));
    [-3, 3].forEach(a => { W(cx + a, 2.8, cz, 0.2, 0.18, 6.2, o); W(cx, 2.8, cz + a, 6.2, 0.18, 0.2, o); W(cx, 0.9, cz + a, 6, 0.1, 0.1, o, true); });
    W(cx - 3, 0.9, cz, 0.1, 0.1, 6, o, true);
    const gm = glass(0xbfe8ff, 0.25);
    [-1, 1].forEach(s => { const m = mesh(new T.BoxGeometry(6.5, 0.05, 3.6), gm, cx, 3.6, cz + s * 1.6); m.rotation.x = s * 0.46; for (let i = -3; i <= 3; i += 1.5) rod(V3(cx + i, 4.4, cz), V3(cx + i, 2.95, cz + s * 3.2), 0.07, o); });
    rod(V3(cx - 3.2, 4.4, cz), V3(cx + 3.2, 4.4, cz), 0.12, o);
    W(cx, 0.7, cz, 1.4, 0.1, 2, 0x8a5a30); W(cx, 0, cz, 0.2, 0.7, 0.2, 0x8a5a30); col(cx, cz, 1.4, 2, 0, 0.8);
    [-1.3, 1.3].forEach(a => { W(cx + a, 0.4, cz, 0.55, 0.1, 2.2, o, true); [-0.9, 0.9].forEach(b => W(cx + a, 0, cz + b, 0.4, 0.4, 0.1, 0x8a5a30)); });
    cyl(cx, 0.8, cz, 0.35, 0.4, 0xd0d5d8); cyl(cx, 1.2, cz, 0.2, 0.12, 0xb0b5b8);
    [[-3, -3, 3, -3], [3, -3, 3, 3], [3, 3, -3, 3], [-3, 3, -3, -3]].forEach(([a, b, c, d]) => garlandW(V3(cx + a, 2.8, cz + b), V3(cx + c, 2.8, cz + d), 0.25));
    room('besedka', 'Беседка', cx - 3, cx + 3, cz - 3, cz + 3);
  }
  fir(-27, 0, 9.5, 3.6, 110); col(-27, 9.5, 1.6, 1.6, 0, 3);

  /* бассейн-восьмёрка */
  [-34.2, -30.4].forEach(x => {
    for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2, px = x + Math.cos(a) * 2.1, z = 14 + Math.sin(a) * 2.1; if (Math.abs(px + 32.3) < 0.35) continue; put('box', 0x1f6fd0, px, 0.5, z, 0.18, 1, 0.6, 0, -a, 0); if (i % 4 === 0) cyl(px, 0, z, 0.14, 1.1, 0xdfe6ee); }
    cyl(x, 0.02, 14, 4.1, 0.75, M(0x9ad4f0, { emissive: 0x113344 })); col(x, 14, 4, 4, 0, 1);
    for (let i = 0; i < 12; i++) drift(x + rnd() * 2.6 - 1.3, 14 + rnd() * 2.6 - 1.3, 0.3);
  });
  room('bassein', 'Замёрзший бассейн', -36.5, -28, 11.5, 16.5);

  /* постройки: стены с проёмом + двускатная крыша */
  const building = (id, name, cx, cz, sx, sz, h, mat, doorSide, o) => {
    o = o || {};
    const t = 0.24, dw = o.dw || 2.2, dh = Math.min(o.dh || 2.3, h - 0.1);
    const side = (axis, pos, len, hasDoor) => {
      const parts = hasDoor ? [[-len / 2, -dw / 2], [dw / 2, len / 2]] : [[-len / 2, len / 2]];
      parts.forEach(([a, b]) => {
        const l = b - a, m = (a + b) / 2;
        const x = axis === 'x' ? cx + pos : cx + m, z = axis === 'x' ? cz + m : cz + pos;
        const g = axis === 'x' ? new T.BoxGeometry(t, h, l) : new T.BoxGeometry(l, h, t), uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * l / 2, uv.getY(i) * h / 2);
        mesh(g, mat, x, h / 2, z); col(x, z, axis === 'x' ? t : l, axis === 'x' ? l : t, 0, h);
      });
      if (hasDoor) W(axis === 'x' ? cx + pos : cx, dh, axis === 'x' ? cz : cz + pos, axis === 'x' ? t : dw, h - dh, axis === 'x' ? dw : t, o.trim || 0x4a3a2c);
    };
    side('x', sx / 2, sz, doorSide === '+x'); side('x', -sx / 2, sz, doorSide === '-x');
    side('z', sz / 2, sx, doorSide === '+z'); side('z', -sz / 2, sx, doorSide === '-z');
    floor(cx - sx / 2, cx + sx / 2, cz - sz / 2, cz + sz / 2, o.floor || wood, 0.015);
    const rise = o.rise || sz * 0.22, hw = sz / 2 + 0.35, a = Math.atan(rise / hw), sl = Math.hypot(hw, rise);
    [-1, 1].forEach(s => {
      const r = mesh(new T.BoxGeometry(sx + 0.6, 0.12, sl), o.roof || slate, cx, h + rise / 2, cz + s * hw / 2, yardRoof); r.rotation.x = s * a;
      const sn = mesh(new T.BoxGeometry(sx + 0.4, 0.12, sl * 0.78), snowM, cx, h + rise * 0.6 + 0.13, cz + s * hw * 0.4, yardRoof); sn.rotation.x = s * a;
    });
    const gg = new T.BufferGeometry();
    gg.setAttribute('position', new T.Float32BufferAttribute([0, 0, -sz / 2, 0, 0, sz / 2, 0, rise * 0.94, 0], 3));
    gg.setAttribute('uv', new T.Float32BufferAttribute([0, 0, sz / 2, 0, sz / 4, rise / 2], 2)); gg.computeVertexNormals();
    [-sx / 2, sx / 2].forEach(x => mesh(gg, mat, cx + x, h, cz, yardRoof));
    sheds.push(room(id, name, cx - sx / 2, cx + sx / 2, cz - sz / 2, cz + sz / 2));
  };
  const winW = (x, y, z, alongX) => { W(x, y, z, alongX ? 1.3 : 0.08, 1, alongX ? 0.08 : 1.3, 0xe8721c); W(x, y + 0.1, z, alongX ? 1.1 : 0.1, 0.8, alongX ? 0.1 : 1.1, glow(0xffdf9a)); W(x, y + 0.1, z, alongX ? 0.07 : 0.12, 0.8, alongX ? 0.12 : 0.07, 0xe8721c); };
  const crate = (x, z, y, c) => { W(x, y || 0, z, 0.8, 0.6, 0.8, c || 0x9a7444, !y); W(x, (y || 0) + 0.25, z, 0.83, 0.07, 0.83, 0x6b4a28); };
  const dark = logs('#5a4332', '#2e2016'), oldW = logs('#8a7a68', '#55483a'), brick = bricks('#eeeae4', '#b9b2a8');

  building('garazh_beliy', 'Белый кирпичный гараж', -38, 23, 7, 6, 3, brick, '-z', { dw: 3.6, floor: M(0x8b8b88) });
  for (let i = 0; i < 9; i++) rod(V3(-39.7 + i * 0.12, 0, 20 - i * 0.04), V3(-39.7 + i * 0.12, 2.3, 20 - i * 0.04), 0.05, 0x777d84);
  [[-35.8, 24.5], [-35.8, 23], [-40.5, 25]].forEach(([x, z]) => crate(x, z));
  put('tor', 0x1c1c1c, -40.8, 0.6, 22, 1.2, 1.2, 1.2, 0, PI / 2);
  building('garazh_stariy', 'Старый деревянный гараж', -53, 23, 7, 6, 3, oldW, '-z', { dw: 3.4, roof: bricks('#a0705a', '#6a4638'), floor: M(0x6b5a48) });
  [-55.6, -50.4].forEach(x => W(x, 0, 19.6, 1.6, 2.4, 0.15, 0x8a7a68, true));
  W(-55.6, 0, 24.8, 1.4, 0.9, 1.6, 0x6b4a28, true); for (let i = 0; i < 5; i++) cyl(-55.9 + i * 0.25, 0.9, 24.8, 0.12, 0.35, 0x8d939a);
  crate(-51, 25); crate(-51, 25, 0.6);

  /* люк Подвала №2 между гаражами */
  W(-45.5, 0, 23, 2, 0.08, 2, 0x4a3a2c); for (let i = -2; i <= 2; i++) W(-45.5 + i * 0.4, 0.08, 23, 0.34, 0.04, 1.8, 0x7a5a38);
  put('tor', 0x333333, -45.5, 0.14, 23, 0.4, 0.4, 0.4, PI / 2); drift(-46.8, 24.2, 1.4);
  act('lyuk_podval2', 'Спуститься в Подвал №2', -45.5, 0.5, 23, () => teleport(-61.5, 0, -220));

  building('kuryatnik', 'Курятник и гараж-склад', -52, -19, 8, 7, 2.8, dark, '+x');
  for (let i = 0; i < 4; i++) { const x = -54.5 + (i % 2) * 1.6, z = -21 + i * 0.9; ball(x, 0.35, z, 0.55, i % 2 ? 0xffffff : 0xb5651d, 0.45); ball(x + 0.25, 0.65, z, 0.25, i % 2 ? 0xffffff : 0xb5651d); cone(x + 0.25, 0.75, z, 0.12, 0.15, 0xd8332a); cone(x + 0.4, 0.58, z, 0.09, 0.12, 0xf1a20f); }
  [0.6, 1.2].forEach(y => W(-54.5, y, -17, 2, 0.08, 0.5, 0x8a7a68)); for (let i = 0; i < 4; i++) ball(-55.2 + i * 0.45, 0.75, -17, 0.2, 0xfff4dc, 0.26);
  crate(-50, -21.5); crate(-50, -16.5);
  building('saray', 'Сарай из тёмных брёвен', -42, -20, 6, 7, 2.8, dark, '+z');
  for (let i = 0; i < 18; i++) rod(V3(-44.6, 0.2 + Math.floor(i / 6) * 0.3, -22.8 + (i % 6) * 0.32), V3(-43.4, 0.2 + Math.floor(i / 6) * 0.3, -22.8 + (i % 6) * 0.32), 0.28, 0x9a6a3c);
  col(-44, -22, 1.3, 2, 0, 1);

  building('banya', 'Баня: предбанник и парилка', -61, -31, 10, 8, 3, logs('#46342a', '#21160f'), '+x', { floor: planks('#a07a52', '#5e4228') });
  [[-33.1, -35, -32.1], [-27, -29.9, -27]].forEach(([c, a, b]) => W(-62, 0, (a + b) / 2, 0.2, 3, b - a, dark, true));
  W(-62, 2.3, -31, 0.2, 0.7, 2.2, dark);
  W(-64.6, 0, -33.7, 1.6, 1, 1.6, 0x55504a, true); for (let i = 0; i < 14; i++) ball(-65.1 + rnd(), 1.1, -34.2 + rnd(), 0.35, 0x8a8a86); cyl(-64.6, 1, -34.4, 0.35, 3.8, 0x333333); ball(-64.6, 0.5, -32.88, 0.3, glow(0xff6a20));
  [0.5, 1.1].forEach((y, i) => W(-65.3 + (1 - i) * 0.7, y, -29, 0.7, 0.1, 3.6, 0xc99a62, true));
  W(-58, 0.45, -34.2, 2.4, 0.1, 0.7, 0xc99a62, true); cyl(-57, 0, -28, 0.8, 0.8, 0x8a5a30, true); cyl(-56.8, 1.5, -34.6, 0.12, 0.8, 0x6a8f2a); ball(-56.8, 2.3, -34.6, 0.5, 0x7a8f3a, 0.7);
  winW(-58, 1.2, -26.9, true);
  act('banya_pech', 'Банная печь', -63.4, 0.8, -33.5, () => { G.heat = Math.min(100, G.heat + 25); notify('Пар так и валит! Тепло +25.', 'banya_pech'); });

  /* арочный парник */
  { const cx = -60, cz = -9, len = 10, r = 3;
    floor(cx - len / 2, cx + len / 2, cz - r, cz + r, M(0x6b4a30), 0.015);
    for (let x = -len / 2; x <= len / 2; x += 2) for (let i = 0; i < 12; i++) rod(V3(cx + x, Math.sin(i / 12 * PI) * r, cz + Math.cos(i / 12 * PI) * r), V3(cx + x, Math.sin((i + 1) / 12 * PI) * r, cz + Math.cos((i + 1) / 12 * PI) * r), 0.08, 0xc8d0d8);
    const g = new T.CylinderGeometry(r, r, len, 20, 1, true, 0, PI);
    const m = mesh(g, glass(0xd8f4ff, 0.22), cx, 0, cz); m.rotation.z = PI / 2;
    [-r, r].forEach(z => col(cx, cz + z, len, 0.2, 0, 1.6));
    [-1.8, 1.8].forEach(z => { W(cx, 0, cz + z, 8.5, 0.3, 1.3, 0x5a3c24, true); for (let i = 0; i < 14; i++) ball(cx - 4 + i * 0.6, 0.42, cz + z, 0.34, 0x4f9a3a); });
    col(cx - len / 2, cz - 2.1, 0.2, 1.8, 0, 2); col(cx - len / 2, cz + 2.1, 0.2, 1.8, 0, 2); col(cx + len / 2, cz, 0.2, 6, 0, 2.5);
    W(cx, r, cz, len, 0.08, 0.8, 0xf7faff);
    room('parnik', 'Арочный парник', cx - len / 2, cx + len / 2, cz - r, cz + r);
  }

  /* вольер Байкала */
  { const x1 = -51, x2 = -39, z1 = -9, z2 = 1.5, gr = 0x2e8b4a;
    const mesh2 = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 0.35), alongX = az === bz;
      for (let i = 0; i <= n; i++) W(ax + (bx - ax) * i / n, 0, az + (bz - az) * i / n, i % 6 ? 0.025 : 0.1, 1.8, i % 6 ? 0.025 : 0.1, gr);
      [0.3, 0.7, 1.1, 1.5, 1.8].forEach(y => W((ax + bx) / 2, y, (az + bz) / 2, alongX ? len : 0.03, 0.03, alongX ? 0.03 : len, gr));
      col((ax + bx) / 2, (az + bz) / 2, alongX ? len : 0.1, alongX ? 0.1 : len, 0, 1.8);
    };
    mesh2(x1, z1, x2, z1); mesh2(x1, z1, x1, z2); mesh2(x2, z1, x2, z2); mesh2(x1, z2, -46.2, z2); mesh2(-43.8, z2, x2, z2);
    W(-48.5, 0, -6, 2, 1.3, 1.8, 0xb98a52, true); [-1, 1].forEach(s => put('box', 0x6b4a32, -48.5, 1.6, -6 + s * 0.5, 2.3, 0.1, 1.25, s * 0.55)); drift(-48.5, -6, 1.2); ball(-48.5, 1.95, -6, 1.6, 0xf7faff, 0.25);
    W(-47.45, 0, -6, 0.08, 0.85, 0.7, 0x1a120c);
    cyl(-46, 0, -4, 0.6, 0.18, 0x8d939a); cyl(-46, 0, -2.8, 0.5, 0.2, 0x2f8fc4);
    act('baikal_bowl', 'Миска Байкала', -46, 0.6, -4, () => notify('Байкал благодарно виляет хвостом!', 'baikal_bowl'));
    room('volier', 'Вольер Байкала', x1, x2, z1, z2);
  }

  /* 30 грядок */
  for (let c = 0; c < 2; c++) for (let i = 0; i < 15; i++) {
    const x = 25 + c * 15, z = -35 + i * 4.3;
    W(x, 0, z, 11, 0.14, 1.5, 0x5a4332); W(x, 0.14, z, 10.8, 0.12, 1.2, 0xf4f8ff);
    for (let k = 0; k < 9; k++) drift(x - 4.8 + k * 1.2 + rnd() * 0.3, z, 0.7);
    if (i % 3 === 0) for (let k = 0; k < 6; k++) cyl(x - 5 + k * 2, 0, z, 0.06, 0.8, 0x7a6248);
  }
  room('ogorod', 'Огород (30 грядок)', 19, 46, -37, 27);
  const tree = (x, z, h) => { cyl(x, 0, z, h * 0.12, h * 0.55, 0x5b4634, true); for (let i = 0; i < 5; i++) { const px = x + rnd() * h * 0.4 - h * 0.2, pz2 = z + rnd() * h * 0.4 - h * 0.2, y = h * 0.6 + rnd() * h * 0.3; rod(V3(x, h * 0.45, z), V3(px, y, pz2), 0.1, 0x5b4634); ball(px, y + 0.15, pz2, h * 0.3, 0xf2f6ff, h * 0.2); } };
  [-32, -22, -12, -2, 8, 18, 27].forEach(z => tree(48, z, 3)); [-38, -28, -18, -8].forEach(x => tree(x, -36, 3.2)); [10, 16].forEach(x => tree(x, 27, 2.8));
  for (let i = 0; i < 30; i++) { const x = -16 + rnd() * 30; ball(x, 0.3, 13 + rnd() * 1.2, 0.7, i % 3 ? 0xf2f6ff : 0x2f5a3a, 0.55); }
  for (let z = -8; z < 24; z += 1.1) if (Math.abs(z - 4) > 2) ball(-20.9, 0.2, z, 0.6, 0xf2f6ff, 0.45);
  for (let i = 0; i < 6; i++) { const x = -17 + i * 1.6; cyl(x, 0, -24, 0.1, 2, 0x6b4a32, true); W(x, 1.9, -24, 0.1, 0.08, 3, 0x6b4a32); for (let k = 0; k < 5; k++) ball(x, 1.9, -25.3 + k * 0.65, 0.35, 0xf2f6ff, 0.18); }
  for (let i = 0; i < 4; i++) { const x = 4 + i * 2.2; cyl(x, 0, -20, 0.9, 0.35, 0x6b4a32, true); ball(x, 0.45, -20, 0.8, 0xf2f6ff, 0.35); }

  /* гигантская берёза за забором */
  { const bx = -8.5, bz = -44.5, trunk = tex(g => { fill(g, '#f3f1ea', 0, 0, 256, 256); for (let i = 0; i < 70; i++) fill(g, '#26211d', rnd() * 256, rnd() * 256, 10 + rnd() * 30, 3 + rnd() * 5); });
    mesh(new T.CylinderGeometry(0.55, 1.15, 16, 16), trunk, bx, 8, bz); col(bx, bz, 1.7, 1.7, 0, 16);
    const perches = [V3(bx, 0, bz + 2)];
    [[3, 0.6], [5.2, 2.4], [7.4, 4.2], [9.6, 6], [11.8, 1.3], [14, 3.4]].forEach(([y, a]) => {
      const end = V3(bx + Math.cos(a) * 3.8, y + 0.5, bz + Math.sin(a) * 3.8);
      rod(V3(bx, y - 0.3, bz), end, 0.45, 0xeeeae0); rod(V3(bx, y - 0.02, bz), V3(end.x, end.y + 0.2, end.z), 0.2, 0xf7faff);
      for (let i = 0; i < 4; i++) { const p = end.clone().add(V3(rnd() * 2 - 1, rnd(), rnd() * 2 - 1)); ball(p.x, p.y + 0.6, p.z, 1.3, 0xeef3fc, 0.8); rod(end, p, 0.07, 0x8a7a68); }
      perches.push(V3(bx + Math.cos(a) * 2.1, y + 0.35, bz + Math.sin(a) * 2.1));
    });
    for (let i = 0; i < 34; i++) { const a = rnd() * 7, r = rnd() * 3; ball(bx + Math.cos(a) * r, 15 + rnd() * 4, bz + Math.sin(a) * r, 1.4 + rnd() * 1.2, 0xf4f8ff, 1.1); }
    G.climbables = G.climbables || []; G.climbables.push({ name: 'Гигантская Берёза', x: bx, z: bz, radius: 1.2, height: 16, perches });
    let level = 0;
    const climb = act('climb_birch', 'Залезть на берёзу', bx, 0.8, bz + 1.6, it => {
      level = (level + 1) % perches.length;
      const p = perches[level];
      G.climbing = level > 0; teleport(p.x, p.y, p.z);
      it.position.set(p.x, p.y + 0.5, p.z); if (!level) it.position.set(bx, 0.8, bz + 1.6);
      it.prompt = !level ? 'E — залезть на берёзу' : level === perches.length - 1 ? 'E — спуститься вниз' : 'E — лезть выше';
    }, { radius: 2.2 });
    climb.perches = perches;
    room('bereza', 'Гигантская Берёза', bx - 4, bx + 4, bz - 4, -40);
  }

  /* соседский участок: на 20% больше нашего */
  { const x1 = -70, x2 = 50, z1 = 38, z2 = 38 + 72 * 1.2;
    fenceRun(x1, z1, -25, z1, 0x7a5a40, 1.6); fenceRun(-21, z1, x2, z1, 0x7a5a40, 1.6);
    fenceRun(x1, z2, x2, z2, 0x7a5a40, 1.6); fenceRun(x1, z1, x1, z2, 0x7a5a40, 1.6); fenceRun(x2, z1, x2, z2, 0x7a5a40, 1.6);
    const sm = siding('#d9b77a', '#a8854c');
    building('sosed_dom', 'Дом соседей (2 этажа)', -22, 66, 14, 11, 6, sm, '-z', { rise: 3, dh: 2.4, trim: 0x8a3a2a });
    W(-22, 3, 66, 13.8, 0.12, 10.8, 0x8a5a30);
    [-26.5, -17.5].forEach(x => { winW(x, 1.1, 60.35, true); winW(x, 4, 60.35, true); }); winW(-22, 4, 60.35, true);
    garlandW(V3(-29, 5.9, 60.2), V3(-15, 5.9, 60.2), 0.3); garlandW(V3(-29, 3.1, 60.2), V3(-15, 3.1, 60.2), 0.3);
    W(-25, 0, 68, 3, 0.8, 1.4, 0x3f7a4a, true); W(-18, 0, 68, 1.6, 0.8, 2.6, 0x7a4a26, true);
    W(2, 0, 58, 2, 2.4, 2, 0x55483a, true); cone(2, 2.4, 58, 3, 1, 0x3a302a); cyl(2.4, 2.8, 58.4, 0.35, 1.4, 0x222222); W(2, 0.7, 56.96, 1.1, 1.2, 0.06, 0x2a1c12);
    for (let i = 0; i < 6; i++) ball(2.4 + i * 0.08, 4.4 + i * 0.45, 58.4, 0.4 + i * 0.12, glass(0xbbbbbb, 0.35));
    act('koptilnya', 'Коптильня соседей', 2, 0.8, 56.3, () => notify('Пахнет копчёной рыбой… но это чужое!', 'koptilnya'));
    W(14, 0, 62, 2.6, 1.7, 2.2, 0x9a7444, true); [-1, 1].forEach(s => put('box', 0x8a3a2a, 14, 2.05, 62 + s * 0.62, 2.9, 0.12, 1.55, s * 0.55)); W(12.68, 0, 62, 0.06, 1.1, 0.9, 0x140c08); ball(14, 2.5, 62, 2.2, 0xf7faff, 0.3); cyl(11.5, 0, 63, 0.7, 0.2, 0x8d939a);
    act('alabai', 'Будка алабая', 11.8, 0.8, 62, () => notify('Р-р-р! Алабай не любит гостей!', 'alabai'), { radius: 2 });
    for (let i = 0; i < 12; i++) { W(28, 0, 48 + i * 6, 24, 0.14, 1.6, 0x5a4332); for (let k = 0; k < 14; k++) drift(17 + k * 1.7, 48 + i * 6, 0.9); }
    for (let i = 0; i < 12; i++) tree(-62 + (i % 2) * 7, 46 + i * 6.5, 3.2);
    lantern(-18, 50);
    room('sosedi', 'Соседский участок', x1, x2, z1, z2);
  }

  room('dvor', 'Двор', -70, 50, -40, 32);
  for (let i = 0; i < 90; i++) { const x = -90 + rnd() * 156, z = i % 2 ? -52 - rnd() * 18 : 128 + rnd() * 10; cone(x, 0, z, 3, 5 + rnd() * 3, 0x1f4a35); cone(x, 3.2, z, 1.9, 2.6, 0xeef3fc); }
  { const x = -12, z = 16.5; ball(x, 0.6, z, 1.3, 0xffffff); ball(x, 1.55, z, 0.95, 0xffffff); ball(x, 2.3, z, 0.65, 0xffffff); put('cone', 0xff8c1a, x - 0.45, 2.3, z, 0.14, 0.45, 0.14, 0, 0, PI / 2); [-0.13, 0.13].forEach(o => ball(x - 0.29, 2.43, z + o, 0.09, 0x111111)); cyl(x, 2.6, z, 0.5, 0.4, 0xc0392b); col(x, z, 1.3, 1.3, 0, 2.6); }

  /* ===== подвалы и чердак (отдельные зоны в стороне от карты) ===== */
  const secretRoom = (id, name, cx, cz, sx, sz, wallMat, floorMat, lc) => {
    floor(cx - sx / 2, cx + sx / 2, cz - sz / 2, cz + sz / 2, floorMat, 0.01);
    [[cx, cz - sz / 2, sx, 0.3], [cx, cz + sz / 2, sx, 0.3], [cx - sx / 2, cz, 0.3, sz], [cx + sx / 2, cz, 0.3, sz]].forEach(([x, z, w, d]) => {
      const alongX = w > d, len = alongX ? w : d;
      wallPlane(x, 1.5, z, len, 3, alongX ? (z < cz ? 0 : PI) : (x < cx ? PI / 2 : -PI / 2), wallMat, 2);
      col(x, z, w, d, 0, 3);
    });
    light(cx, 2.6, cz, lc, 0.7, 14);
    room(id, name, cx - sx / 2, cx + sx / 2, cz - sz / 2, cz + sz / 2);
  };
  const ladder = (x, z) => { [-0.35, 0.35].forEach(o => W(x, 0, z + o, 0.1, 3, 0.1, 0x8a5a30)); for (let y = 0.3; y < 3; y += 0.35) W(x, y, z, 0.08, 0.07, 0.7, 0x8a5a30); };
  const shelves = (x, z, n, kind) => [0.4, 1.1, 1.8].forEach(y => {
    W(x, y, z, n * 0.4, 0.07, 0.55, 0x6b4a28);
    for (let i = 0; i < n; i++) { const px = x - n * 0.2 + 0.2 + i * 0.4;
      if (kind) { cyl(px, y + 0.07, z, 0.26, 0.34, glass([0xd8332a, 0x6a8f2a, 0xe7a521][(i + Math.round(y)) % 3], 0.8)); cyl(px, y + 0.41, z, 0.2, 0.05, 0xc9a227); }
      else { W(px, y + 0.07, z, 0.3, 0.14 + (i % 3) * 0.1, 0.3, [0xc0392b, 0x55606a, 0xd9a520][i % 3]); rod(V3(px, y + 0.3, z - 0.15), V3(px + 0.1, y + 0.45, z + 0.15), 0.05, 0x8d939a); } }
  });
  const earth = bricks('#6a5040', '#3a2a20');
  secretRoom('podval1', 'Подвал №1', 60, -220, 9, 8, earth, M(0x4a3a2c), 0xffb060);
  shelves(60, -223.5, 14, true); col(60, -223.5, 5.8, 0.6, 0, 2.2); shelves(60, -216.5, 10, true); col(60, -216.5, 4.2, 0.6, 0, 2.2);
  [[63, -221.5], [63, -220.4], [63, -219.3], [62, -221.5]].forEach(([x, z], i) => { crate(x, z); for (let k = 0; k < 7; k++) ball(x + rnd() * 0.5 - 0.25, 0.66, z + rnd() * 0.5 - 0.25, 0.22, 0xb08a52, 0.17); });
  crate(63, -221, 0.6); ladder(56, -220);
  act('exit_podval1', 'Подняться из подвала', 56.6, 0.8, -220, () => teleport(X(1040), 0, Z(720)));

  secretRoom('podval2', 'Подвал №2', -60, -220, 9, 8, brick, M(0x5a554c), 0xfff0c0);
  shelves(-59.5, -223.5, 14, false); col(-59.5, -223.5, 5.8, 0.6, 0, 2.2);
  [[-57, -218], [-57, -219], [-58, -217.5], [-57, -221]].forEach(([x, z]) => crate(x, z)); crate(-57, -218.5, 0.6);
  W(-60, 0.8, -217, 2.6, 0.12, 1, 0x8a5a30); [-1.2, 1.2].forEach(o => W(-60 + o, 0, -217, 0.12, 0.8, 0.9, 0x5a3c24)); col(-60, -217, 2.6, 1, 0, 1);
  for (let i = 0; i < 5; i++) { W(-61 + i * 0.5, 0.92, -217, 0.1, 0.06, 0.6, 0x8a5a30); W(-61 + i * 0.5, 0.92, -217.35, 0.25, 0.14, 0.14, 0x777d84); }
  ladder(-64, -220);
  act('exit_podval2', 'Подняться во двор', -63.4, 0.8, -220, () => teleport(-43.5, 0, 23));

  secretRoom('cherdak', 'Ретро-чердак СССР', 0, -220, 16, 11, logs('#7a5636', '#3e2a18'), planks('#8a6238', '#4a3018'), 0xffb869);
  for (let x = -7; x <= 7; x += 3.5) {
    [-1, 1].forEach(s => { rod(V3(x, 1.6, -220 + s * 5.3), V3(x, 4.3, -220), 0.22, 0x5a3c22); cyl(x, 0, -220 + s * 4, 0.24, 2.3, 0x5a3c22, true); });
    W(x, 3.2, -220, 0.16, 0.16, 4.4, 0x5a3c22);
  }
  rod(V3(-8, 4.3, -220), V3(8, 4.3, -220), 0.25, 0x5a3c22);
  W(0, 0, -224.6, 1.8, 0.75, 0.8, 0x6b4126, true); W(0, 0.75, -224.6, 1.3, 0.75, 0.5, 0x7a3f1e); W(-0.3, 0.9, -224.33, 0.55, 0.42, 0.05, 0xd8c8a0); [0.2, 0.45].forEach(x => ball(x, 0.95, -224.33, 0.14, 0x222222)); ball(0.32, 1.3, -224.33, 0.1, glow(0x50ff80));
  act('lamp_radio', 'Ламповое радио', 0, 0.8, -223.5, () => notify('Шипение… «Говорит Москва! До Нового года остаётся пять минут».', 'lamp_radio'));
  [[5, 0x7a4a26], [5.2, 0x3f5a3a], [5.1, 0x8a2f22]].forEach(([x, c], i) => { W(x, i * 0.4, -223.5, 1.4 - i * 0.2, 0.38, 0.8, c); W(x, i * 0.4 + 0.17, -223.09, 0.5, 0.06, 0.03, 0xd9b45a); }); col(5, -223.5, 1.4, 0.8, 0, 1.2);
  W(6.2, 0, -221.8, 1, 0.45, 0.7, 0x55402a, true);
  [['МИР! ТРУД! МАЙ!', '#c4231c', '#ffe066', -4], ['С НОВЫМ ГОДОМ!', '#1d4f8f', '#ffffff', 2.8], ['СССР ★', '#a81812', '#ffd633', -1.8]].forEach(([t, bg, fg, x]) => {
    const p = wallPlane(x, 1.7, -225.3, 1.6, 1.5, 0, textPic(t, bg, fg, '★ 1975 ★'), 1); p.geometry = new T.PlaneGeometry(1.6, 1.5);
  });
  [[-5.5, -217.5], [-4, -217]].forEach(([x, z]) => { crate(x, z); for (let i = 0; i < 9; i++) ball(x - 0.25 + (i % 3) * 0.25, 0.7, z - 0.25 + Math.floor(i / 3) * 0.25, 0.22, PAL[(i + Math.round(-x)) % 5]); });
  fir(-6, 0, -223.5, 1.4, 30);
  garlandW(V3(-7.5, 2.7, -225.2), V3(7.5, 2.7, -225.2), 0.4);
  ladder(-7.4, -220);
  act('exit_cherdak', 'Спуститься в кобурок', -6.8, 0.8, -220, () => teleport(X(1360), 0, Z(520)));
  act('lyuk_cherdak', 'Лаз на ретро-чердак (над шкафом)', X(1345), 1, Z(560), () => teleport(-5.8, 0, -220));

  /* ===== сборка пакетов ===== */
  batches.forEach(b => {
    const im = new T.InstancedMesh(b.geo, b.mat, b.list.length);
    b.list.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; b.parent.add(im);
  });
  const bulbMesh = new T.InstancedMesh(new T.SphereGeometry(0.05, 6, 5), new T.MeshBasicMaterial({ color: 0xffffff }), bulbs.length);
  const color = new T.Color();
  bulbs.forEach((b, i) => { tmp.position.copy(b.p); tmp.rotation.set(0, 0, 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix(); bulbMesh.setMatrixAt(i, tmp.matrix); bulbMesh.setColorAt(i, color.set(PAL[i % 5])); });
  bulbMesh.frustumCulled = false; root.add(bulbMesh);

  /* ===== снег ===== */
  const N = 3500, sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { sp[i * 3] = -72 + Math.random() * 124; sp[i * 3 + 1] = Math.random() * 16; sp[i * 3 + 2] = -48 + Math.random() * 110; }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const flake = document.createElement('canvas'); flake.width = flake.height = 32;
  { const g = flake.getContext('2d'); dot(g, 'rgba(255,255,255,.95)', 16, 16, 12); }
  const snow = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 0.13, map: new T.CanvasTexture(flake), transparent: true, depthWrite: false }));
  snow.frustumCulled = false; root.add(snow);

  /* ===== высота пола, крыша, анимация ===== */
  const inHouse = (x, z) => (x > X(2110) && x < X(200) && z > Z(140) && z < Z(1300)) || (x > X(2370) && x <= X(2110) && z > Z(310) && z < Z(850));
  G.getGroundHeight = (x, z) => {
    if (G.climbing) return G.floorY || 0;
    if (x > hx1 && x < hx2 && z > hz1 && z < hz2) {
      const u = z / S + 720, v = 1200 - x / S;
      if (v > 1795 && v < 1925 && u > 277) return u > 307 ? -0.12 : -0.24;
      return -0.36;
    }
    return 0;
  };
  G.topView = G.topView || false;
  G.setTopView = v => { G.topView = !!v; roof.visible = yardRoof.visible = !v; };
  const dir = new T.Vector3();
  let last = performance.now();
  G.updateWorld = camera => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), t = now / 1000;
    if (dt < 0.004) return;
    last = now;
    const cam = camera && camera.isCamera ? camera : G.camera;
    const p = G.player || G.cat, pos = p && (p.position || (p.mesh && p.mesh.position));
    let top = G.topView || /top|сверху/i.test(String(G.cameraMode || ''));
    if (cam) { cam.getWorldDirection(dir); if (dir.y < -0.9) top = true; }
    roof.visible = !(top || (pos && inHouse(pos.x, pos.z)) || (cam && inHouse(cam.position.x, cam.position.z) && cam.position.y < 9));
    yardRoof.visible = !(top || (pos && sheds.some(b => pos.x > b.minX && pos.x < b.maxX && pos.z > b.minZ && pos.z < b.maxZ)));
    const m = G.garlandMode;
    for (let i = 0; i < bulbs.length; i++) {
      if (m === 0) color.set(PAL[i % 5]);
      else if (m === 1) color.setHSL((t * 0.12 + i * 0.013) % 1, 0.95, 0.6);
      else if (m === 2) color.set(PAL[i % 5]).multiplyScalar((Math.floor(t * 2.2) + i) % 2 ? 1 : 0.12);
      else if (m === 3) color.set(PAL[Math.floor(i / 12) % 5]).multiplyScalar(0.12 + 0.88 * Math.pow(0.5 + 0.5 * Math.sin(t * 5 - i * 0.3), 2));
      else color.setRGB(0.06, 0.07, 0.07);
      bulbMesh.setColorAt(i, color);
    }
    bulbMesh.instanceColor.needsUpdate = true;
    for (let i = 0; i < N; i++) {
      const k = i * 3;
      sp[k] += Math.sin(t + i) * 0.25 * dt; sp[k + 1] -= (0.7 + (i % 7) * 0.1) * dt; sp[k + 2] += Math.cos(t * 0.7 + i) * 0.2 * dt;
      if (sp[k + 1] < (inHouse(sp[k], sp[k + 2]) ? 7 : 0)) sp[k + 1] = 16;
    }
    sg.attributes.position.needsUpdate = true;
    if (G.boilerOn) G.heat = Math.min(100, G.heat + 4 * dt);
  };
  /* самозапуск анимации: не требует правок игрового цикла */
  const ticker = new T.Mesh(new T.BoxGeometry(0.01, 0.01, 0.01), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  ticker.frustumCulled = false; ticker.position.y = -5;
  ticker.onBeforeRender = (r, s, camera) => G.updateWorld(camera);
  root.add(ticker);

  G.spawnPoint = G.spawnPoint || V3(X(1850), 0, Z(590));
  return root;
};
