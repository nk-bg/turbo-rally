// The game engine. To change the game, edit settings.js — not this file.
(function () {
  'use strict';
  const THREE = window.THREE;
  const $ = (id) => document.getElementById(id);

  // ───────────────────────── Settings (with safe fallbacks) ─────────────────────────
  const DEFAULTS = {
    gameName: 'Turbo Rally',
    driverName: 'Player 1',
    car: { shape: 'racer', color: 'red', stripeColor: 'white', wheelColor: 'black', size: 1, topSpeed: 60,
      acceleration: 5, steering: 5, jumpPower: 5, brakes: 5, spoiler: true, horn: 'beep', health: 100 },
    track: { shape: 'wiggly', size: 5, width: 5, roadColor: '#444444', lineColor: 'white', laps: 3,
      boostPads: 4, coins: 20, curbs: false, points: [], barriers: true, boostPower: 5, surface: 'road', jumps: 0, bumps: 0, cars: 'supercars' },
    world: { time: 'day', skyColor: '', groundColor: '', scenery: 'trees', sceneryAmount: 80, crowds: 30, fog: true, gravity: 5 },
    rivals: { count: 7, skill: 5,
      colors: ['dodgerblue', 'gold', 'limegreen', 'purple', 'orange', 'hotpink', 'cyan'],
      names: ['Zoom', 'Blaze', 'Comet', 'Nitro', 'Dash', 'Sparky', 'Bolt'],
      shapes: ['wedge', 'speedster', 'hyper', 'gt', 'wedge', 'speedster', 'hyper'] },
    sound: { on: true, engine: 'normal' },
    garage: { winTokens: 20, upgradeCost: 5, expensiveCost: 10, expensiveFromSpeed: 80 },
    dealership: { electric: 100, buggy: 300, supercar: 300, rally: 500, hypercar: 600, formula: 800 },
  };
  const problems = [];
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

  function merge(def, user, path) {
    const out = {};
    for (const k in def) {
      const d = def[k];
      const u = user ? user[k] : undefined;
      if (isObj(d)) out[k] = merge(d, isObj(u) ? u : null, path + k + '.');
      else if (u === undefined) out[k] = d;
      else if (typeof u !== typeof d || Array.isArray(u) !== Array.isArray(d) ||
               (typeof u === 'number' && !isFinite(u))) { problems.push(path + k); out[k] = d; }
      else out[k] = u;
    }
    return out;
  }
  const S = merge(DEFAULTS, isObj(window.SETTINGS) ? window.SETTINGS : null, '');

  // The garage. The player wins race tokens and uses them to upgrade the car. The browser keeps the result.
  // FILE_CAR is the car from settings.js. The other racers use its speed, so each upgrade is a real advantage.
  const FILE_CAR = Object.assign({}, S.car);
  // THE DEALERSHIP: the cars that the player can buy with race tokens. The prices are in settings.js.
  //   shape = the body of the car. stats = the values of the car before garage upgrades.
  //   best = the type of course on which the car is best. On those courses, its top speed is 10% more.
  const DEALER = {
    starter:  { name: 'Starter Racer', shape: 'racer', paint: '#d9d9d9', stats: {}, best: '', text: 'Your first car. It is free.' },
    electric: { name: 'Volt Sedan', shape: 'esedan', paint: '#35c2ff', stats: { topSpeed: 62, acceleration: 7, brakes: 5, steering: 5 }, best: 'electric', text: 'Quiet and quick from the start line.' },
    buggy:    { name: 'Dune Buggy', shape: 'buggy', paint: '#ff9a2e', stats: { topSpeed: 60, acceleration: 6, brakes: 5, steering: 7, jumpPower: 8 }, best: 'buggies', text: 'Large tyres for sand and high jumps.' },
    supercar: { name: 'GT Supercar', shape: 'gt', paint: '#e02626', stats: { topSpeed: 75, acceleration: 6, brakes: 6, steering: 6 }, best: 'supercars', text: 'Fast and smooth on a normal road.' },
    rally:    { name: 'Rally Car', shape: 'stock', paint: '#2f6bff', stats: { topSpeed: 72, acceleration: 7, brakes: 6, steering: 8 }, best: 'stock', text: 'Strong grip for dirt and ramps.' },
    hypercar: { name: 'Hypercar', shape: 'hyper', paint: '#8a2be2', stats: { topSpeed: 90, acceleration: 8, brakes: 7, steering: 6 }, best: 'supercars', text: 'Very high top speed.' },
    formula:  { name: 'Formula Racer', shape: 'formula', paint: '#ffd21e', stats: { topSpeed: 100, acceleration: 9, brakes: 9, steering: 8 }, best: 'formula', text: 'The fastest car. Made for the race circuit.' },
  };
  // More cars, only for the TEST menu. The player cannot buy them.
  const TEST_ONLY = {
    wedge:     { name: 'Wedge Supercar', shape: 'wedge', stats: { topSpeed: 78, acceleration: 6, brakes: 6, steering: 6 }, best: 'supercars' },
    speedster: { name: 'Speedster', shape: 'speedster', stats: { topSpeed: 76, acceleration: 7, brakes: 6, steering: 7 }, best: 'supercars' },
    esuv:      { name: 'Volt SUV', shape: 'esuv', stats: { topSpeed: 60, acceleration: 7, brakes: 5, steering: 4 }, best: 'electric' },
    truck:     { name: 'Pickup Truck', shape: 'truck', stats: { topSpeed: 62, acceleration: 6, brakes: 5, steering: 5, jumpPower: 7 }, best: 'stock' },
    rocket:    { name: 'Rocket Car', shape: 'rocket', stats: { topSpeed: 110, acceleration: 9, brakes: 6, steering: 5 }, best: '' },
  };
  const carInfo = (id) => DEALER[id] || TEST_ONLY[id] || DEALER.starter;
  for (const id in DEALER) DEALER[id].price = id === 'starter' ? 0 : Math.max(0, Math.round(S.dealership[id]));
  let BASE_CAR = FILE_CAR;                   // the selected car before garage upgrades
  const UPGRADES = {                       // [points for each upgrade, maximum value]
    topSpeed: [5, 120], acceleration: [1, 10], brakes: [1, 10], steering: [1, 10], jumpPower: [1, 10],
  };
  const LOOK_KEYS = ['color', 'stripeColor', 'size', 'spoiler'];   // these changes are free
  const save = { tokens: 0, spent: 0, upgrades: {}, look: {}, owned: ['starter'], car: 'starter', stunts: 0, acc: [] };
  try {
    const raw = JSON.parse(localStorage.getItem('racing.save') || 'null');
    if (isObj(raw)) {
      const whole = (v) => Math.max(0, Math.floor(Number(v) || 0));
      save.tokens = whole(raw.tokens);
      save.spent = whole(raw.spent);
      if (Array.isArray(raw.acc)) save.acc = raw.acc.filter((a) => typeof a === 'string').slice(0, 20);   // the accessories from the parts shop
      save.stunts = Math.min(20, whole(raw.stunts));                          // the number of stunts that are complete
      if (isObj(raw.upgrades)) for (const k in UPGRADES) if (whole(raw.upgrades[k])) save.upgrades[k] = whole(raw.upgrades[k]);
      if (Array.isArray(raw.owned)) for (const id of raw.owned) if (DEALER[id] && !save.owned.includes(id)) save.owned.push(id);
      if (save.owned.includes(raw.car)) save.car = raw.car;
      if (isObj(raw.look)) for (const k of LOOK_KEYS) if (typeof raw.look[k] === typeof DEFAULTS.car[k]) save.look[k] = raw.look[k];
    }
  } catch (e) { /* no saved game */ }
  // TEST MODE: the player can test each car of the dealership, also a car that they do not own. A test gives no tokens.
  let TEST = '';
  try { const t = sessionStorage.getItem('racing.test'); if (t && (DEALER[t] || TEST_ONLY[t])) TEST = t; } catch (e) { /* no test */ }
  const driveCar = () => TEST || save.car;                                    // the car that the player drives now
  // The settings of the player (the SETTINGS button on the start screen). The browser keeps them.
  const prefs = { sens: 1, fov: 65, sound: true, weather: 'clear', view: 'chase' };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem('racing.prefs') || '{}')); } catch (e) {}
  prefs.sens = Math.max(0.5, Math.min(1.5, +prefs.sens || 1));
  prefs.fov = Math.max(50, Math.min(100, +prefs.fov || 65));
  prefs.sound = prefs.sound !== false;
  if (prefs.view !== 'cockpit') prefs.view = 'chase';
  if (['clear', 'rain', 'snow', 'fog'].indexOf(prefs.weather) < 0) prefs.weather = 'clear';
  const has = (id) => save.acc.indexOf(id) >= 0;                             // true if the player has this accessory
  function storePrefs() { try { localStorage.setItem('racing.prefs', JSON.stringify(prefs)); } catch (e) {} }
  function storeSave() {
    try { localStorage.setItem('racing.save', JSON.stringify(save)); } catch (e) { /* the result stays for this visit only */ }
  }
  function applySaveToCar() {
    BASE_CAR = Object.assign({}, FILE_CAR, carInfo(driveCar()).stats);
    Object.assign(S.car, BASE_CAR);
    for (const k of LOOK_KEYS) if (k in save.look) S.car[k] = save.look[k];
    for (const k in UPGRADES) {
      const top = Math.max(UPGRADES[k][1], BASE_CAR[k]);
      S.car[k] = Math.min(top, BASE_CAR[k] + (save.upgrades[k] || 0) * UPGRADES[k][0]);
    }
  }
  applySaveToCar();
  for (const k in S.garage) S.garage[k] = Math.max(0, Math.round(S.garage[k]));
  // The cost of the next upgrade. An upgrade costs more when the trait is already high.
  function upgradeCost(key) {
    const high = key === 'topSpeed' ? S.garage.expensiveFromSpeed : 7;
    return S.car[key] >= high ? S.garage.expensiveCost : S.garage.upgradeCost;
  }

  // Courses. Each course has its own track and world. The player selects one on the start screen.
  const COURSE_DEFAULT = Object.assign({ name: 'Course' }, DEFAULTS.track, DEFAULTS.world);
  const userCourses = isObj(window.SETTINGS) && Array.isArray(window.SETTINGS.courses)
    ? window.SETTINGS.courses.filter(isObj) : [];
  const courses = userCourses.length
    ? userCourses.map((c, i) => merge(COURSE_DEFAULT, c, 'course ' + (i + 1) + ' '))
    : [Object.assign({ name: S.gameName }, S.track, S.world)];
  let courseIndex = 0;
  try {
    const m = /course=(\d+)/.exec(location.hash);
    const saved = m ? m[1] : localStorage.getItem('racing.course');
    courseIndex = Math.max(0, Math.min(courses.length - 1, (parseInt(saved, 10) || 1) - 1));
  } catch (e) { /* no saved course */ }
  // STUNTS: the address "#stunt=7" starts stunt 7 in the stunt arena. A stunt opens when the stunt before it is complete.
  let STUNT = 0;
  try {
    const m = /stunt=(\d+)/.exec(location.hash);
    if (m) STUNT = Math.max(1, Math.min(20, save.stunts + 1, parseInt(m[1], 10) || 1));
  } catch (e) { /* no stunt */ }
  const COURSE = STUNT ? Object.assign({}, COURSE_DEFAULT, { name: 'Stunt ' + STUNT, shape: 'arena', size: 9, width: 9, roadColor: '#30323f',
    lineColor: '#ffd84a', laps: 1, boostPads: 0, coins: 0, time: 'sunset', scenery: 'none', sceneryAmount: 0, crowds: 50, fog: false, gravity: 5 })
    : courses[courseIndex];
  for (const k in DEFAULTS.track) S.track[k] = COURSE[k];
  for (const k in DEFAULTS.world) S.world[k] = COURSE[k];

  function num(path, min, max) {
    const [a, b] = path.split('.');
    const v = S[a][b];
    const c = Math.max(min, Math.min(max, v));
    S[a][b] = c;
    return c;
  }
  function pick(path, list) {
    const [a, b] = path.split('.');
    const v = String(S[a][b]).toLowerCase().trim();
    if (list.includes(v)) return v;
    problems.push(path);
    return DEFAULTS[a][b];
  }
  function validColor(v) { return typeof v === 'string' && v !== '' && CSS.supports('color', v); }
  function color(path, fallback) {
    const [a, b] = path.split('.');
    const v = S[a][b];
    if (validColor(v)) return new THREE.Color(v);
    if (v !== '') problems.push(path);
    return new THREE.Color(fallback !== undefined ? fallback : DEFAULTS[a][b]);
  }

  // ───────────────────────── World setup ─────────────────────────
  const TIMES = {
    day:    { sky: '#7ec8f2', ground: '#58b368', sun: '#ffffff', sunI: 2.2, amb: 1.6, stars: false },
    sunset: { sky: '#ff9a5c', ground: '#6f9a4c', sun: '#ffb070', sunI: 2.0, amb: 1.3, stars: false },
    night:  { sky: '#0a1030', ground: '#1f4a36', sun: '#8fa8ff', sunI: 1.2, amb: 1.1, stars: true },
    space:  { sky: '#02020c', ground: '#5b4a78', sun: '#ffffff', sunI: 1.8, amb: 1.2, stars: true },
  };
  const time = TIMES[pick('world.time', Object.keys(TIMES))];
  const skyColor = color('world.skyColor', time.sky);
  const groundColor = color('world.groundColor', time.ground);
  // WEATHER: the player selects it on the start screen. Rain makes the track slippery. Snow makes the cars slow.
  // Fog makes it hard to see. Rain tyres and snow tyres from the parts shop remove most of the effect.
  const WEATHER = STUNT ? 'clear' : prefs.weather;
  const WX = (function () {
    const w = { slip: 18, turn: 1, brk: 1, top: 1, acc: 1, rival: 1 };
    if (WEATHER === 'rain') Object.assign(w, has('rain') ? { slip: 14, brk: 0.95 } : { slip: 2.4, turn: 0.88, brk: 0.45, top: 0.93, acc: 0.8 }, { rival: 0.88 });
    if (WEATHER === 'snow') Object.assign(w, has('snow') ? { slip: 12, brk: 0.9, top: 0.95, acc: 0.95 } : { slip: 4.5, turn: 0.82, brk: 0.5, top: 0.7, acc: 0.45 }, { rival: 0.74 });
    return w;
  })();
  if (WEATHER !== 'clear') skyColor.lerp(new THREE.Color(WEATHER === 'snow' ? '#cfd6de' : WEATHER === 'fog' ? '#b9bec4' : '#5d6672'), 0.78);
  if (WEATHER === 'snow') groundColor.lerp(new THREE.Color('#f2f5f8'), 0.85);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = skyColor;
  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.5, 3000);
  scene.add(new THREE.HemisphereLight(0xffffff, groundColor, time.amb));
  const sun = new THREE.DirectionalLight(time.sun, time.sunI * (WEATHER === 'clear' ? 1 : 0.55));
  sun.position.set(80, 160, 60);
  scene.add(sun);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Repeatable random numbers, so the scenery is the same after each reload.
  let seed = 12345;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const mod = (a, n) => ((a % n) + n) % n;
  const mat = (c, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, flatShading: true, roughness: 0.8 }, extra));

  // ───────────────────────── Track ─────────────────────────
  const SHAPES = {
    circle: (t) => [Math.cos(t), Math.sin(t)],
    oval:   (t) => [1.35 * Math.cos(t), 0.8 * Math.sin(t)],
    wiggly: (t) => { const r = 1 + 0.16 * Math.sin(3 * t) + 0.08 * Math.sin(5 * t + 1); return [1.2 * r * Math.cos(t), r * Math.sin(t)]; },
    flower: (t) => { const r = 1 + 0.2 * Math.cos(5 * t); return [r * Math.cos(t), r * Math.sin(t)]; },
    peanut: (t) => { const r = 1 + 0.35 * Math.cos(2 * t); return [1.2 * r * Math.cos(t), 0.9 * r * Math.sin(t)]; },
    // The stunt arena: two long straight parts and two half circles.
    arena: (t) => {
      const L = 2.7, r = 0.5, P = 2 * L + 2 * Math.PI * r, u = (t / (2 * Math.PI)) * P;
      if (u < L) return [-L / 2 + u, -r];
      if (u < L + Math.PI * r) { const a = (u - L) / r; return [L / 2 + r * Math.sin(a), -r * Math.cos(a)]; }
      if (u < 2 * L + Math.PI * r) return [L / 2 - (u - L - Math.PI * r), r];
      const a = (u - 2 * L - Math.PI * r) / r; return [-L / 2 - r * Math.sin(a), r * Math.cos(a)];
    },
    square: (t) => { const c = Math.cos(t), s = Math.sin(t); const r = 1 / Math.pow(c * c * c * c + s * s * s * s, 0.25); return [r * c, r * s]; },
  };
  // A race circuit with a long straight, a chicane, and hairpin bends. Each pair is [x, z].
  const CIRCUIT = [[-0.2, -0.62], [0.5, -0.62], [1.2, -0.6], [1.5, -0.3], [1.45, 0.1], [1.1, 0.25], [0.7, 0.1],
    [0.4, 0.0], [0.2, 0.25], [0.4, 0.55], [0.9, 0.6], [1.2, 0.85], [0.9, 1.1], [0.2, 1.0], [-0.4, 0.75],
    [-0.6, 0.35], [-0.9, 0.2], [-1.2, 0.45], [-1.45, 0.25], [-1.5, -0.2], [-1.3, -0.55], [-0.8, -0.63]];
  const shapeName = pick('track.shape', Object.keys(SHAPES).concat('circuit'));
  const shapeFn = SHAPES[shapeName] || SHAPES.oval;
  const customPoints = S.track.points.filter((q) => Array.isArray(q) && q.length === 2 && isFinite(q[0]) && isFinite(q[1]));
  if (S.track.points.length && customPoints.length < 4) problems.push('track.points');
  const splinePoints = customPoints.length >= 4 ? customPoints : shapeName === 'circuit' ? CIRCUIT : null;
  const R = 60 + num('track.size', 1, 10) * 14;
  const HW = (6 + num('track.width', 1, 10) * 1.6) / 2; // half of the road width
  const LAPS = Math.round(num('track.laps', 1, 20));
  const BOOST_TOP = 1 + num('track.boostPower', 0, 10) * 0.05;   // 5 = 25% above the top speed
  const BOOST_PUSH = 1 + num('track.boostPower', 0, 10) * 0.16;  // how hard the boost accelerates
  const BARRIERS = S.track.barriers;
  const WALL = HW + 2.2;                                         // the centre line of the tyre walls
  const N = 600;
  const px = new Float32Array(N), pz = new Float32Array(N);
  const tx = new Float32Array(N), tz = new Float32Array(N);
  const nx = new Float32Array(N), nz = new Float32Array(N);
  let maxR = 0;
  if (splinePoints) {
    // A smooth closed curve through the points.
    const curve = new THREE.CatmullRomCurve3(splinePoints.map((q) => new THREE.Vector3(q[0] * R, 0, q[1] * R)), true, 'centripetal');
    const pts = curve.getSpacedPoints(N);
    for (let i = 0; i < N; i++) { px[i] = pts[i].x; pz[i] = pts[i].z; }
  } else {
    for (let i = 0; i < N; i++) {
      const p = shapeFn((i / N) * Math.PI * 2);
      px[i] = p[0] * R; pz[i] = p[1] * R;
    }
  }
  for (let i = 0; i < N; i++) maxR = Math.max(maxR, Math.hypot(px[i], pz[i]));
  for (let i = 0; i < N; i++) {
    const a = mod(i - 1, N), b = mod(i + 1, N);
    const dx = px[b] - px[a], dz = pz[b] - pz[a], l = Math.hypot(dx, dz) || 1;
    tx[i] = dx / l; tz[i] = dz / l;
    nx[i] = tz[i]; nz[i] = -tx[i];
  }
  const GROUND_R = maxR + 160;
  const headingAt = (i) => Math.atan2(tx[i], tz[i]);

  function ribbon(a, b, y, material, keep) {
    const pos = [], idx = [], uv = [];
    for (let i = 0; i <= N; i++) {
      const j = i % N;
      pos.push(px[j] + nx[j] * a, y, pz[j] + nz[j] * a, px[j] + nx[j] * b, y, pz[j] + nz[j] * b);
      uv.push(0, i / 12, Math.abs(b - a) / 12, i / 12);
      if (i < N && (!keep || keep(i))) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    scene.add(m);
    return m;
  }
  const flat = (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
  const roadColor = color('track.roadColor');
  if (WEATHER === 'snow') roadColor.lerp(new THREE.Color('#f4f7fa'), 0.85);     // snow covers the track
  if (WEATHER === 'rain') roadColor.multiplyScalar(0.62);                       // a wet track is darker
  const lineColor = color('track.lineColor');
  // A dirt track has no smooth road: it has a rough dirt surface with small stones and wheel marks.
  const SURFACE = pick('track.surface', ['road', 'dirt', 'sand']);
  const SAND = SURFACE === 'sand', DIRT = SURFACE !== 'road';   // DIRT = a loose surface (dirt or sand)
  if (DIRT) {
    const tex = canvasTexture(512, 512, (c) => {
      c.fillStyle = '#e9e9e9'; c.fillRect(0, 0, 512, 512);
      try { c.filter = 'blur(1.2px)'; } catch (e) { /* an old browser: no blur */ }
      for (let i = 0; i < 7000; i++) {                                           // small round stones, not squares
        const v = (SAND ? 205 : 150) + Math.floor(rand() * (SAND ? 50 : 105));
        c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
        c.beginPath(); c.arc(rand() * 512, rand() * 512, 0.8 + rand() * 2.6, 0, 6.3); c.fill();
      }
      c.globalAlpha = SAND ? 0.1 : 0.22; c.fillStyle = '#5a5a5a';
      for (let i = 0; i < 7; i++) c.fillRect(40 + rand() * 432, 0, 10 + rand() * 12, 512);   // wheel marks
      if (SAND) for (let y = 0; y < 512; y += 32) c.fillRect(0, y + rand() * 12, 512, 4);    // ripples from the wind
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    ribbon(-HW, HW, 0.03, new THREE.MeshBasicMaterial({ color: roadColor, map: tex, side: THREE.DoubleSide }));
    // Low dirt banks at the two edges.
    const bank = flat(new THREE.Color(roadColor).multiplyScalar(SAND ? 0.86 : 0.72));
    ribbon(HW - 0.8, HW + 0.6, 0.05, bank);
    ribbon(-HW - 0.6, -HW + 0.8, 0.05, bank);
  } else ribbon(-HW, HW, 0.03, flat(roadColor));
  if (DIRT) { /* no painted lines on dirt */ } else if (S.track.curbs) {
    // Red and white curbs, as on a real race circuit.
    const red = (i) => Math.floor(i / 3) % 2 === 0, white = (i) => !red(i);
    for (const side of [1, -1]) {
      ribbon(side * (HW - 1.2), side * HW, 0.05, flat('#d81e1e'), red);
      ribbon(side * (HW - 1.2), side * HW, 0.05, flat('#ffffff'), white);
    }
  } else {
    ribbon(HW - 0.7, HW, 0.05, flat(lineColor));
    ribbon(-HW, -HW + 0.7, 0.05, flat(lineColor));
  }

  const ground = new THREE.Mesh(new THREE.CircleGeometry(GROUND_R, 64), mat(groundColor));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  if (WEATHER === 'fog') scene.fog = new THREE.Fog(skyColor, 12, has('lights') ? 340 : 140);
  else if (WEATHER !== 'clear') scene.fog = new THREE.Fog(skyColor, 40, WEATHER === 'snow' ? 420 : 520);
  else if (S.world.fog) scene.fog = new THREE.Fog(skyColor, R * 1.2, R * 5 + 300);

  if (time.stars) {
    const sp = [];
    for (let i = 0; i < 900; i++) {
      const u = rand() * Math.PI * 2, v = Math.acos(rand());
      sp.push(1500 * Math.sin(v) * Math.cos(u), 1500 * Math.cos(v) + 20, 1500 * Math.sin(v) * Math.sin(u));
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 5, sizeAttenuation: false, fog: false })));
  }

  function canvasTexture(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const startLamps = [];
  function setStartLamps(count, color) {
    startLamps.forEach((m, k) => m.color.set(k < count ? color : '#2a0505'));
  }

  // Start line and banner
  (function () {
    const h = headingAt(0);
    const checker = canvasTexture(256, 64, (g, w, hh) => {
      for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) {
        g.fillStyle = (x + y) % 2 ? '#111' : '#fff';
        g.fillRect(x * w / 16, y * hh / 4, w / 16, hh / 4);
      }
    });
    const lineGeo = new THREE.PlaneGeometry(HW * 2, 3);
    lineGeo.rotateX(-Math.PI / 2);
    const line = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ map: checker }));
    line.position.set(px[0], 0.07, pz[0]);
    line.rotation.y = h;
    scene.add(line);

    const banner = canvasTexture(1024, 300, (g, w, hh) => {
      g.fillStyle = '#1b1b3a'; g.fillRect(0, 0, w, hh);
      g.fillStyle = '#ffd84a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let size = 124;
      do { g.font = '900 ' + size + 'px sans-serif'; size -= 6; } while (g.measureText(S.gameName).width > w - 60 && size > 20);
      g.fillText(S.gameName, w / 2, 100);
      for (let x = 0; x < 32; x++) for (let y = 0; y < 2; y++) {
        g.fillStyle = (x + y) % 2 ? '#111' : '#fff';
        g.fillRect(x * 32, 190 + y * 16, 32, 16);
      }
      g.fillStyle = '#ffffff'; g.font = '900 58px sans-serif';
      g.fillText('START  •  FINISH', w / 2, 262);
    });
    const arch = new THREE.Group();
    const bw = HW * 2 + 3;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(bw, bw * 300 / 1024),
      new THREE.MeshBasicMaterial({ map: banner, side: THREE.DoubleSide }));
    sign.position.y = 9.5;
    arch.add(sign);
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 12, 8), mat('#dddddd'));
      post.position.set(sx * bw / 2, 6, 0);
      arch.add(post);
    }
    // Five start lights under the banner. They come on during the countdown and go green at GO.
    const bar = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.3, 0.4), mat('#22252a'));
    bar.position.y = 6.3;
    arch.add(bar);
    for (let k = 0; k < 5; k++) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 0.5), mat('#15171a'));
      pod.position.set((k - 2) * 1.8, 5.6, 0);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshBasicMaterial({ color: '#2a0505' }));
      bulb.position.set((k - 2) * 1.8, 5.6, 0.2);
      arch.add(pod, bulb);
      startLamps.push(bulb.material);
    }
    arch.position.set(px[0], 0, pz[0]);
    arch.rotation.y = h + Math.PI;
    scene.add(arch);
  })();

  // Tyre walls along the two edges of the track, as on a real race circuit.
  if (BARRIERS) {
    const spots = [];
    for (const side of [1, -1]) {
      let carry = 0;
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        const ax = px[i] + nx[i] * side * WALL, az = pz[i] + nz[i] * side * WALL;
        const bx = px[j] + nx[j] * side * WALL, bz = pz[j] + nz[j] * side * WALL;
        const len = Math.hypot(bx - ax, bz - az);
        let d = carry;
        for (; d < len; d += 1.45) spots.push([ax + (bx - ax) * d / len, az + (bz - az) * d / len]);
        carry = d - len;
      }
    }
    const tyreGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.55, 10);
    const walls = new THREE.InstancedMesh(tyreGeo, mat('#ffffff', { roughness: 0.95 }), spots.length * 2);
    const m4 = new THREE.Matrix4(), tint = [new THREE.Color('#1c1c1f'), new THREE.Color('#c81e1e'), new THREE.Color('#e8e8e8')];
    spots.forEach((q, k) => {
      const band = Math.floor(k / 6) % 4;                 // groups of black tyres, then red, black, white
      const c = band === 1 ? tint[1] : band === 3 ? tint[2] : tint[0];
      for (let level = 0; level < 2; level++) {
        m4.makeTranslation(q[0], 0.28 + level * 0.56, q[1]);
        walls.setMatrixAt(k * 2 + level, m4);
        walls.setColorAt(k * 2 + level, c);
      }
    });
    walls.instanceMatrix.needsUpdate = true;
    scene.add(walls);
  }

  // Boost pads
  const pads = [];
  (function () {
    const n = Math.round(num('track.boostPads', 0, 12));
    const tex = canvasTexture(128, 128, (g) => {
      g.fillStyle = '#00d5ff'; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = '#ffffff'; g.lineWidth = 14; g.lineJoin = 'round';
      for (const y of [100, 60]) { g.beginPath(); g.moveTo(24, y); g.lineTo(64, y - 36); g.lineTo(104, y); g.stroke(); }
    });
    for (let k = 0; k < n; k++) {
      const i = Math.floor(((k + 0.5) / n) * N);
      const geo = new THREE.PlaneGeometry(HW * 1.2, 6);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex }));
      m.position.set(px[i], 0.08, pz[i]);
      m.rotation.y = headingAt(i) + Math.PI;
      scene.add(m);
      pads.push(i);
    }
  })();

  // Jumps: dirt ramps across the track. A car that goes up a ramp flies through the air.
  const ramps = [];
  const STEP_LEN = Math.hypot(px[1] - px[0], pz[1] - pz[0]) || 1;
  const RAMP_LEN = 8, RAMP_H = 1.7;
  // The plan for each stunt. Each of the 20 stunts is a different task.
  const STUNT_NAMES = ['Ring of Fire', 'Cone Slalom', 'Speed Trap', 'Stop Box', 'Long Jump', 'Bunny Hop', 'Car Jump', 'Drift Zone', 'Coin Arc',
    'Double Ring', 'Wall Smash', 'Reverse Run', 'Donut', 'Moving Ring', 'Narrow Lane', 'Triple Rings', 'Fast Bend', 'Speed and Stop', 'Coin Rush', 'Grand Finale'];
  function stuntSpec(n) {
    const G = 10 + S.world.gravity * 4;
    const sp = { n, name: STUNT_NAMES[n - 1], reward: 5 * n, startI: 3, jumps: [], parts: [], time: 20, finishD: 300, text: '' };
    // A position on a jump. f = the part of the jump (0 = the start, 1 = the end). v = the speed on the ramp.
    const arc = (v, f) => { const vy = 3 + v * 0.24, t = f * 2 * vy / G; return { D: v * t, y: RAMP_H + vy * t - (G / 2) * t * t }; };
    // ramp() puts a ramp at the distance d and gives back the distance of the top of the ramp.
    const ramp = (d, v) => { const i = sp.startI + Math.round(d / STEP_LEN); sp.jumps.push({ i, v }); return (i - sp.startI) * STEP_LEN + RAMP_LEN; };
    const ring = (e, v, f, lat, r, move) => { const q = arc(v, f); sp.parts.push({ t: 'ring', d: e + q.D, y: q.y + 0.7, lat, r, v, move: move || 0 }); };
    const add = (q) => sp.parts.push(q);
    const mph = (v) => Math.round(v * 2);
    if (n === 1) { ring(ramp(80, 26), 26, 0.5, 0, 3.3); sp.finishD = 190; sp.time = 16;
      sp.text = 'Drive up the ramp at ' + mph(26) + ' mph and fly through the ring of fire.'; }
    if (n === 2) { for (let k = 0; k < 5; k++) add({ t: 'gate', d: 60 + k * 38, lat: k % 2 ? 4 : -4, w: 6 }); sp.finishD = 270; sp.time = 22;
      sp.text = 'Steer left and right through the 5 cone gates.'; }
    if (n === 3) { add({ t: 'trap', d: 170, mph: 56 }); sp.finishD = 230; sp.time = 14;
      sp.text = 'Go through the speed trap at 56 mph or more.'; }
    if (n === 4) { add({ t: 'box', d0: 180, d1: 190 }); sp.finishD = 0; sp.time = 14;
      sp.text = 'Drive fast, then brake and stop the car fully in the green box.'; }
    if (n === 5) { const e = ramp(100, 28); add({ t: 'long', e, d: e + 21 }); sp.finishD = 210; sp.time = 15;
      sp.text = 'Go up the ramp as fast as you can. Land after the white line.'; }
    if (n === 6) { for (let k = 0; k < 3; k++) add({ t: 'barrier', d: 80 + k * 55, h: 1 }); sp.finishD = 250; sp.time = 18;
      sp.text = 'There is no ramp. Push SPACE to hop over the 3 barriers.'; }
    if (n === 7) { const e = ramp(100, 27); add({ t: 'cars', d0: e + 3, d1: e + 16 }); sp.finishD = 210; sp.time = 15;
      sp.text = 'Jump over the row of parked cars. Go up the ramp at 52 mph or more.'; }
    if (n === 8) { sp.startI = 150; add({ t: 'drift', secs: 2.5 }); sp.time = 28;
      sp.text = 'In the bend, hold X and steer. Drift for 2.5 seconds in total.'; }
    if (n === 9) { const e = ramp(90, 27); for (const f of [0.15, 0.32, 0.5, 0.68, 0.85]) { const q = arc(27, f); add({ t: 'coin', d: e + q.D, lat: 0, y: q.y + 0.7 }); }
      sp.finishD = 200; sp.time = 15; sp.text = 'Go up the ramp at ' + mph(27) + ' mph and collect all 5 coins in the air.'; }
    if (n === 10) { const e = ramp(90, 25); ring(e, 25, 0.3, 2, 2.7); ring(e, 25, 0.72, 2, 2.7); sp.finishD = 200; sp.time = 15;
      sp.text = 'One jump, two rings of fire. The rings are on the left side. Ramp speed: ' + mph(25) + ' mph.'; }
    if (n === 11) { for (let k = 0; k < 3; k++) add({ t: 'wall', d: 90 + k * 55, mph: 50 }); sp.finishD = 260; sp.time = 17;
      sp.text = 'Smash through the 3 walls of boxes. You must hit each wall at 50 mph or more.'; }
    if (n === 12) { add({ t: 'reverse' }); sp.finishD = 80; sp.time = 16;
      sp.text = 'The finish gate is behind you. Hold the brake key and drive backwards through it. Do not drive forwards.'; }
    if (n === 13) { add({ t: 'donut', d: 110, R: HW - 0.6, turns: 2 }); sp.finishD = 200; sp.time = 26;
      sp.text = 'Drive into the circle and spin the car around 2 full turns. Then go to the finish gate.'; }
    if (n === 14) { ring(ramp(100, 26), 26, 0.5, 0, 2.9, 3.2); sp.finishD = 210; sp.time = 15;
      sp.text = 'The ring of fire moves from side to side. Fly through it. Ramp speed: ' + mph(26) + ' mph.'; }
    if (n === 15) { add({ t: 'lane', d0: 110, d1: 330, lat: 4, w: 4.2, mph: 40 }); sp.finishD = 380; sp.time = 22;
      sp.text = 'Stay between the cones of the narrow lane. Do not go slower than 40 mph.'; }
    if (n === 16) { const v = [24, 28, 22], l = [-3, 3, -3]; for (let k = 0; k < 3; k++) ring(ramp(80 + k * 150, v[k]), v[k], 0.5, l[k], 2.4);
      sp.finishD = 450; sp.time = 30; sp.text = 'Three ramps and three small rings of fire. Each ramp has a different best speed: 48, 56 and 44 mph.'; }
    if (n === 17) { sp.startI = 150; add({ t: 'bend', mph: 54, i0: 192, i1: 298 }); sp.time = 22;
      sp.text = 'Go around the full bend at 54 mph or more. Do not touch the tyre wall.'; }
    if (n === 18) { add({ t: 'trap', d: 150, mph: 56 }); add({ t: 'box', d0: 172, d1: 179 }); sp.finishD = 0; sp.time = 13;
      sp.text = 'Go through the speed trap at 56 mph or more. Then brake hard and stop in the small green box.'; }
    if (n === 19) { for (let k = 0; k < 10; k++) add({ t: 'coin', d: 50 + k * 36, lat: k % 2 ? 4 : -4, y: 1.2 }); sp.finishD = 420; sp.time = 26;
      sp.text = 'Collect all 10 coins on the ground. They are on the left and on the right.'; }
    if (n === 20) { add({ t: 'gate', d: 50, lat: -4, w: 6 }); add({ t: 'gate', d: 88, lat: 4, w: 6 });
      const e = ramp(150, 27); add({ t: 'cars', d0: e + 3, d1: e + 16 }); ring(e, 27, 0.5, 0, 2.4);
      add({ t: 'wall', d: 250, mph: 46 }); add({ t: 'box', d0: 300, d1: 308 }); sp.finishD = 0; sp.time = 26;
      sp.text = 'All together: 2 cone gates, a jump over cars through a ring of fire, a wall of boxes, and a stop in the green box.'; }
    sp.finishI = sp.startI === 150 ? 315 : sp.startI + Math.round(sp.finishD / STEP_LEN);
    return sp;
  }
  const STUNT_SPEC = STUNT ? stuntSpec(STUNT) : null;
  (function () {
    const n = Math.round(num('track.jumps', 0, 8));
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(RAMP_LEN, 0); sh.lineTo(RAMP_LEN, RAMP_H); sh.closePath();
    const w = (HW + 1.3) * 2;
    const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
    geo.rotateY(-Math.PI / 2);
    geo.translate(w / 2, 0, 0);
    const m = mat(new THREE.Color(color('track.roadColor')).multiplyScalar(0.8), { roughness: 1 });
    const far = (i, j) => { const d = Math.abs(i - j); return Math.min(d, N - d); };
    for (let k = 0; k < n; k++) {
      let i = Math.floor(((k + 0.2) / n) * N), tries = 0;
      // Not on a boost pad and not on the start line.
      while (tries++ < 20 && (pads.some((p) => far(p, i) < 25) || far(0, i) < 40)) i = mod(i + 12, N);
      const r = new THREE.Mesh(geo, m);
      r.position.set(px[i], 0.02, pz[i]);
      r.rotation.y = headingAt(i);
      scene.add(r);
      ramps.push({ i, len: RAMP_LEN, h: RAMP_H });
    }
    if (STUNT_SPEC) for (const j of STUNT_SPEC.jumps) {
      const r = new THREE.Mesh(geo, mat('#c9a13a', { roughness: 0.8 }));
      r.position.set(px[j.i], 0.02, pz[j.i]);
      r.rotation.y = headingAt(j.i);
      scene.add(r);
      ramps.push({ i: j.i, len: RAMP_LEN, h: RAMP_H });
    }
    // Bumps: small round dunes across the track. A car goes over them and comes off the ground a little.
    const nb = Math.round(num('track.bumps', 0, 30));
    const BL = 7, BH = 0.75, hump = new THREE.Shape();
    hump.moveTo(0, 0);
    for (let k = 1; k <= 16; k++) hump.lineTo((k / 16) * BL, BH * Math.sin((k / 16) * Math.PI));
    hump.closePath();
    const hgeo = new THREE.ExtrudeGeometry(hump, { depth: w, bevelEnabled: false, curveSegments: 1 });
    hgeo.rotateY(-Math.PI / 2);
    hgeo.translate(w / 2, 0, 0);
    hgeo.computeVertexNormals();
    const hm = mat(new THREE.Color(color('track.roadColor')).multiplyScalar(1.06), { roughness: 1, flatShading: false });
    for (let k = 0; k < nb; k++) {
      let i = Math.floor(((k + 0.6) / nb) * N), tries = 0;
      while (tries++ < 20 && (pads.some((p) => far(p, i) < 14) || ramps.some((r) => far(r.i, i) < 30) || far(0, i) < 30)) i = mod(i + 9, N);
      const r = new THREE.Mesh(hgeo, hm);
      r.position.set(px[i], 0.02, pz[i]);
      r.rotation.y = headingAt(i);
      scene.add(r);
      ramps.push({ i, len: BL, h: BH, bump: true });
    }
  })();

  // Coins
  const coins = [];
  (function () {
    const n = Math.round(num('track.coins', 0, 100));
    const geo = new THREE.CylinderGeometry(0.9, 0.9, 0.2, 16);
    geo.rotateX(Math.PI / 2);
    const m = mat('#ffd21e', { emissive: '#8a6a00', flatShading: false, roughness: 0.3 });
    for (let k = 0; k < n; k++) {
      const i = mod(Math.floor(((k + 0.5) / n) * N) + 15, N);
      const off = Math.sin(k * 1.7) * HW * 0.6;
      const c = new THREE.Mesh(geo, m);
      c.position.set(px[i] + nx[i] * off, 1.5, pz[i] + nz[i] * off);
      scene.add(c);
      coins.push(c);
    }
  })();

  // A full race circuit: grandstands with crowds, a pit building, run-off areas, sign boards, light poles, and grid marks.
  function buildRaceway(makeStand, amount) {
    const face = (i, side) => Math.atan2(-nx[i] * side, -nz[i] * side);     // turn an object to look at the road
    const at = (i, side, dist) => [px[i] + nx[i] * side * dist, pz[i] + nz[i] * side * dist];
    const clearOfRoad = (x, z, dist) => {
      for (let j = 0; j < N; j += 2) {
        const dx = x - px[j], dz = z - pz[j];
        if (dx * dx + dz * dz < dist * dist) return false;
      }
      return true;
    };
    const used = [];                                                         // where large objects are, so they do not overlap
    const free = (x, z, r) => used.every((u) => Math.hypot(u[0] - x, u[1] - z) > u[2] + r);

    // Grey run-off areas between the road and the tyre walls.
    const runoff = new THREE.MeshBasicMaterial({ color: '#5d6168', side: THREE.DoubleSide });
    ribbon(HW, WALL - 0.8, 0.02, runoff);
    ribbon(-HW, -(WALL - 0.8), 0.02, runoff);

    // The main straight: the part of the track around the start line that points in the same direction.
    const h0 = headingAt(0);
    let back = 0, ahead = 0;
    while (back < N / 3 && Math.abs(angleDiff(headingAt(mod(-back - 1, N)), h0)) < 0.12) back++;
    while (ahead < N / 3 && Math.abs(angleDiff(headingAt(ahead + 1), h0)) < 0.12) ahead++;
    const step = Math.hypot(px[1] - px[0], pz[1] - pz[0]) || 1;

    // The pit building, on one side of the main straight.
    const pitLen = Math.max(30, Math.min(110, (back + ahead) * step * 0.7));
    const pitI = mod(Math.round((ahead - back) / 2), N);
    const pit = new THREE.Group();
    const white = mat('#eef0f3'), darkM = mat('#22252a'), redM = mat('#d81e1e');
    const add = (w, hh, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); b.position.set(x, y, z); pit.add(b); };
    add(pitLen, 4.5, 9, white, 0, 2.25, 0);                                  // garages
    add(pitLen, 3, 7, white, 0, 6, -1);                                      // upper floor
    add(pitLen - 1, 1.6, 0.2, mat('#16222e', { roughness: 0.1, metalness: 0.4 }), 0, 6.1, 2.55);   // windows
    add(pitLen + 2, 0.4, 11, redM, 0, 7.7, 0);                               // roof
    for (let x = -pitLen / 2 + 4; x < pitLen / 2 - 2; x += 7) add(5, 3.4, 0.3, darkM, x, 1.7, 4.45);   // garage doors
    add(pitLen, 1.1, 0.5, white, 0, 0.55, 8.5);                              // pit wall
    const pitPos = at(pitI, -1, HW + 17);
    pit.position.set(pitPos[0], 0, pitPos[1]);
    pit.rotation.y = face(pitI, -1);
    scene.add(pit);
    used.push([pitPos[0], pitPos[1], pitLen / 2 + 6]);

    // Grandstands: a full row on the main straight opposite the pits, then more around the circuit.
    const stand = (i, side) => {
      const q = at(i, side, HW + 14);
      const qb = at(i, side, HW + 21);                                       // the back of the stand
      if (!clearOfRoad(q[0], q[1], HW + 9) || !clearOfRoad(qb[0], qb[1], HW + 8) || !free(q[0], q[1], 10)) return false;
      const o = makeStand();
      const top = o.userData.roofY;
      o.position.set(q[0], 0, q[1]);
      o.rotation.y = face(i, side);
      // Flags on the roof.
      for (const sx of [-9, 9]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3, 5), darkM);
        pole.position.set(sx, top + 1.6, -2.6);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.05), mat(['#ffd84a', '#4fa3ff', '#7be07b', '#ffffff'][Math.floor(rand() * 4)]));
        flag.position.set(sx + 0.85, top + 2.6, -2.6);
        o.add(pole, flag);
      }
      scene.add(o);
      used.push([q[0], q[1], 10]);
      return true;
    };
    const gap = Math.max(2, Math.round(19.5 / step));
    for (let k = -back; k <= ahead; k += gap) stand(mod(k, N), 1);
    const more = Math.min(amount, 40);
    for (let k = 0; k < more; k++) stand(Math.floor(((k + 0.5) / more) * N), k % 2 ? 1 : -1);

    // Sign boards behind the tyre walls. The words are from the game, not from real companies.
    const words = [String(S.gameName).toUpperCase(), 'TURBO', 'ZOOM', 'GO! GO! GO!', 'FAST LAP', 'NITRO', 'RACE DAY', 'PIT STOP'];
    const colours = [['#d81e1e', '#ffffff'], ['#ffd84a', '#1b1b3a'], ['#1b1b3a', '#ffd84a'], ['#ffffff', '#d81e1e'], ['#1e7bd8', '#ffffff']];
    const boardMats = words.map((w, k) => new THREE.MeshBasicMaterial({ map: canvasTexture(512, 128, (g, cw, ch) => {
      const c = colours[k % colours.length];
      g.fillStyle = c[0]; g.fillRect(0, 0, cw, ch);
      g.fillStyle = c[1]; g.textAlign = 'center'; g.textBaseline = 'middle';
      let size = 84;
      do { g.font = '900 ' + size + 'px sans-serif'; size -= 4; } while (g.measureText(w).width > cw - 40 && size > 16);
      g.fillText(w, cw / 2, ch / 2 + 3);
    }) }));
    const boardGeo = new THREE.PlaneGeometry(8, 2);
    const boardGap = Math.max(3, Math.round(8.4 / step));
    let b = 0;
    for (let i = 0; i < N; i += boardGap) {
      for (const side of [1, -1]) {
        // Boards only where the track is almost straight, so that they stay in a clean line.
        if (Math.abs(angleDiff(headingAt(mod(i + boardGap, N)), headingAt(i))) > 0.06) continue;
        const q = at(i, side, WALL + 1.3);
        if (!clearOfRoad(q[0], q[1], WALL + 0.9)) continue;
        const m = new THREE.Mesh(boardGeo, boardMats[b++ % boardMats.length]);
        m.position.set(q[0], 1.9, q[1]);
        m.rotation.y = face(i, side);
        scene.add(m);
      }
    }

    // Tall light poles.
    const poleGeo = new THREE.CylinderGeometry(0.2, 0.3, 18, 6), lampGeo = new THREE.BoxGeometry(3, 0.5, 1.2);
    const lampMat = new THREE.MeshBasicMaterial({ color: '#fffbe0' });
    for (let k = 0; k < 16; k++) {
      const i = Math.floor(((k + 0.25) / 16) * N), side = k % 2 ? -1 : 1;
      const q = at(i, side, HW + 7);
      if (!clearOfRoad(q[0], q[1], HW + 5) || !free(q[0], q[1], 2)) continue;
      const pole = new THREE.Mesh(poleGeo, darkM);
      pole.position.set(q[0], 9, q[1]);
      const lampHead = new THREE.Mesh(lampGeo, lampMat);
      lampHead.position.set(q[0], 18, q[1]);
      lampHead.rotation.y = face(i, side);
      scene.add(pole, lampHead);
    }

    // White marks on the road for each position on the start grid.
    const markMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (let slot = 0; slot < 8; slot++) {
      const row = Math.floor(slot / 2), side = slot % 2 ? -1 : 1;
      const i = mod(-8 - row * 8, N), off = side * HW * 0.45, hh = headingAt(i);
      const cx = px[i] + nx[i] * off + tx[i] * 3.2, cz = pz[i] + nz[i] * off + tz[i] * 3.2;
      const parts = [[3.2, 0.3, 0, 0], [0.3, 1.6, -1.45, -0.8], [0.3, 1.6, 1.45, -0.8]];   // [width, length, across, along]
      for (const part of parts) {
        const geo = new THREE.PlaneGeometry(part[0], part[1]);
        geo.rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(geo, markMat);
        m.position.set(cx + nx[i] * part[2] + tx[i] * part[3], 0.06, cz + nz[i] * part[2] + tz[i] * part[3]);
        m.rotation.y = hh;
        scene.add(m);
      }
    }
  }

  // Scenery
  let crowdSize = 0;   // the number of people in the grandstands
  (function () {
    const kind = pick('world.scenery', ['trees', 'cactus', 'candy', 'crystals', 'rocks', 'dunes', 'grandstands', 'raceway', 'none']);
    const amount = Math.round(num('world.sceneryAmount', 0, 300));
    const stands = [];                                                      // all the grandstands, to put the crowd in them
    const hue = () => new THREE.Color().setHSL(rand(), 0.85, 0.6);
    const makers = {
      trees: () => {
        const g = new THREE.Group();
        const bark = mat(new THREE.Color().setHSL(0.07, 0.4, 0.2 + rand() * 0.08), { roughness: 1 });
        const green = () => mat(new THREE.Color().setHSL(0.27 + rand() * 0.1, 0.5 + rand() * 0.2, 0.22 + rand() * 0.12), { roughness: 1 });
        if (rand() < 0.5) {
          // Pine tree: a tall trunk and layers of branches that get smaller to the top.
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, 4, 7), bark);
          trunk.position.y = 2;
          g.add(trunk);
          const leaf = green();
          const layers = 4;
          for (let i = 0; i < layers; i++) {
            const r = 3.2 - i * 0.65;
            const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 3.2, 9), leaf);
            cone.position.y = 3.6 + i * 1.9;
            cone.rotation.y = rand() * 6.28;
            g.add(cone);
          }
        } else {
          // Leafy tree: a trunk, two branches, and a crown made of many round leaf groups.
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.75, 5, 7), bark);
          trunk.position.y = 2.5;
          g.add(trunk);
          for (const s of [-1, 1]) {
            const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.28, 2.6, 5), bark);
            branch.position.set(s * 0.8, 4.6, 0);
            branch.rotation.z = -s * 0.75;
            g.add(branch);
          }
          const blobs = 6 + Math.floor(rand() * 3);
          for (let i = 0; i < blobs; i++) {
            const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + rand() * 1.1, 1), green());
            const a = rand() * 6.28, d = i === 0 ? 0 : 0.8 + rand() * 1.5;
            blob.position.set(Math.cos(a) * d, 6 + rand() * 2.6, Math.sin(a) * d);
            blob.scale.y = 0.8 + rand() * 0.25;
            g.add(blob);
          }
        }
        return g;
      },
      cactus: () => {
        const g = new THREE.Group(), m = mat('#3f9b4b');
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 6, 8), m);
        body.position.y = 3;
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.6, 8), m);
        arm.position.set(1.5, 3.8, 0);
        const joint = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.8), m);
        joint.position.set(0.9, 2.8, 0);
        g.add(body, arm, joint);
        return g;
      },
      candy: () => {
        const g = new THREE.Group();
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 5, 6), mat('#ffffff'));
        stick.position.y = 2.5;
        const ball = new THREE.Mesh(new THREE.SphereGeometry(1.8, 12, 10), mat(hue(), { flatShading: false, roughness: 0.3 }));
        ball.position.y = 6;
        g.add(stick, ball);
        return g;
      },
      crystals: () => {
        const c = hue();
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.6), mat(c, { emissive: c, emissiveIntensity: 0.5 }));
        m.scale.y = 2.4; m.position.y = 3;
        const g = new THREE.Group();
        g.add(m);
        return g;
      },
      rocks: () => {
        const g = new THREE.Group();
        const n = 1 + Math.floor(rand() * 3);
        for (let i = 0; i < n; i++) {
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1 + rand() * 1.6, 0),
            mat(new THREE.Color().setHSL(0.07 + rand() * 0.04, 0.25, 0.3 + rand() * 0.2), { roughness: 1 }));
          rock.position.set((rand() - 0.5) * 4, 0.6, (rand() - 0.5) * 4);
          rock.scale.y = 0.6 + rand() * 0.5;
          rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
          g.add(rock);
        }
        return g;
      },
      // A sand dune: a large, low, smooth hill. Some dunes have a cactus.
      dunes: () => {
        const g = new THREE.Group();
        const sand = mat(new THREE.Color(groundColor).offsetHSL(0, 0, (rand() - 0.3) * 0.08), { roughness: 1, flatShading: false });
        const n = 1 + Math.floor(rand() * 2);
        for (let i = 0; i < n; i++) {
          const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), sand);
          hill.scale.set(7 + rand() * 4, 1.8 + rand() * 1.6, 4.5 + rand() * 3);
          hill.position.set(i * 5, -0.2, i * 3);
          g.add(hill);
        }
        if (rand() < 0.35) { const c = makers.cactus(); c.position.set(-6, 0, 4); c.scale.setScalar(0.8); g.add(c); }
        return g;
      },
      // A large grandstand. The people are added later, all together (this is faster for the computer).
      grandstands: () => {
        const g = new THREE.Group(), rows = 7, fans = [];
        const concrete = mat('#b9bec6');
        for (let i = 0; i < rows; i++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(18, (i + 1) * 1.2, 1.6), concrete);
          step.position.set(0, (i + 1) * 0.6, -i * 1.6);
          g.add(step);
          for (let x = -8.2; x <= 8.2; x += 1.3) {           // the crowd
            if (rand() < 0.06) continue;
            fans.push([x, 1.65 + i * 1.2, -i * 1.6]);
          }
        }
        const roofY = rows * 1.2 + 3.2;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(19, 0.3, rows * 1.6 + 1.6), mat('#d81e1e'));
        roof.position.set(0, roofY, -(rows - 1) * 0.8);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(18, roofY, 0.3), concrete);
        wall.position.set(0, roofY / 2, -(rows * 1.6 - 0.65));
        g.add(roof, wall);
        g.userData = { fans, roofY };
        stands.push(g);
        return g;
      },
    };
    // Put a person (a body and a head) on each seat. Each person looks at the road.
    function seatCrowd() {
      let n = 0;
      for (const st of stands) n += st.userData.fans.length;
      if (!n) return;
      const shirts = ['#ff5a4f', '#ffd84a', '#4fa3ff', '#ffffff', '#7be07b', '#ff8be0'].map((c) => new THREE.Color(c));
      const skins = ['#f3c9a5', '#d9a273', '#a56b43', '#6b4226'].map((c) => new THREE.Color(c));
      const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.9, 0.6), mat('#ffffff'), n);
      const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), mat('#ffffff'), n);
      const m = new THREE.Matrix4(), v = new THREE.Vector3();
      let k = 0;
      for (const st of stands) {
        st.updateMatrixWorld(true);
        for (const f of st.userData.fans) {
          m.copy(st.matrixWorld).setPosition(v.set(f[0], f[1], f[2]).applyMatrix4(st.matrixWorld));
          bodies.setMatrixAt(k, m);
          bodies.setColorAt(k, shirts[Math.floor(rand() * shirts.length)]);
          m.setPosition(v.set(f[0], f[1] + 0.66, f[2]).applyMatrix4(st.matrixWorld));
          heads.setMatrixAt(k, m);
          heads.setColorAt(k, skins[Math.floor(rand() * skins.length)]);
          k++;
        }
      }
      bodies.frustumCulled = heads.frustumCulled = false;
      scene.add(bodies, heads);
      crowdSize = n;
    }
    // Grandstands along the two sides of the track. They face the road.
    const spots = [];
    function ringOfStands(count) {
      const clearOfRoad = (x, z, dist) => {
        for (let j = 0; j < N; j += 2) {
          const dx = x - px[j], dz = z - pz[j];
          if (dx * dx + dz * dz < dist * dist) return false;
        }
        return true;
      };
      const tryStand = (i, side) => {
        const x = px[i] + nx[i] * side * (HW + 14), z = pz[i] + nz[i] * side * (HW + 14);
        const bx = px[i] + nx[i] * side * (HW + 21), bz = pz[i] + nz[i] * side * (HW + 21);
        if (Math.hypot(bx, bz) > GROUND_R - 12) return false;
        if (!clearOfRoad(x, z, HW + 9) || !clearOfRoad(bx, bz, HW + 8)) return false;
        if (spots.some((p) => Math.hypot(p[0] - x, p[1] - z) < 20)) return false;
        const o = makers.grandstands();
        o.position.set(x, 0, z);
        o.rotation.y = Math.atan2(-nx[i] * side, -nz[i] * side);
        scene.add(o);
        spots.push([x, z]);
        return true;
      };
      for (let k = 0; k < count; k++) {
        const i = Math.floor(((k + 0.3) / count) * N), side = k % 2 ? 1 : -1;
        if (!tryStand(i, side)) tryStand(i, -side);
      }
    }

    if (kind === 'raceway') buildRaceway(makers.grandstands, amount);
    else ringOfStands(Math.round(num('world.crowds', 0, 60)) + (kind === 'grandstands' ? Math.min(amount, 14) : 0));
    seatCrowd();
    if (kind === 'none' || kind === 'raceway' || kind === 'grandstands') return;

    let placed = 0, tries = 0;
    const clear = Math.pow(HW + (kind === 'dunes' ? 24 : 6), 2);          // dunes are wide, so they must be farther from the road
    while (placed < amount && tries < amount * 30) {
      tries++;
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * (GROUND_R - 15);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      let ok = true;
      for (let i = 0; i < N; i += 3) {
        const dx = x - px[i], dz = z - pz[i];
        if (dx * dx + dz * dz < clear) { ok = false; break; }
      }
      if (!ok || spots.some((p) => Math.hypot(p[0] - x, p[1] - z) < (kind === 'dunes' ? 30 : 15))) continue;
      const o = makers[kind]();
      o.position.set(x, 0, z);
      o.rotation.y = rand() * 6.28;
      o.scale.setScalar(0.7 + rand() * 0.9);
      scene.add(o);
      placed++;
    }
  })();

  // ───────────────────────── Cars ─────────────────────────
  // Car shapes. Each body is smooth: the game makes it from many round slices, from the tail to the nose.
  //   top   = the top line of the body, as pairs of [length, height], from the tail to the nose.
  //   cabin = the top line of the cabin (the windows and the roof).
  const CAR_SPECS = {
    // A rear-engine GT sports car: a low nose, a roof that slopes down to the tail, and a large rear wing.
    gt: { w: 1.9, tw: 1.5, wheelR: 0.43, wheelZ: 1.4, wing: 0.72,
      top: [[-2.25, 0.8], [-1.9, 0.96], [-1.0, 0.98], [0.9, 0.88], [1.9, 0.72], [2.3, 0.56]],
      cabin: [[-1.9, 0.97], [-0.45, 1.4], [0.25, 1.36], [1.05, 0.86]] },
    // A sharp, flat wedge with a very low nose.
    wedge: { w: 2.0, tw: 1.5, wheelR: 0.42, wheelZ: 1.42, wing: 0.28,
      top: [[-2.3, 0.84], [-1.5, 0.92], [0.9, 0.78], [2.4, 0.44]],
      cabin: [[-1.9, 0.9], [-0.7, 1.2], [0.1, 1.2], [1.25, 0.7]] },
    // A curved body with round tail lights.
    speedster: { w: 1.95, tw: 1.5, wheelR: 0.43, wheelZ: 1.4, wing: 0.3, roundTail: true,
      top: [[-2.25, 0.86], [-2.0, 1.0], [-1.2, 0.96], [0.6, 0.84], [1.7, 0.74], [2.38, 0.5]],
      cabin: [[-1.7, 1.0], [-0.6, 1.28], [0.0, 1.26], [0.8, 0.82]] },
    // A hypercar: a small teardrop cabin and a long tail.
    hyper: { w: 2.05, tw: 1.3, wheelR: 0.44, wheelZ: 1.5, wing: 0.3, tailBar: true,
      top: [[-2.5, 0.86], [-1.4, 0.9], [1.3, 0.74], [2.38, 0.46]],
      cabin: [[-2.2, 0.9], [-0.4, 1.2], [0.15, 1.18], [1.05, 0.72]] },
    racer: { w: 1.95, tw: 1.6, wheelR: 0.44, wheelZ: 1.4, wing: 0.45,
      top: [[-2.25, 0.86], [-1.6, 0.95], [1.2, 0.9], [2.3, 0.62]],
      cabin: [[-1.6, 0.94], [-0.9, 1.42], [0.15, 1.42], [0.9, 0.9]] },
    // A pickup truck: a square cab at the front and an open bed at the back.
    truck: { w: 2.2, tw: 1.95, wheelR: 0.6, wheelZ: 1.55, wing: 0, base: 0.55, boxy: 7, bed: true,
      top: [[-2.45, 1.22], [1.2, 1.24], [2.0, 1.18], [2.45, 1.02]],
      cabin: [[-0.5, 1.22], [-0.42, 1.9], [-0.2, 1.99], [0.7, 1.99], [1.0, 1.86], [1.42, 1.22]] },
    // An open-wheel formula car: a thin body, wide tyres out at the sides, and a wing at each end.
    formula: { w: 0.95, tw: 0.5, wheelR: 0.46, wheelZ: 1.6, wing: 0.5, wingW: 1.7, base: 0.2, open: 1.0, tyreW: 0.52,
      frontWing: true, pods: true, noLamps: true, f1: true,
      top: [[-2.3, 0.72], [-1.2, 0.95], [-0.2, 0.9], [0.6, 0.62], [2.6, 0.36]],
      cabin: [[-1.6, 0.9], [-0.9, 1.22], [-0.35, 1.08], [0.25, 0.82]] },
    // A stock car: a tall, square body with a long hood and a small lip at the tail.
    stock: { w: 2.0, tw: 1.6, wheelR: 0.46, wheelZ: 1.45, wing: 0.16, boxy: 6,
      top: [[-2.4, 0.96], [-1.2, 1.02], [0.9, 0.97], [2.1, 0.88], [2.4, 0.72]],
      cabin: [[-1.75, 1.0], [-1.0, 1.46], [-0.7, 1.52], [0.1, 1.52], [0.4, 1.44], [1.05, 0.98]] },
    // An electric sedan: a long, smooth roof and no exhausts.
    esedan: { w: 1.9, tw: 1.55, wheelR: 0.44, wheelZ: 1.5, wing: 0, tailBar: true, electric: true,
      top: [[-2.4, 0.9], [-1.6, 1.0], [0.9, 0.92], [2.0, 0.8], [2.4, 0.6]],
      cabin: [[-2.15, 0.98], [-0.6, 1.5], [0.2, 1.48], [1.35, 0.9]] },
    // An electric SUV: the same smooth shape, but taller.
    esuv: { w: 2.0, tw: 1.7, wheelR: 0.5, wheelZ: 1.5, wing: 0, tailBar: true, electric: true, base: 0.36,
      top: [[-2.35, 1.1], [-1.6, 1.18], [0.9, 1.1], [2.0, 0.98], [2.35, 0.75]],
      cabin: [[-2.2, 1.16], [-1.6, 1.74], [0.1, 1.74], [1.3, 1.08]] },
    // A dune buggy: a small open tub, a roll cage, and large tyres out at the sides.
    buggy: { w: 1.45, tw: 1.3, wheelR: 0.64, wheelZ: 1.4, wing: 0, base: 0.52, open: 1.08, tyreW: 0.5, cage: true,
      top: [[-1.9, 1.0], [-1.0, 1.06], [0.5, 0.98], [1.5, 0.84], [1.9, 0.7]],
      cabin: [[-1.3, 1.05], [-0.9, 1.95], [0.3, 1.95], [0.9, 1.0]] },
  };
  // The type of car for each course (the "cars" setting of the course).
  const CAR_CLASSES = { supercars: ['gt', 'wedge', 'speedster', 'hyper'], formula: ['formula'], stock: ['stock', 'truck'],
    electric: ['esedan', 'esuv'], buggies: ['buggy'] };

  // A smooth line through the points. It gives the height for each position along the car.
  function curveThrough(pts) {
    const n = pts.length, m = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      m.push((b[1] - a[1]) / (b[0] - a[0]));
    }
    return (z) => {
      if (z <= pts[0][0]) return pts[0][1];
      if (z >= pts[n - 1][0]) return pts[n - 1][1];
      let i = 0;
      while (z > pts[i + 1][0]) i++;
      const h = pts[i + 1][0] - pts[i][0], t = (z - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
    };
  }

  // A smooth, closed shape made from round slices between z0 and z1.
  //   o.top(z), o.bottom(z, u) = the heights. o.half(u, z) = half of the width. u goes from -1 (tail) to 1 (nose).
  //   o.n = how square each slice is (2 = round, 8 = almost a box). o.lean = how much the sides lean in at the top.
  function loft(o, material) {
    const rings = o.rings || 44, seg = 28, pos = [], idx = [], e = 2 / o.n;
    for (let r = 0; r <= rings; r++) {
      const u = Math.sin((r / rings - 0.5) * Math.PI);                       // the slices are closer together at the two ends
      const z = (o.z0 + o.z1) / 2 + u * (o.z1 - o.z0) / 2;
      const hw = o.half(u, z), yt = o.top(z), yb = Math.min(yt - 0.01, o.bottom(z, u));
      const yc = (yt + yb) / 2, hh = (yt - yb) / 2;
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        pos.push(hw * Math.sign(c) * Math.pow(Math.abs(c), e) * (1 - (o.lean || 0) * Math.max(0, sn)),
          yc + hh * Math.sign(sn) * Math.pow(Math.abs(sn), e), z);
      }
    }
    for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) {
      const a = r * seg + s, b = r * seg + (s + 1) % seg, c = a + seg, d = b + seg;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.userData.base = new Float32Array(pos);                               // the shape before damage
    return new THREE.Mesh(geo, material);
  }

  // A small picture of sky and ground. The car paint and the windows reflect it, so they look shiny.
  let carEnv = null;
  function carEnvMap() {
    if (carEnv) return carEnv;
    const tex = canvasTexture(64, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#6f9fe0'); g.addColorStop(0.42, '#dcebff'); g.addColorStop(0.5, '#ffffff');
      g.addColorStop(0.53, '#6a6f78'); g.addColorStop(1, '#23262b');
      c.fillStyle = g; c.fillRect(0, 0, 64, 256);
    });
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })));
    const pm = new THREE.PMREMGenerator(renderer);
    carEnv = pm.fromScene(room).texture;
    pm.dispose();
    return carEnv;
  }

  function buildCar(shape, bodyColor, stripeColor, wheelColor, spoiler) {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const env = carEnvMap();
    const shiny = (c, extra) => new THREE.MeshPhysicalMaterial(Object.assign({ color: c, roughness: 0.32, metalness: 0.35,
      clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.9 }, extra));
    const paint = shiny(bodyColor);
    const stripe = shiny(stripeColor);
    const glass = shiny('#0d151d', { roughness: 0.05, metalness: 0.7, envMapIntensity: 1.3 });
    const dark = mat('#1b1d21', { roughness: 0.6, flatShading: false });
    const silver = mat('#c9ced6', { roughness: 0.25, metalness: 0.8, flatShading: false, envMap: env });
    const tyre = mat(wheelColor, { roughness: 0.95, flatShading: false });
    const lamp = new THREE.MeshBasicMaterial({ color: '#fff6b0' });
    const tail = new THREE.MeshBasicMaterial({ color: '#ff2a2a' });
    const parts = [];                                                        // small parts that move when the body gets a dent
    const lofts = [];
    const ballGeo = new THREE.SphereGeometry(1, 20, 14);
    // A round part (an ellipsoid).
    const ball = (rx, ry, rz, m, x, y, z) => {
      const b = new THREE.Mesh(ballGeo, m);
      b.scale.set(rx, ry, rz);
      b.position.set(x, y, z);
      b.userData.base = [x, y, z];
      body.add(b); parts.push(b);
      return b;
    };
    const add = (mesh) => { body.add(mesh); lofts.push(mesh); return mesh; };

    let wheelR = 0.4, wheelX = 1.0, wheelZ = 1.2, tyreW = 0.34;
    let frontZ = 2.6, rearZ = -2.6, width = 1.7;
    if (shape === 'rocket' || !CAR_SPECS[shape]) {
      const tube = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 2.8, 12, 28), paint);
      tube.rotation.x = Math.PI / 2; tube.position.set(0, 1.1, -0.2);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.7, 28), stripe);
      nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.1, 2.5);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.8, 16), new THREE.MeshBasicMaterial({ color: '#ff8a1e' }));
      flame.rotation.x = -Math.PI / 2; flame.position.set(0, 1.1, -2.9);
      body.add(tube, nose, flame);
      g.userData.flame = flame;
      ball(0.07, 0.8, 0.7, stripe, 0, 2.0, -1.3);                            // tail fin
      ball(1.5, 0.07, 0.6, stripe, 0, 1.1, -1.3);                            // wings
      ball(0.45, 0.3, 0.6, glass, 0, 1.75, 0.8);                             // window
    } else {
      const o = CAR_SPECS[shape];
      wheelR = o.wheelR; wheelZ = o.wheelZ; width = o.w;
      if (shape === 'truck') tyreW = 0.5;
      if (o.tyreW) tyreW = o.tyreW;
      wheelX = o.open || o.w / 2 - 0.03;                                    // open wheels are out at the sides
      rearZ = o.top[0][0]; frontZ = o.top[o.top.length - 1][0];
      const base = o.base || 0.27, n = o.boxy || 3.6;
      const top = curveThrough(o.top), roof = curveThrough(o.cabin);
      const round = (u, p) => Math.pow(1 - Math.pow(Math.abs(u), p), 1 / p);
      const bodyHalf = (u) => (o.w / 2) * round(u, o.boxy ? o.boxy + 1 : u > 0 ? 3 : 6);   // a boxy car has square corners
      const bottom = (z, u) => base + 0.1 * Math.pow(Math.abs(u), 8);
      add(loft({ z0: rearZ, z1: frontZ, top, bottom, half: bodyHalf, n, lean: 0.1 }, paint));
      // The stripe over the nose, the roof and the tail.
      add(loft({ z0: rearZ, z1: frontZ, top: (z) => top(z) + 0.012, bottom, half: (u) => Math.min(0.17, bodyHalf(u)), n: 8 }, stripe));
      // The cabin: dark glass, with a painted roof on it.
      const c0 = o.cabin[0][0], c1 = o.cabin[o.cabin.length - 1][0];
      const cabinHalf = (u) => (o.tw / 2) * round(u, o.boxy ? o.boxy + 1 : 3.2);
      const cabinU = (z) => Math.max(-1, Math.min(1, (z - (c0 + c1) / 2) / ((c1 - c0) / 2)));
      const cn = o.boxy || 2.6;
      if (o.cage) {
        // A roll cage made of tubes, with two seats in it.
        const tube = (x1, y1, z1, x2, y2, z2) => {
          const v = new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1);
          const t = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, v.length(), 10), dark);
          t.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
          t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
          t.userData.base = [t.position.x, t.position.y, t.position.z];
          body.add(t); parts.push(t);
        };
        const x = o.tw / 2, yb = top(0) - 0.05, zb = o.cabin[1][0], zf2 = o.cabin[2][0], yr = o.cabin[1][1];
        for (const sx of [-1, 1]) {
          tube(sx * x, yb, c0, sx * x * 0.9, yr, zb);                         // rear bar
          tube(sx * x * 0.9, yr, zb, sx * x * 0.9, yr, zf2);                  // roof bar
          tube(sx * x * 0.9, yr, zf2, sx * x, yb, c1);                        // front bar
          tube(sx * x * 0.9, yr, zb, sx * x, yb, zb + 0.1);                   // upright behind the seats
          ball(0.26, 0.42, 0.14, dark, sx * 0.36, yb + 0.4, zb + 0.25);       // seats
        }
        tube(-x * 0.9, yr, zb, x * 0.9, yr, zb);
        tube(-x * 0.9, yr, zf2, x * 0.9, yr, zf2);
        ball(0.5, 0.3, 0.45, dark, 0, top(rearZ + 0.4) + 0.12, rearZ + 0.5);    // engine at the back
      } else {
        add(loft({ z0: c0, z1: c1, top: roof, bottom: (z) => top(z) - 0.12, half: cabinHalf, n: cn, lean: o.boxy ? 0.07 : 0.3, rings: 36 }, glass));
        const r0 = c0 + 0.02, r1 = c0 + (c1 - c0) * (o.boxy ? 0.6 : 0.7);
        const capHalf = (u, z) => cabinHalf(cabinU(z)) * 0.8 * round(u, 6);
        add(loft({ z0: r0, z1: r1, top: (z) => roof(z) + 0.014, bottom: (z) => roof(z) - 0.13, half: capHalf, n: 3.2, rings: 30 }, paint));
        add(loft({ z0: r0, z1: r1, top: (z) => roof(z) + 0.026, bottom: (z) => roof(z) - 0.1, half: (u, z) => Math.min(0.17, capHalf(u, z)), n: 8, rings: 30 }, stripe));
      }
      // Round fenders over the wheels.
      const domeGeo = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      if (o.open) {
        // Open wheels: an arm holds each wheel.
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, o.open, 8), dark);
          arm.rotation.z = Math.PI / 2;
          arm.position.set(sx * o.open / 2, wheelR, sz * wheelZ);
          arm.userData.base = [arm.position.x, arm.position.y, arm.position.z];
          body.add(arm); parts.push(arm);
        }
      } else for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const d = new THREE.Mesh(domeGeo, paint);
        d.scale.set(0.3, wheelR + 0.08, wheelR + 0.22);
        d.position.set(sx * (o.w / 2 - 0.2), wheelR, sz * wheelZ);
        d.userData.base = [d.position.x, d.position.y, d.position.z];
        body.add(d); parts.push(d);
      }
      // Lights, mirrors, the front splitter and the exhausts.
      const zf = frontZ - 0.6, zr = rearZ + 0.035;
      const lamps = [];
      for (const sx of [-1, 1]) {
        if (!o.noLamps) {
          const hl = o.cage ? ball(0.13, 0.13, 0.08, lamp, sx * o.w * 0.3, top(zf) + 0.1, zf) : ball(0.19, 0.07, 0.3, lamp, sx * o.w * 0.33, top(zf) - 0.03, zf);
          hl.rotation.y = sx * 0.25;
          lamps.push(hl);
        }
        if (o.roundTail) for (const x of [0.2, 0.33]) ball(0.13, 0.13, 0.06, tail, sx * o.w * x, top(rearZ + 0.1) - 0.17, zr);
        else if (!o.tailBar) ball(o.w * 0.14, 0.055, 0.06, tail, sx * o.w * 0.27, top(rearZ + 0.1) - 0.15, zr);
        if (!o.cage) ball(o.open ? 0.08 : 0.13, o.open ? 0.05 : 0.075, 0.1, paint, sx * (o.tw / 2 + (o.open ? 0.22 : 0.1)), top(c1 - 0.5) + 0.1, c1 - 0.5);   // mirrors
        if (o.pods) ball(0.36, 0.2, 0.95, paint, sx * 0.62, 0.42, -0.55);                              // side pods
        if (o.electric) continue;                                                                      // an electric car has no exhaust
        const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 14), silver);            // exhausts
        ex.rotation.x = Math.PI / 2;
        ex.position.set(sx * o.w * 0.2, base + 0.14, rearZ + 0.06);
        ex.userData.base = [ex.position.x, ex.position.y, ex.position.z];
        body.add(ex); parts.push(ex);
      }
      if (o.bed) ball(o.w * 0.4, 0.03, 0.85, dark, 0, top(-1.4) + 0.005, -1.45);                      // the open bed of a pickup truck
      if (o.tailBar) ball(o.w * 0.4, 0.035, 0.05, tail, 0, top(rearZ + 0.1) - 0.13, zr);
      ball(o.w * 0.43, 0.03, 0.3, dark, 0, base + 0.03, frontZ - 0.28);                                 // front splitter
      ball(o.w * 0.4, 0.07, 0.16, dark, 0, base + 0.08, rearZ + 0.14);                                  // rear diffuser
      if (lamps.length) g.userData.lamps = lamps;
      if (o.frontWing) {
        const fw = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.75, 6, 16), dark);
        fw.rotation.z = Math.PI / 2;
        fw.scale.set(0.12, 1, 1);
        fw.position.set(0, 0.2, frontZ - 0.2);
        fw.userData.base = [0, 0.2, frontZ - 0.2];
        body.add(fw); parts.push(fw);
        for (const sx of [-1, 1]) ball(0.03, 0.13, 0.26, paint, sx * 1.05, 0.26, frontZ - 0.2);
      }
      if (o.f1) {
        // The details of a formula car: halo, helmet, air intake, wishbones, floor, wing plates and a rain light.
        const fx = (geo, m, x, y, z, rx, ry, rz) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx || 0, ry || 0, rz || 0); q.userData.base = [x, y, z]; body.add(q); parts.push(q); return q; };
        const rod = (a, b, r, m) => {
          const p1 = new THREE.Vector3(a[0], a[1], a[2]), p2 = new THREE.Vector3(b[0], b[1], b[2]);
          const q = fx(new THREE.CylinderGeometry(r, r, p1.distanceTo(p2), 8), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
          q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.sub(p1).normalize());
        };
        const hz = -0.05, hy = top(hz) + 0.2;                                 // the halo: a bar that protects the driver
        fx(new THREE.TorusGeometry(0.34, 0.035, 8, 24, Math.PI), dark, 0, hy, hz, Math.PI / 2);
        rod([0, hy, hz + 0.34], [0, top(hz + 0.62) - 0.02, hz + 0.62], 0.03, dark);
        for (const sx of [-1, 1]) rod([sx * 0.34, hy, hz], [sx * 0.3, top(hz - 0.6) + 0.02, hz - 0.6], 0.035, dark);
        fx(new THREE.SphereGeometry(0.15, 18, 14), stripe, 0, hy - 0.06, hz - 0.12);                    // the helmet of the driver
        fx(new THREE.SphereGeometry(0.152, 18, 8, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.22), glass, 0, hy - 0.06, hz - 0.115, 0.1);   // the visor
        fx(new THREE.CircleGeometry(0.11, 18), dark, 0, top(-0.72) + 0.12, -0.6).scale.set(1.25, 0.8, 1);   // the air intake above the driver
        fx(new THREE.BoxGeometry(0.03, 0.26, 0.8), paint, 0, top(-1.5) + 0.1, -1.5);                    // the fin on the engine cover
        fx(new THREE.BoxGeometry(1.5, 0.03, 2.6), dark, 0, 0.13, -0.35);                                // the flat floor
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {                                                                    // two wishbones for each wheel
            const wz = sz * wheelZ, bx = sz > 0 ? 0.16 : 0.34;
            rod([sx * bx, wheelR + 0.12, wz + 0.3], [sx * (o.open - 0.2), wheelR + 0.1, wz], 0.02, dark);
            rod([sx * bx, wheelR + 0.12, wz - 0.3], [sx * (o.open - 0.2), wheelR + 0.1, wz], 0.02, dark);
            rod([sx * bx, wheelR - 0.14, wz + 0.25], [sx * (o.open - 0.2), wheelR - 0.12, wz], 0.02, dark);
          }
          fx(new THREE.BoxGeometry(0.03, 0.24, 0.6), paint, sx * 1.06, 0.26, frontZ - 0.25);            // the end plates of the front wing
          fx(new THREE.BoxGeometry(0.42, 0.025, 0.2), paint, sx * 0.72, 0.31, frontZ - 0.08, -0.25);    // the upper flaps of the front wing
          fx(new THREE.BoxGeometry(0.03, 0.34, 0.16), dark, sx * 0.78, 0.4, 0.35);                       // the small boards in front of the side pods
        }
        if (spoiler) {
          const wy = top(rearZ + 0.35) + o.wing, wz = rearZ + 0.32, ww = o.wingW || 1.7;
          for (const sx of [-1, 1]) fx(new THREE.BoxGeometry(0.03, 0.5, 0.5), paint, sx * (ww / 2 + 0.24), wy - 0.12, wz);   // the end plates of the rear wing
          fx(new THREE.BoxGeometry(ww + 0.44, 0.025, 0.2), paint, 0, wy + 0.13, wz - 0.1, 0.3);         // the upper flap of the rear wing
        }
        fx(new THREE.BoxGeometry(0.1, 0.16, 0.05), tail, 0, 0.4, rearZ - 0.02);                          // the red rain light
      }
      if (spoiler && o.wing) {
        // A rear wing with a smooth, round edge, on two mounts.
        const y = top(rearZ + 0.35) + o.wing, z = rearZ + 0.32, wingW = o.wingW || o.w * 0.92;
        const wing = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, wingW, 6, 16), dark);
        wing.rotation.z = Math.PI / 2;
        wing.scale.set(0.13, 1, 1);                                          // the capsule is flat, like a wing
        wing.position.set(0, y, z);
        wing.userData.base = [0, y, z];
        body.add(wing); parts.push(wing);
        for (const sx of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, o.wing + 0.1, 10), dark);
          post.position.set(sx * Math.min(o.w * 0.26, 0.3), y - o.wing / 2 - 0.02, z);
          post.userData.base = [post.position.x, post.position.y, post.position.z];
          body.add(post); parts.push(post);
          ball(0.03, o.wingW ? 0.24 : 0.14, 0.26, paint, sx * (wingW / 2 + 0.2), y - (o.wingW ? 0.1 : 0), z);   // end plates
        }
      }
    }

    // Wheels: a round tyre, a silver rim and five spokes. The spokes show that the wheel turns.
    const prof = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10 - 0.5) * Math.PI;
      prof.push(new THREE.Vector2(wheelR - 0.09 + Math.cos(a) * 0.09, Math.sin(a) * tyreW / 2));
    }
    const tyreGeo = new THREE.LatheGeometry(prof, 30);
    tyreGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wheelR * 0.72, wheelR * 0.72, tyreW * 0.9, 26);
    rimGeo.rotateZ(Math.PI / 2);
    const holeGeo = new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, tyreW * 0.96, 26);
    holeGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(tyreW, wheelR * 1.3, wheelR * 0.16);
    const capGeo = new THREE.CylinderGeometry(wheelR * 0.2, wheelR * 0.2, tyreW * 1.04, 14);
    capGeo.rotateZ(Math.PI / 2);
    g.userData.wheels = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pivot = new THREE.Group(), spin = new THREE.Group();            // pivot = steering, spin = rolling
      spin.add(new THREE.Mesh(tyreGeo, tyre), new THREE.Mesh(rimGeo, silver), new THREE.Mesh(holeGeo, dark), new THREE.Mesh(capGeo, silver));
      for (let i = 0; i < 5; i++) {
        const sp = new THREE.Mesh(spokeGeo, silver);
        sp.rotation.x = (i / 5) * Math.PI;
        spin.add(sp);
      }
      pivot.add(spin);
      pivot.position.set(sx * wheelX, wheelR, sz * wheelZ);
      g.add(pivot);
      g.userData.wheels.push({ pivot, spin, front: sz > 0, r: wheelR });
    }
    if (CAR_SPECS[shape] && CAR_SPECS[shape].f1) for (const w of g.userData.wheels) {   // a yellow line on each tyre of a formula car
      for (const side of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(w.r * 0.8, 0.018, 6, 28), new THREE.MeshBasicMaterial({ color: '#ffd21f' })); ring.rotation.y = Math.PI / 2; ring.position.x = side * tyreW * 0.5; w.spin.add(ring); }
    }
    g.userData.body = body;
    g.userData.parts = parts;
    g.userData.lofts = lofts;
    g.userData.dims = { frontZ, rearZ, width: Math.max(width, 1.4) };
    return g;
  }

  // ───── The accessories from the parts shop, on the player's car ─────
  // Call this immediately after buildCar(), before the car gets its size and position.
  function fitParts(g) {
    if (!save.acc.length) return g;
    const d = g.userData.dims, body = g.userData.body;
    g.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    // The height of the body surface at a point (x, z).
    const top = (x, z, other) => {
      ray.set(new THREE.Vector3(x, 6, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(body, true)[0];
      return hit ? hit.point.y : other;
    };
    const P = (c, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.35, metalness: 0.6 }, extra));
    const chrome = P('#d9dde2', { roughness: 0.15, metalness: 1 }), carbon = P('#15171c', { metalness: 0.4 });
    for (const w of g.userData.wheels) {
      const side = w.pivot.position.x > 0 ? 1 : -1, face = side * 0.17;
      const ringOn = (radius, c) => { const m = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.03, 8, 28), new THREE.MeshBasicMaterial({ color: c })); m.rotation.y = Math.PI / 2; m.position.x = face; w.spin.add(m); };
      if (has('rain')) ringOn(w.r * 0.93, '#2a9dff');                                  // rain tyres: a blue line on each tyre
      if (has('drift')) ringOn(w.r * 0.79, '#ff2a2a');                                 // drift tyres: a red line
      if (has('snow')) {                                                                // snow tyres: a white line and metal studs
        ringOn(w.r * 0.86, '#ffffff');
        for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, st = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), chrome); st.position.set(0, Math.cos(a) * (w.r + 0.01), Math.sin(a) * (w.r + 0.01)); st.rotation.x = a; w.spin.add(st); }
      }
      if (has('brakes')) {                                                              // racing brakes: a red brake disc
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(w.r * 0.52, w.r * 0.52, 0.04, 22), P('#e01b1b', { metalness: 0.3 }));
        disc.rotation.z = Math.PI / 2; disc.position.x = side * 0.185; w.spin.add(disc);
      }
      if (has('susp')) {                                                                // sport suspension: red springs
        const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 10), P('#ff2a2a', { metalness: 0.3 }));
        spring.position.set(w.pivot.position.x * 0.72, w.r + 0.3, w.pivot.position.z); g.add(spring);
      }
    }
    if (has('susp')) body.position.y += 0.1;                                            // the body is higher
    if (has('turbo')) {                                                                 // turbo: an air scoop on the hood
      const z = d.frontZ * 0.5, y = top(0, z, 0.75);
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.7), carbon);
      scoop.position.set(0, y + 0.06, z); body.add(scoop);
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.09, 0.05), chrome);
      mouth.position.set(0, y + 0.08, z + 0.35); body.add(mouth);
    }
    if (has('engine')) {                                                                // race engine: two large exhaust pipes
      for (const x of [-0.32, 0.32]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 14), chrome);
        pipe.rotation.x = Math.PI / 2; pipe.position.set(x, 0.42, d.rearZ - 0.12); body.add(pipe);
        const glow = new THREE.Mesh(new THREE.CircleGeometry(0.085, 14), new THREE.MeshBasicMaterial({ color: '#ff7a1a' }));
        glow.rotation.y = Math.PI; glow.position.set(x, 0.42, d.rearZ - 0.425); body.add(glow);
      }
    }
    if (has('cage')) {                                                                  // roll cage: a yellow bar above the roof
      const z = -0.35, y = top(0, z, 1.15), R = d.width * 0.36, yellow = P('#ffd21f', { metalness: 0.2 });
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(R, 0.055, 8, 22, Math.PI), yellow);
      hoop.position.set(0, y - R + 0.2, z); body.add(hoop);
      for (const x of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.9, 8), yellow); leg.rotation.x = -0.9; leg.position.set(x * R * 0.8, y - 0.18, z - 0.4); body.add(leg); }
    }
    if (has('nitro')) {                                                                 // nitro: two blue bottles at the rear
      const z = d.rearZ + 0.75, y = top(0.25, z, 0.85);
      for (const x of [-0.25, 0.25]) {
        const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.55, 14), P('#1f6dff', { metalness: 0.5 }));
        bottle.rotation.x = Math.PI / 2; bottle.position.set(x, y + 0.13, z); body.add(bottle);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.12, 10), chrome);
        cap.rotation.x = Math.PI / 2; cap.position.set(x, y + 0.13, z + 0.33); body.add(cap);
      }
    }
    if (has('wing')) {                                                                  // racing wing: a large wing at the rear
      const z = d.rearZ + 0.2, y = top(0, d.rearZ + 0.5, 0.85) + 0.38, w = d.width * 1.08;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.5), carbon);
      plate.position.set(0, y, z); plate.rotation.x = -0.14; body.add(plate);
      for (const x of [-1, 1]) {
        const end = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.56), P('#e01b1b', { metalness: 0.3 })); end.position.set(x * w / 2, y, z); body.add(end);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.14), carbon); post.position.set(x * w * 0.28, y - 0.21, z + 0.1); body.add(post);
      }
    }
    if (has('bar')) {                                                                   // bull bar: a steel bar at the front
      const z = d.frontZ + 0.1, w = d.width * 0.8;
      for (const y of [0.32, 0.6]) { const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, w, 10), chrome); tube.rotation.z = Math.PI / 2; tube.position.set(0, y, z); body.add(tube); }
      for (const x of [-1, 1]) { const up = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 10), chrome); up.position.set(x * w * 0.3, 0.46, z); body.add(up); }
    }
    if (has('lights')) {                                                                // fog lights: two yellow lamps at the front
      for (const x of [-1, 1]) { const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff27a' })); lamp.position.set(x * d.width * 0.28, 0.46, d.frontZ + (has('bar') ? 0.16 : 0.02)); body.add(lamp); }
    }
    if (has('neon')) {                                                                  // neon lights below the car
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(d.width * 1.25, (d.frontZ - d.rearZ) * 1.05), new THREE.MeshBasicMaterial({ color: '#19f0ff', transparent: true, opacity: 0.55, depthWrite: false }));
      glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.07, (d.frontZ + d.rearZ) / 2); g.add(glow);
      const lamp = new THREE.PointLight('#19f0ff', 14, 7); lamp.position.set(0, 0.3, 0); g.add(lamp);
    }
    return g;
  }

  // ───── Damage ─────
  // car.dmg has four values from 0 (no damage) to 1: front, rear, xp (the side at +x) and xn (the side at -x).
  // This function bends the body: a crash at the front pushes the nose in and wrinkles the hood. A crash at the side makes a dent.
  const dmgV = [0, 0, 0];
  function bend(x, y, z, dmg, dims) {
    const wr = (v) => Math.sin(x * 9.1 + z * 13.7 + v) * Math.cos(x * 5.3 - z * 7.9);
    const ramp = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    let nx2 = x, ny = y, nz2 = z;
    const f = dmg.front * ramp(dims.frontZ - 1.6, dims.frontZ, z);
    if (f > 0) { nz2 -= f * 0.5; ny += f * 0.16 * wr(0) * (y > 0.45 ? 1 : 0.2); nx2 *= 1 - f * 0.1 * (0.5 + 0.5 * wr(2)); }
    const r = dmg.rear * ramp(dims.rearZ + 1.4, dims.rearZ, z);
    if (r > 0) { nz2 += r * 0.42; ny += r * 0.13 * wr(1) * (y > 0.45 ? 1 : 0.2); }
    for (const s of [1, -1]) {
      const d = s > 0 ? dmg.xp : dmg.xn;
      if (d <= 0) continue;
      const k = d * Math.pow(Math.max(0, (x * s) / (dims.width / 2)), 2) * Math.exp(-Math.pow((z + 0.1) / 1.0, 2)) * Math.exp(-Math.pow((y - 0.6) / 0.6, 2));
      nx2 -= s * k * 0.42;
      ny += k * 0.07 * wr(3);
    }
    dmgV[0] = nx2; dmgV[1] = ny; dmgV[2] = nz2;
    return dmgV;
  }
  function showDamage(car) {
    const ud = car.mesh.userData, dims = ud.dims;
    for (const m of ud.lofts) {
      const base = m.geometry.userData.base, p = m.geometry.attributes.position;
      for (let i = 0; i < base.length; i += 3) {
        const v = bend(base[i], base[i + 1], base[i + 2], car.dmg, dims);
        p.setXYZ(i / 3, v[0], v[1], v[2]);
      }
      p.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }
    for (const b of ud.parts) {
      const q = b.userData.base, v = bend(q[0], q[1], q[2], car.dmg, dims);
      b.position.set(v[0], v[1], v[2]);
    }
    if (ud.lamps) { ud.lamps[0].visible = car.dmg.front < 0.45; ud.lamps[1].visible = car.dmg.front < 0.8; }   // broken headlights
  }
  const totalDamage = (car) => Math.min(1, (car.dmg.front * 1.4 + car.dmg.rear * 0.6 + car.dmg.xp * 0.7 + car.dmg.xn * 0.7) / 2);
  // A damaged car is slower: at full damage, the top speed is 30% less.
  const damageSlow = (car) => 1 - 0.3 * totalDamage(car);
  // HEALTH: each car starts with full health. A crash removes health. At zero, the car explodes.
  // A slow crash removes a little health, and a fast crash removes much: 20 on the speed display removes 4, and 80 removes 30.
  const HEALTH = Math.round(num('car.health', 0, 1000));                      // 0 = the cars never explode
  const healthLoss = (shown) => 30 * Math.pow(shown / 80, 1.4);
  // zone: 'front', 'rear', 'xp' or 'xn'. impact: the speed of the crash (the same unit as car.speed).
  function addDamage(car, zone, impact) {
    const shown = Math.abs(impact) * 2;                                      // the speed as the speed display shows it
    if (shown < 6 || state !== 'race' || car.dead) return;
    const loss = healthLoss(shown) * (car === player && has('cage') ? 0.6 : 1) * (car === player && has('bar') ? 0.7 : 1);   // the roll cage protects the car
    car.dmg[zone] = Math.min(1, car.dmg[zone] + loss / 70);                  // the dent is also larger after a faster crash
    car.crashes++;
    car.health = Math.max(0, car.health - loss);
    if (HEALTH > 0 && car.health <= 0) explode(car);
    else showDamage(car);
  }
  function explode(car) {
    car.dead = true;
    car.dmg.front = car.dmg.rear = car.dmg.xp = car.dmg.xn = 1;
    showDamage(car);
    const ud = car.mesh.userData, sz = car.size, cx = car.x, cz = car.z, cy = car.y;
    // Body panels in the color of the car fly away.
    let paintColor = '#888888';
    car.mesh.traverse((o) => { if (o.material && o.material.clearcoat === 1 && paintColor === '#888888') paintColor = '#' + o.material.color.getHexString(); });
    const panelMat = mat(paintColor, { roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide });
    const scorched = mat('#222226', { roughness: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 10; i++) debris.panel(cx + (rand() - 0.5) * 2 * sz, cy + 0.8, cz + (rand() - 0.5) * 2 * sz, 11, i % 3 ? panelMat : scorched);
    // Nuts and bolts go in all directions.
    for (let i = 0; i < 46; i++) debris.bolt(cx + (rand() - 0.5) * 2.5 * sz, cy + 0.5 + rand(), cz + (rand() - 0.5) * 2.5 * sz, 15);
    // Oil: drops fly out and make marks, and a pool grows under the car.
    for (let i = 0; i < 22; i++) debris.oilDrop(cx + (rand() - 0.5) * 2 * sz, cy + 0.6, cz + (rand() - 0.5) * 2 * sz, 9);
    debris.oilPool(cx, cz, 0.9 * sz);
    // The wheels come off and roll away.
    for (const w of ud.wheels) {
      const pos = new THREE.Vector3();
      w.pivot.getWorldPosition(pos);
      car.mesh.remove(w.pivot);
      w.pivot.position.copy(pos);
      w.pivot.scale.setScalar(sz);
      w.pivot.userData.r = w.r * sz;
      debris.wheel(w.pivot, 9);
    }
    ud.wheels = [];
    // The car is burned: all its parts become black.
    car.mesh.traverse((o) => { if (o.material && o.material.color) { o.material.color.set('#17171a'); if ('clearcoat' in o.material) o.material.clearcoat = 0; o.material.roughness = 0.9; } });
    // Flames stay on the wreck.
    car.flames = [];
    for (let i = 0; i < 7; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.35 + rand() * 0.3, 1.2 + rand() * 1.2, 8),
        new THREE.MeshBasicMaterial({ color: ['#ffb11e', '#ff6a1e', '#ffe36a'][i % 3], transparent: true, opacity: 0.85, depthWrite: false }));
      f.position.set((rand() - 0.5) * 1.5, 1.2 + rand() * 0.5, (rand() - 0.5) * 3.4);
      f.userData.h = f.position.y;
      ud.body.add(f);
      car.flames.push(f);
    }
    // A bright flash of light, then the glow of the fire.
    const glow = new THREE.PointLight('#ff8a2a', 900, 60);
    glow.position.set(cx, cy + 2.5, cz);
    scene.add(glow);
    // A shock wave on the ground.
    const ringGeo = new THREE.RingGeometry(0.8, 1, 40);
    ringGeo.rotateX(-Math.PI / 2);
    const wave = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffe9c0', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    wave.position.set(cx, 0.12, cz);
    scene.add(wave);
    let t = 0;
    debris.fx.push((dt) => {
      t += dt;
      glow.position.set(car.x, car.y + 2.5, car.z);
      glow.intensity = t < 0.6 ? 900 * (1 - t / 0.6) + 40 : 30 + Math.sin(t * 23) * 8 + Math.sin(t * 37) * 6;
      if (wave.parent) {
        const k = t / 0.55;
        wave.scale.setScalar(1 + k * 16 * sz); wave.material.opacity = 0.8 * (1 - k);
        if (k >= 1) scene.remove(wave);
      }
      return true;
    });
    // A ball of fire, then dark smoke.
    for (let i = 0; i < 44; i++) {
      const a = rand() * 6.28, d = rand() * 2.6 * car.size;
      smoke.puff(car.x + Math.cos(a) * d, car.y + 0.5 + rand() * 2.2, car.z + Math.sin(a) * d, 0, car.size * (1.2 + rand() * 1.8),
        ['#ffb11e', '#ff5a1e', '#ffe36a', '#2a2a2a', '#151515'][Math.floor(rand() * 5)], 0.7 + rand() * 0.9);
    }
    if (Math.hypot(cx - player.x, cz - player.z) < 60) shake = car === player ? 1 : 0.5;
    car.y = Math.max(car.y, 0.02); car.vy = 7;              // the explosion throws the car up
    car.speed *= 0.4;
    sound.explode();
    if (car === player) {
      flash('\u{1F4A5} BOOM!', 2200);
      setTimeout(() => { if (state === 'race') finishRace(true); }, 2400);
    }
  }
  // Parts that fly away in an explosion: nuts, bolts, body panels, wheels and drops of oil.
  // Each part falls, bounces on the ground, turns in the air, and then stays where it stops.
  const debris = (function () {
    const list = [], fx = [];
    const steel = mat('#b9bec6', { roughness: 0.3, metalness: 0.9, flatShading: false });
    const oil = new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.12, metalness: 0.7 });
    const boltGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.22, 6), headGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.06, 6);
    const nutGeo = new THREE.TorusGeometry(0.07, 0.03, 6, 6), dropGeo = new THREE.SphereGeometry(0.12, 8, 6);
    const poolGeo = new THREE.CircleGeometry(1, 20);
    poolGeo.rotateX(-Math.PI / 2);
    function add(m, x, y, z, power, o) {
      const a = rand() * 6.28, out = power * (0.3 + rand() * 0.7);
      m.position.set(x, y, z);
      scene.add(m);
      list.push(Object.assign({ m, vx: Math.cos(a) * out, vz: Math.sin(a) * out, vy: 5 + rand() * power * 0.9,
        rx: (rand() - 0.5) * 22, ry: (rand() - 0.5) * 22, rz: (rand() - 0.5) * 22, floor: 0.06, rest: false, bounce: 0.38 }, o));
      if (list.length > 400) scene.remove(list.shift().m);                   // not too many parts, so the game stays fast
    }
    return {
      get count() { return list.length; },
      fx,
      bolt(x, y, z, power) {
        const g = new THREE.Group();
        if (rand() < 0.5) g.add(new THREE.Mesh(nutGeo, steel));
        else { const h = new THREE.Mesh(headGeo, steel); h.position.y = 0.12; g.add(new THREE.Mesh(boltGeo, steel), h); }
        g.scale.setScalar(1.3 + rand() * 0.9);
        add(g, x, y, z, power, { floor: 0.1 });
      },
      panel(x, y, z, power, material) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.4 + rand() * 0.7, 0.04, 0.3 + rand() * 0.5), material);
        add(p, x, y, z, power, { floor: 0.06, flat: true });
      },
      wheel(obj, power) { add(obj, obj.position.x, obj.position.y, obj.position.z, power, { floor: obj.userData.r || 0.45, bounce: 0.55, rx: 0, rz: 0, ry: (rand() - 0.5) * 6 }); },
      oilDrop(x, y, z, power) { add(new THREE.Mesh(dropGeo, oil), x, y, z, power, { floor: 0.05, splat: true, bounce: 0 }); },
      // A pool of oil that grows on the ground under the car.
      oilPool(x, z, size) {
        for (let i = 0; i < 6; i++) {
          const p = new THREE.Mesh(poolGeo, oil), r = size * (0.7 + rand() * 1.3), a = rand() * 6.28, d = i ? rand() * size * 1.6 : 0;
          p.position.set(x + Math.cos(a) * d, 0.045 + i * 0.002, z + Math.sin(a) * d);
          p.scale.setScalar(0.01);
          scene.add(p);
          let t = 0;
          fx.push((dt) => { t += dt; const k = Math.min(1, t / (2.5 + i * 0.4)); p.scale.set(r * k, 1, r * k * (0.7 + 0.3 * Math.sin(i))); return k < 1; });
        }
      },
      update(dt) {
        for (let i = fx.length - 1; i >= 0; i--) if (!fx[i](dt)) fx.splice(i, 1);
        for (const p of list) {
          if (p.rest) continue;
          p.vy -= 30 * dt;
          const m = p.m;
          m.position.x += p.vx * dt; m.position.y += p.vy * dt; m.position.z += p.vz * dt;
          m.rotation.x += p.rx * dt; m.rotation.y += p.ry * dt; m.rotation.z += p.rz * dt;
          if (m.position.y <= p.floor && p.vy < 0) {
            m.position.y = p.floor;
            if (p.splat) { m.scale.set(1.2 + rand() * 1.8, 0.08, 1.2 + rand() * 1.8); m.position.y = 0.05; m.rotation.set(0, 0, 0); p.rest = true; continue; }
            p.vy = -p.vy * p.bounce; p.vx *= 0.62; p.vz *= 0.62; p.rx *= 0.6; p.ry *= 0.6; p.rz *= 0.6;
            if (p.vy < 1.4) { p.rest = true; if (p.flat) { m.rotation.x = 0; m.rotation.z = 0; } }
          }
        }
      },
    };
  })();
  let shake = 0;                                                             // the camera shakes after an explosion

  // Which part of the car does a hit from the direction (ux, uz) touch?
  function hitZone(car, ux, uz) {
    const fwd = ux * Math.sin(car.h) + uz * Math.cos(car.h), side = ux * Math.cos(car.h) - uz * Math.sin(car.h);
    if (Math.abs(fwd) * 0.8 > Math.abs(side)) return fwd > 0 ? 'front' : 'rear';
    return side > 0 ? 'xp' : 'xn';
  }

  // Smoke from a damaged engine.
  const smoke = (function () {
    const geo = new THREE.SphereGeometry(0.5, 10, 8), list = [];
    for (let i = 0; i < 180; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#555555', transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false;
      scene.add(m);
      list.push({ m, life: 0, max: 1, vx: 0, vz: 0 });
    }
    let next = 0;
    return {
      get live() { return list.filter((p) => p.life > 0).length; },
      // tint: a color for dust or tyre smoke. Without it, the smoke is grey engine smoke.
      puff(x, y, z, darkness, size, tint, life) {
        const p = list[next]; next = (next + 1) % list.length;
        p.life = p.max = (1.1 + rand() * 0.7) * (life || 1);
        p.vx = (rand() - 0.5) * 0.8; p.vz = (rand() - 0.5) * 0.8;
        p.size = size;
        p.m.position.set(x, y, z);
        if (tint) p.m.material.color.set(tint); else p.m.material.color.setScalar(0.42 - 0.3 * darkness);
        p.m.visible = true;
      },
      update(dt) {
        for (const p of list) {
          if (p.life <= 0) continue;
          p.life -= dt;
          if (p.life <= 0) { p.m.visible = false; continue; }
          const t = 1 - p.life / p.max;
          p.m.position.x += p.vx * dt; p.m.position.z += p.vz * dt; p.m.position.y += (1.6 + t) * dt;
          p.m.scale.setScalar(p.size * (0.5 + t * 2.4));
          p.m.material.opacity = 0.38 * (1 - t);
        }
      },
    };
  })();

  const CAR_SHAPES = ['gt', 'wedge', 'speedster', 'hyper', 'racer', 'truck', 'rocket', 'formula', 'stock', 'esedan', 'esuv', 'buggy'];
  // Each course has its type of car. On a "supercars" course, the player drives the car from the garage.
  // On the other courses, all the cars (also the player's car) are the type for that course.
  const CAR_CLASS = pick('track.cars', Object.keys(CAR_CLASSES));
  // The player drives the car that is selected in the dealership. The other racers drive the type of car for the course.
  const playerShape = () => carInfo(driveCar()).shape;
  const bestHere = () => carInfo(driveCar()).best === CAR_CLASS;
  const carShape = playerShape();
  // The traits of the player's car. The garage can change them during the game.
  let carSize, WORLD_MAX, ACCEL, BRAKE, TURN, JUMP;
  function readCarTraits() {
    carSize = num('car.size', 0.4, 3);
    WORLD_MAX = num('car.topSpeed', 10, 200) * 0.5 * (bestHere() ? 1.1 : 1);   // 10% more on the best type of course
    ACCEL = 4 + num('car.acceleration', 1, 10) * 2.4;
    BRAKE = 12 + num('car.brakes', 1, 10) * 5.6;
    TURN = 1.1 + num('car.steering', 1, 10) * 0.24;
    JUMP = num('car.jumpPower', 0, 10);
    // The weather and the accessories from the parts shop change the car.
    WORLD_MAX *= WX.top * (has('turbo') ? 1.08 : 1) * (has('engine') ? 1.15 : 1);
    ACCEL *= WX.acc * (has('turbo') ? 1.25 : 1) * (has('engine') ? 1.1 : 1);
    BRAKE *= WX.brk * (has('brakes') ? 1.35 : 1);
    TURN *= WX.turn * (has('wing') ? 1.12 : 1);
    JUMP *= has('susp') ? 1.3 : 1;
  }
  readCarTraits();
  // The other racers use the values from settings.js, not the garage values.
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const RIVAL_MAX = clampN(FILE_CAR.topSpeed, 10, 200) * 0.5;
  const RIVAL_ACCEL = 4 + clampN(FILE_CAR.acceleration, 1, 10) * 2.4;
  const GRAVITY = 10 + num('world.gravity', 1, 10) * 4;
  const SKILL = num('rivals.skill', 1, 10);
  const RIVALS = STUNT ? 0 : Math.round(num('rivals.count', 0, 7));           // the player is alone in a stunt

  const shadowGeo = new THREE.CircleGeometry(1.9, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });

  const cars = [];
  function addCar(opts) {
    const mesh = buildCar(opts.shape, opts.color, opts.stripe, opts.wheel, opts.spoiler);
    if (opts.isPlayer) fitParts(mesh);
    mesh.scale.setScalar(opts.size);
    scene.add(mesh);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.scale.setScalar(opts.size);
    scene.add(shadow);
    const car = { mesh, shadow, css: '#' + new THREE.Color(opts.color).getHexString(), size: opts.size, name: opts.name, isPlayer: !!opts.isPlayer, isAI: !opts.isPlayer,
      x: 0, z: 0, y: 0, vy: 0, h: 0, speed: 0, idx: 0, lat: 0, progress: 0, boost: 0, steerVis: 0,
      finished: false, finishTime: 0, crashes: 0, dead: false, health: HEALTH || 100, dmg: { front: 0, rear: 0, xp: 0, xn: 0 }, dmgCool: 0, steerIn: 0,
      aiLat: 0, aiTimer: 0, aiMax: 0, aiBase: RIVAL_MAX * (0.83 + SKILL * 0.035 + rand() * 0.06) };
    car.aiMax = car.aiBase;
    cars.push(car);
    return car;
  }
  function placeOnGrid(car, slot) {
    const row = Math.floor(slot / 2), side = slot % 2 ? -1 : 1;
    const i = mod(-8 - row * 8, N);
    const off = side * HW * 0.45;
    car.x = px[i] + nx[i] * off; car.z = pz[i] + nz[i] * off;
    car.h = headingAt(i); car.idx = i; car.progress = i - N; car.lat = off;
    car.aiLat = off;
  }
  // All the other racers are supercars, unless rivals.shapes in settings.js gives different shapes.
  const rivalShapes = CAR_CLASS !== 'supercars' ? CAR_CLASSES[CAR_CLASS].slice().reverse()
    : S.rivals.shapes.map((v, i) => (CAR_SHAPES.includes(v) ? v : DEFAULTS.rivals.shapes[i % 7]));
  if (!rivalShapes.length) rivalShapes.push('wedge');
  for (let i = 0; i < RIVALS; i++) {
    const c = S.rivals.colors[i % Math.max(1, S.rivals.colors.length)];
    const car = addCar({ shape: rivalShapes[i % rivalShapes.length], color: validColor(c) ? c : DEFAULTS.rivals.colors[i],
      stripe: '#ffffff', wheel: '#111111', spoiler: true, size: carSize,
      name: String(S.rivals.names[i % Math.max(1, S.rivals.names.length)] || 'Racer ' + (i + 1)) });
    placeOnGrid(car, i);
  }
  const player = addCar({ shape: carShape, color: color('car.color'), stripe: color('car.stripeColor'),
    wheel: color('car.wheelColor'), spoiler: S.car.spoiler, size: carSize, name: String(S.driverName), isPlayer: true });
  placeOnGrid(player, RIVALS);

  // ───────────────────────── Stunts ─────────────────────────
  // In a stunt, the player drives up each ramp and flies through each ring of fire, then goes through the finish gate
  // before the time is over.
  const stunt = STUNT_SPEC ? (function () {
    const sp = STUNT_SPEC, flames = [], anim = [], parts = [];
    const fire = new THREE.MeshBasicMaterial({ color: '#ff6a1a' }), hot = new THREE.MeshBasicMaterial({ color: '#ffd84a' });
    const steel = mat('#3a3d45', { flatShading: false, roughness: 0.5, metalness: 0.6 });
    const orange = mat('#ff7a1a'), white = mat('#f4f4f4'), gold = mat('#ffd23a', { flatShading: false, metalness: 0.7, roughness: 0.3 });
    const I0 = sp.startI, FX = tx[I0], FZ = tz[I0], SX = nx[I0], SZ = nz[I0], H0 = headingAt(I0);
    const P = (d, lat) => [px[I0] + FX * d + SX * lat, pz[I0] + FZ * d + SZ * lat];
    const put = (m, d, lat, y) => { const q = P(d, lat); m.position.set(q[0], y, q[1]); m.rotation.y = H0; scene.add(m); return m; };
    const cone = (d, lat, h) => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.45, h || 1.3, 10), orange); return put(c, d, lat, (h || 1.3) / 2); };
    const line = (d, color, len) => put(new THREE.Mesh(new THREE.BoxGeometry(HW * 2, 0.06, len || 0.7), new THREE.MeshBasicMaterial({ color })), d, 0, 0.04);
    const cross = (prev, pd, d) => prev < d && pd >= d;
    let t = 0;
    const BUILD = {
      ring(q) {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(new THREE.TorusGeometry(q.r, 0.17, 10, 44), fire));
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2, f = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.0, 6), k % 2 ? fire : hot);
          f.position.set(Math.cos(a) * (q.r + 0.45), Math.sin(a) * (q.r + 0.45), 0);
          f.rotation.z = a - Math.PI / 2;
          g.add(f); flames.push(f);
        }
        put(g, q.d, q.lat, q.y);
        if (!q.move) for (const s of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, q.y, 10), steel), q.d, q.lat + s * (q.r + 0.17), q.y / 2);
        const glow = new THREE.PointLight('#ff8a2a', 60, 30);
        put(glow, q.d, q.lat, q.y);
        const now = () => q.lat + (q.move ? q.move * Math.sin(t * 1.3) : 0);
        return { label: 'Rings', hint: '\u{1F3AF} Ramp speed ' + Math.round(q.v * 2), miss: 'You missed a ring of fire.',
          step(dt, pd, ps, mph, prev) {
            if (q.move) { const w = P(q.d, now()); g.position.set(w[0], q.y, w[1]); glow.position.copy(g.position); }
            if (!cross(prev, pd, q.d)) return;
            if (Math.hypot(ps - now(), player.y + 0.7 - q.y) > q.r - 0.75) return 'You missed the ring of fire.';
            this.done = true;
          } };
      },
      gate(q) {
        for (const s of [-1, 1]) { cone(q.d, q.lat + s * q.w / 2, 2.6); const f = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.06), hot); put(f, q.d, q.lat + s * (q.w / 2 - 0.45), 2.9); }
        return { label: 'Gates', hint: '\u{1F3AF} Go between the cones', miss: 'You missed a gate.',
          step(dt, pd, ps, mph, prev) { if (!cross(prev, pd, q.d)) return; if (Math.abs(ps - q.lat) > q.w / 2 - 0.2) return 'You missed a gate.'; this.done = true; } };
      },
      trap(q) {
        line(q.d, '#ff3b3b', 1.2);
        for (const s of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 6, 10), steel), q.d, s * (HW + 1), 3);
        put(new THREE.Mesh(new THREE.BoxGeometry(HW * 2 + 2, 0.8, 0.3), new THREE.MeshBasicMaterial({ color: '#ff3b3b' })), q.d, 0, 6);
        return { label: 'Speed trap', hint: '\u{1F3AF} ' + q.mph + ' mph or more', miss: 'You missed the speed trap.',
          step(dt, pd, ps, mph, prev) { if (!cross(prev, pd, q.d)) return;
            if (mph < q.mph) return 'Too slow: ' + Math.round(mph) + ' mph. You need ' + q.mph + ' mph.'; this.done = true; } };
      },
      box(q) {
        const len = q.d1 - q.d0;
        put(new THREE.Mesh(new THREE.BoxGeometry(HW * 2, 0.05, len), new THREE.MeshBasicMaterial({ color: '#35e06a', transparent: true, opacity: 0.6 })), (q.d0 + q.d1) / 2, 0, 0.04);
        line(q.d0, '#ffffff', 0.4); line(q.d1, '#ffffff', 0.4);
        for (const s of [-1, 1]) { cone(q.d0, s * HW); cone(q.d1, s * HW); }
        return { label: 'Stop', hint: '\u{1F6D1} Stop in the green box', miss: 'You did not stop in the box.', stop: true,
          step(dt, pd) {
            if (pd > q.d1 + 2.5) return 'You went past the stop box.';
            if (pd >= q.d0 + 1 && pd <= q.d1 - 1 && Math.abs(player.speed) < 0.6 && player.y <= 0.01) this.done = true;
          } };
      },
      long(q) {
        line(q.d, '#ffffff', 0.8);
        for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3, 0.15), white); put(f, q.d, s * HW, 1.5); }
        let air = false;
        return { label: 'Long jump', hint: '\u{1F3AF} Go as fast as you can', miss: 'You did not jump.',
          step(dt, pd) {
            if (pd > q.e - 2 && player.y > 0.4) air = true;
            if (air && player.y <= 0.01) { if (pd < q.d) return 'The jump was too short. Go faster.'; this.done = true; }
            if (!air && pd > q.e + 10) return 'You did not jump.';
          } };
      },
      barrier(q) {
        const m = put(new THREE.Mesh(new THREE.BoxGeometry(HW * 2 + 2, q.h, 0.5), mat('#e33')), q.d, 0, q.h / 2);
        put(new THREE.Mesh(new THREE.BoxGeometry(HW * 2 + 2, 0.18, 0.54), white), q.d, 0, q.h * 0.6);
        return { label: 'Barriers', hint: '⤴ Push SPACE to hop', miss: 'You missed a barrier.',
          step(dt, pd, ps, mph, prev) { if (!cross(prev, pd, q.d - 1.5)) return;
            if (player.y < q.h - 0.15) { sound.crash(1); player.speed = 0; return 'You hit the barrier. Push SPACE before it.'; } this.done = true; m.material = mat('#3c6'); } };
      },
      cars(q) {
        const colors = ['#2a7fff', '#ffd23a', '#3cc86a', '#b04cff', '#ff7a1a', '#eeeeee'];
        for (let d = q.d0 + 1.2, k = 0; d < q.d1; d += 2.6, k++) {
          const g = new THREE.Group(), c = mat(colors[k % 6], { flatShading: false, roughness: 0.35, metalness: 0.4 });
          const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 1.8), c); body.position.y = 0.55; g.add(body);
          const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 1.6), mat('#223', { flatShading: false, roughness: 0.2 })); cab.position.y = 1.1; g.add(cab);
          for (const a of [-1.4, 1.4]) for (const b of [-0.9, 0.9]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.25, 12), mat('#111')); w.rotation.x = Math.PI / 2; w.position.set(a, 0.34, b); g.add(w); }
          put(g, d, 0, 0);
        }
        return { label: 'Car jump', hint: '\u{1F3AF} Ramp speed 52 or more', miss: 'You did not jump over the cars.',
          step(dt, pd, ps) {
            if (pd >= q.d0 && pd <= q.d1 && Math.abs(ps) < 3.2 && player.y < 1.15) { sound.crash(1); player.speed = 0; return 'You hit the parked cars. Go faster on the ramp.'; }
            if (pd > q.d1) this.done = true;
          } };
      },
      drift(q) {
        let acc = 0;
        return { label: 'Drift', hint: '\u{1F4A8} Hold X and steer in the bend', miss: 'Not enough drift. Hold X and steer in the bend.',
          get count() { return Math.min(q.secs, acc).toFixed(1) + '/' + q.secs + ' s'; },
          step(dt) { if (keys.drift && player.slip > 0.12 && player.y <= 0.01) acc += dt; if (acc >= q.secs) this.done = true; } };
      },
      coin(q) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.14, 20), gold);
        m.rotation.z = Math.PI / 2; put(m, q.d, q.lat, q.y);
        return { label: 'Coins', hint: '\u{1FA99} Collect all the coins', miss: 'You missed a coin.',
          step(dt, pd, ps) { m.rotation.y += dt * 4;
            if (Math.hypot(pd - q.d, ps - q.lat, player.y + 0.7 - q.y) < 2.3) { this.done = true; m.visible = false; } } };
      },
      wall(q) {
        const cubes = [], colors = ['#c9853a', '#b06f2c', '#d99a4e'];
        for (let r = 0; r < 3; r++) for (let x = -HW + 0.6; x <= HW - 0.5; x += 1.25) {
          const c = put(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), mat(colors[(r + Math.round(x)) & 1 ? 0 : (r ? 1 : 2)])), q.d, x, 0.6 + r * 1.2);
          cubes.push(c);
        }
        return { label: 'Walls', hint: '\u{1F4A5} Hit the wall at ' + q.mph + ' mph', miss: 'You missed a wall.',
          step(dt, pd, ps, mph, prev) { if (!cross(prev, pd, q.d - 2)) return;
            if (mph < q.mph) { sound.crash(1); player.speed = 0; return 'Too slow to smash the wall: ' + Math.round(mph) + ' mph. You need ' + q.mph + ' mph.'; }
            this.done = true; sound.crash(1); player.speed *= 0.85;
            for (const c of cubes) anim.push({ m: c, vx: FX * (8 + rand() * 14) + SX * (rand() - 0.5) * 12, vy: 4 + rand() * 9, vz: FZ * (8 + rand() * 14) + SZ * (rand() - 0.5) * 12, life: 2.2 });
          } };
      },
      reverse() {
        return { label: '', hint: '⬇ Hold the brake key', free: true,
          step() { if (player.speed > 1.5) return 'Drive backwards only. Hold the brake key.'; } };
      },
      donut(q) {
        const m = new THREE.Mesh(new THREE.RingGeometry(q.R - 0.5, q.R, 48), new THREE.MeshBasicMaterial({ color: '#ffd84a', side: THREE.DoubleSide }));
        m.rotation.x = -Math.PI / 2; const w = P(q.d, 0); m.position.set(w[0], 0.05, w[1]); scene.add(m);
        let acc = 0, last = null;
        return { label: 'Turns', hint: '\u{1F369} Spin in the circle', miss: 'You did not complete the turns in the circle.',
          get count() { return Math.min(q.turns, acc / (2 * Math.PI)).toFixed(1) + '/' + q.turns; },
          step(dt, pd, ps) {
            if (Math.hypot(pd - q.d, ps) < q.R && last !== null) acc += Math.abs(angleDiff(player.h, last));
            last = player.h;
            if (acc >= q.turns * 2 * Math.PI) { this.done = true; m.material.color.set('#35e06a'); }
          } };
      },
      lane(q) {
        for (let d = q.d0; d <= q.d1; d += 9) for (const s of [-1, 1]) cone(d, q.lat + s * (q.w / 2 + 0.45), 1.1);
        line(q.d0, '#ffd84a', 0.4); line(q.d1, '#ffd84a', 0.4);
        return { label: 'Lane', hint: '\u{1F3AF} Stay between the cones, ' + q.mph + ' mph or more', miss: 'You did not complete the lane.',
          step(dt, pd, ps, mph) {
            if (pd >= q.d0 && pd <= q.d1) {
              if (Math.abs(ps - q.lat) > q.w / 2) return 'You left the narrow lane.';
              if (pd > q.d0 + 25 && mph < q.mph) return 'Too slow in the lane: ' + Math.round(mph) + ' mph. You need ' + q.mph + ' mph.';
            }
            if (pd > q.d1) this.done = true;
          } };
      },
      bend(q) {
        for (const i of [q.i0, q.i1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(HW * 2, 0.06, 0.8), new THREE.MeshBasicMaterial({ color: '#ffd84a' })); m.position.set(px[i], 0.04, pz[i]); m.rotation.y = headingAt(i); scene.add(m); }
        let base = null;
        return { label: 'Bend', hint: '\u{1F3AF} ' + q.mph + ' mph or more. Do not touch the wall', miss: 'You did not complete the bend.',
          step(dt, pd, ps, mph) {
            const pr = player.progress;
            if (pr >= q.i0 && pr <= q.i1) {
              if (base === null) base = player.wallHits || 0;
              if ((player.wallHits || 0) > base) return 'You touched the tyre wall.';
              if (pr > q.i0 + 6 && mph < q.mph) return 'Too slow in the bend: ' + Math.round(mph) + ' mph. You need ' + q.mph + ' mph.';
            }
            if (pr > q.i1) this.done = true;
          } };
      },
    };
    for (const q of sp.parts) { const p = BUILD[q.t](q); p.done = false; p.q = q; parts.push(p); }
    const stopPart = parts.find((p) => p.stop);
    // The finish gate.
    if (!stopPart) {
      const i = mod(sp.finishI, N), gate = new THREE.Group(), w = HW * 2 + 3;
      const flag = canvasTexture(256, 32, (c) => { for (let a = 0; a < 16; a++) for (let b = 0; b < 2; b++) { c.fillStyle = (a + b) % 2 ? '#111' : '#fff'; c.fillRect(a * 16, b * 16, 16, 16); } });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, 0.3), new THREE.MeshBasicMaterial({ map: flag }));
      bar.position.y = 7.5;
      gate.add(bar);
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 8, 10), steel); p.position.set(s * w / 2, 4, 0); gate.add(p); }
      gate.position.set(px[i], 0, pz[i]);
      gate.rotation.y = headingAt(i);
      scene.add(gate);
    }
    // The start position of the player. In the Reverse Run, the car points away from the finish gate.
    {
      const i = sp.startI, back = sp.parts.some((q) => q.t === 'reverse');
      player.x = px[i]; player.z = pz[i]; player.h = headingAt(i) + (back ? Math.PI : 0); player.vh = player.h;
      player.idx = i; player.progress = i; player.lat = 0;
    }
    let timeLeft = sp.time, over = false, prevPd = 0;
    function end(ok, why) {
      if (over) return;
      over = true;
      state = 'done';
      keys.up = false;
      const first = ok && sp.n > save.stunts;
      if (first) { save.stunts = sp.n; save.tokens += sp.reward; storeSave(); garage.refresh(); }
      sound.finish(ok);
      flash(ok ? '\u{1F525} STUNT COMPLETE!' : '❌ ' + why, 1500);
      $('resultTitle').textContent = ok ? '\u{1F525} ' + sp.name + ' complete!' : '❌ ' + sp.name + ' failed';
      $('resultInfo').textContent = ok ? 'Time left: ' + timeLeft.toFixed(1) + ' s' : why;
      $('resultTokens').textContent = first ? '\u{1FA99} +' + sp.reward + ' race tokens! You have ' + save.tokens + '.'
        : ok ? 'You got the ' + sp.reward + ' tokens for this stunt before. A stunt gives tokens one time.' : 'Complete the stunt to get ' + sp.reward + ' race tokens.';
      $('resultList').textContent = '';
      $('againBtn').textContent = ok ? 'DO IT AGAIN' : 'TRY AGAIN';
      if (ok && sp.n < 20) $('nextStuntBtn').classList.remove('hidden');
      setTimeout(() => { $('results').classList.remove('hidden'); if (ok) confetti(); }, 1500);
    }
    return {
      spec: sp, parts,
      get timeLeft() { return timeLeft; },
      get over() { return over; },
      // The progress, for the display: "Rings 1/2 · Gates 0/3".
      status() {
        const groups = {};
        for (const p of parts) if (p.label) { const g = groups[p.label] || (groups[p.label] = { n: 0, done: 0, count: null }); g.n++; if (p.done) g.done++; if (p.count) g.count = p.count; }
        return Object.keys(groups).map((k) => k + ' ' + (groups[k].count || groups[k].done + '/' + groups[k].n)).join(' · ') || sp.name;
      },
      hint() { const p = parts.find((q) => !q.done); return p ? p.hint : '\u{1F3C1} Go to the finish gate'; },
      update(dt) {
        if (over) return;
        timeLeft -= dt; t += dt;
        if (timeLeft <= 0) return end(false, 'The time is over.');
        const pd = (player.x - px[I0]) * FX + (player.z - pz[I0]) * FZ, ps = (player.x - px[I0]) * SX + (player.z - pz[I0]) * SZ;
        const mph = Math.abs(player.speed) * 2;
        for (const p of parts) {
          if (p.done) continue;
          const was = p.done, why = p.step(dt, pd, ps, mph, prevPd);
          if (why) return end(false, why);
          if (p.done && !was && !p.stop) { sound.coin(); flash('✔ ' + (p.label || ''), 600); }
        }
        prevPd = pd;
        const miss = parts.find((p) => !p.done && !p.free && !p.stop);
        if (stopPart) { if (stopPart.done) end(!miss, miss ? miss.miss : ''); }
        else if (player.progress >= sp.finishI) end(!miss, miss ? miss.miss : '');
      },
      flicker() {
        for (const f of flames) f.scale.set(0.7 + rand() * 0.6, 0.6 + rand() * 0.9, 0.7 + rand() * 0.6);
        for (let k = anim.length - 1; k >= 0; k--) {                           // the boxes of a wall fly away
          const a = anim[k], dt = 1 / 60;
          a.vy -= 30 * dt; a.life -= dt;
          a.m.position.x += a.vx * dt; a.m.position.y = Math.max(0.6, a.m.position.y + a.vy * dt); a.m.position.z += a.vz * dt;
          a.m.rotation.x += 6 * dt; a.m.rotation.z += 4 * dt;
          if (a.life <= 0) { a.m.visible = false; anim.splice(k, 1); }
        }
      },
    };
  })() : null;

  function locate(car) {
    let best = car.idx, bd = Infinity;
    for (let k = -25; k <= 25; k++) {
      const i = mod(car.idx + k, N);
      const dx = car.x - px[i], dz = car.z - pz[i], d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    if (bd > 70 * 70) {
      for (let i = 0; i < N; i++) {
        const dx = car.x - px[i], dz = car.z - pz[i], d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = i; }
      }
    }
    let delta = best - car.idx;
    if (delta > N / 2) delta -= N;
    if (delta < -N / 2) delta += N;
    car.progress += delta;
    car.idx = best;
    car.lat = (car.x - px[best]) * nx[best] + (car.z - pz[best]) * nz[best];
  }
  function resetToTrack(car) {
    car.x = px[car.idx]; car.z = pz[car.idx]; car.h = headingAt(car.idx);
    car.speed = 0; car.y = 0; car.vy = 0; car.lat = 0; car.vh = car.h;
  }

  // ───────────────────────── Sound ─────────────────────────
  const sound = (function () {
    let ctx = null, out = null, osc1 = null, osc2 = null, engineGain = null, engineFilter = null;
    let brakeGain = null, noiseBuf = null, analyser = null;
    const log = {}; // counts each sound, for tests
    const count = (name) => { log[name] = (log[name] || 0) + 1; };
    // [wave, lowest note, range]. The notes are high enough for small laptop and tablet speakers.
    const ENGINES = { normal: ['sawtooth', 75, 180], deep: ['square', 55, 120], buzzy: ['sawtooth', 110, 300], electric: ['triangle', 200, 560] };
    const VOL = 2.4; // the volume of all short sounds
    const eng = ENGINES[pick('sound.engine', Object.keys(ENGINES))];
    const horn = pick('car.horn', ['beep', 'honk', 'laser']);

    function tone(type, f0, f1, dur, vol, delay) {
      if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + (delay || 0);
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      g.gain.setValueAtTime(vol * VOL, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + dur);
    }
    function noise(filterType, freq, dur, vol) {
      if (!ctx) return;
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
      src.buffer = noiseBuf;
      f.type = filterType; f.frequency.value = freq;
      g.gain.setValueAtTime(vol * VOL, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f).connect(g).connect(out);
      src.start(t); src.stop(t + dur);
    }
    return {
      log,
      get running() { return !!ctx && ctx.state === 'running'; },
      get clock() { return ctx ? ctx.currentTime : -1; },
      get status() { return ctx ? ctx.state : (S.sound.on ? 'not started' : 'off in settings'); },
      // Some browsers stop the sound until the player presses a key or clicks. This starts it again.
      wake() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
      // The loudest point of the sound at this moment (0 = silence). For tests.
      level() {
        if (!analyser) return 0;
        const d = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(d);
        let m = 0;
        for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
        return m;
      },
      // A big air horn for the countdown: three notes together. The GO horn is higher and longer.
      startHorn(go) {
        count('startHorn');
        if (!ctx) return;
        const t = ctx.currentTime, dur = go ? 1.1 : 0.45, base = go ? 440 : 220;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5, t + 0.03);
        g.gain.setValueAtTime(0.5, t + dur - 0.12);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 2600;
        f.connect(g).connect(out);
        for (const ratio of [1, 1.26, 1.5]) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = base * ratio;
          o.connect(f);
          o.start(t); o.stop(t + dur);
        }
      },
      start() {
        if (!S.sound.on || !prefs.sound || ctx) return;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        if (ctx.state === 'suspended') ctx.resume();
        out = ctx.createGain();
        out.gain.value = 1;
        // The compressor lets the sounds be loud without distortion.
        const comp = ctx.createDynamicsCompressor();
        analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        out.connect(comp).connect(analyser).connect(ctx.destination);

        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

        // Engine: two notes together (the second is one octave higher), through a filter that opens with speed.
        engineFilter = ctx.createBiquadFilter();
        engineFilter.type = 'lowpass'; engineFilter.frequency.value = 500;
        engineGain = ctx.createGain();
        engineGain.gain.value = 0;
        osc1 = ctx.createOscillator(); osc1.type = eng[0];
        osc2 = ctx.createOscillator(); osc2.type = eng[0]; osc2.detune.value = 12;
        const g2 = ctx.createGain(); g2.gain.value = 0.4;
        osc1.connect(engineFilter);
        osc2.connect(g2).connect(engineFilter);
        engineFilter.connect(engineGain).connect(out);
        osc1.start(); osc2.start();

        // Brakes: tyre noise that stays on while the player brakes.
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf; src.loop = true;
        const bf = ctx.createBiquadFilter();
        bf.type = 'bandpass'; bf.frequency.value = 2400; bf.Q.value = 4;
        brakeGain = ctx.createGain();
        brakeGain.gain.value = 0;
        src.connect(bf).connect(brakeGain).connect(out);
        src.start();
      },
      // frac = speed / top speed. throttle = the player holds the "go" key.
      engine(frac, on, throttle) {
        if (!ctx) return;
        const t = ctx.currentTime, f = Math.abs(frac);
        const hz = eng[1] + f * eng[2] + (throttle ? eng[2] * 0.12 : 0);
        osc1.frequency.setTargetAtTime(hz, t, 0.08);
        osc2.frequency.setTargetAtTime(hz * 2, t, 0.08);
        engineFilter.frequency.setTargetAtTime(700 + f * 1900 + (throttle ? 700 : 0), t, 0.1);
        engineGain.gain.setTargetAtTime(on ? (throttle ? 0.3 : 0.16) : 0, t, 0.1);
      },
      brake(on, frac) {
        if (!ctx) return;
        brakeGain.gain.setTargetAtTime(on ? 0.2 + 0.35 * Math.min(1, Math.abs(frac)) : 0, ctx.currentTime, 0.05);
        if (on) log.brake = (log.brake || 0) + 1;
      },
      crash(strength) {
        count('crash');
        const v = 0.15 + 0.3 * Math.min(1, strength);
        noise('lowpass', 900, 0.35, v);
        tone('sine', 140, 40, 0.3, v);
      },
      explode() { count('explode'); noise('lowpass', 500, 1.3, 0.7); tone('sine', 110, 25, 1.0, 0.6); tone('sawtooth', 70, 30, 0.6, 0.25); },
      beep(high) { count('beep'); tone('square', high ? 880 : 440, high ? 880 : 440, high ? 0.5 : 0.2, 0.12); },
      coin() { count('coin'); tone('sine', 990, 1480, 0.18, 0.15); },
      boost() { count('boost'); tone('sawtooth', 200, 900, 0.5, 0.1); noise('highpass', 1500, 0.5, 0.06); },
      jump() { count('jump'); tone('sine', 300, 600, 0.2, 0.1); },
      lap() { count('lap'); tone('triangle', 660, 660, 0.15, 0.18); tone('triangle', 990, 990, 0.3, 0.18, 0.15); },
      finish(won) {
        count('finish');
        const notes = won ? [523, 659, 784, 1047, 784, 1047] : [523, 659, 784];
        notes.forEach((f, i) => tone('square', f, f, i === notes.length - 1 ? 0.6 : 0.2, 0.12, i * 0.15));
        noise('highpass', 3000, 0.8, 0.05); // crowd / flag swoosh
      },
      horn() {
        count('horn');
        if (horn === 'honk') { tone('sawtooth', 300, 300, 0.4, 0.12); tone('sawtooth', 372, 372, 0.4, 0.12); }
        else if (horn === 'laser') tone('sine', 1500, 150, 0.35, 0.18);
        else tone('square', 520, 520, 0.25, 0.14);
      },
    };
  })();

  // ───────────────────────── Controls ─────────────────────────
  const keys = { up: false, down: false, left: false, right: false, jump: false, drift: false };
  const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right', Space: 'jump', KeyX: 'drift' };
  window.addEventListener('keydown', (e) => {
    const k = KEYMAP[e.code];
    if (k) { keys[k] = true; e.preventDefault(); }
    if (e.repeat) return;
    if (e.code === 'KeyH') sound.horn();
    if (e.code === 'KeyR' && state === 'race') resetToTrack(player);
    if ((e.code === 'KeyV' || e.code === 'KeyC') && !e.repeat) { prefs.view = prefs.view === 'cockpit' ? 'chase' : 'cockpit'; storePrefs(); if (state === 'race') flash(prefs.view === 'cockpit' ? '\u{1F440} First person' : '\u{1F3A5} Chase view', 700); }
    if (e.code === 'Enter' && state === 'menu' && $('garage').classList.contains('hidden')) startRace('medium');
  });
  window.addEventListener('pointerdown', () => sound.wake());
  window.addEventListener('keydown', () => sound.wake());
  window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    $('touch').classList.remove('hidden');
    document.querySelectorAll('#touch button').forEach((b) => {
      const k = b.dataset.k;
      if (k === 'horn') { b.addEventListener('pointerdown', (e) => { sound.horn(); e.preventDefault(); }); return; }
      const set = (v) => (e) => { keys[k] = v; e.preventDefault(); };
      b.addEventListener('pointerdown', set(true));
      b.addEventListener('pointerup', set(false));
      b.addEventListener('pointercancel', set(false));
      b.addEventListener('pointerleave', set(false));
    });
  }

  // ───────────────────────── Game state ─────────────────────────
  let state = 'menu'; // menu → countdown → race → done
  let countdown = 0, lastCount = 0, raceTime = 0, coinCount = 0, shownLap = 1, crashCool = 0, soundCheck = 0;

  document.title = S.gameName;
  $('title').textContent = S.gameName;
  $('driver').textContent = 'Driver: ' + S.driverName;
  document.querySelectorAll('#startBtn button').forEach((b) => {
    b.addEventListener('click', () => startRace(b.dataset.level));
  });
  $('againBtn').addEventListener('click', () => location.reload());
  // EXIT stops the race and goes back to the start screen. The player gets no race tokens for that race.
  // In a stunt, EXIT goes back to the list of stunts.
  // The SETTINGS menu: the controls, the steering sensitivity, the field of view, and the sound.
  (function () {
    const show = () => {
      $('sSens').value = prefs.sens; $('sFov').value = prefs.fov; $('sSound').checked = prefs.sound; $('sView').checked = prefs.view === 'cockpit';
      $('sSensNum').textContent = Math.round(prefs.sens * 100) + '%'; $('sFovNum').textContent = Math.round(prefs.fov) + '\u00B0';
    };
    $('settingsBtn').addEventListener('click', () => { show(); $('settingsPanel').classList.remove('hidden'); });
    $('settingsDone').addEventListener('click', () => $('settingsPanel').classList.add('hidden'));
    $('sSens').addEventListener('input', (e) => { prefs.sens = +e.target.value; storePrefs(); show(); });
    $('sFov').addEventListener('input', (e) => { prefs.fov = +e.target.value; camera.fov = prefs.fov; camera.updateProjectionMatrix(); storePrefs(); show(); });
    $('sSound').addEventListener('change', (e) => { prefs.sound = e.target.checked; storePrefs(); });
    $('sView').addEventListener('change', (e) => { prefs.view = e.target.checked ? 'cockpit' : 'chase'; storePrefs(); });
    $('settingsReset').addEventListener('click', () => { prefs.sens = 1; prefs.fov = 65; prefs.sound = true; prefs.view = 'chase'; camera.fov = 65; camera.updateProjectionMatrix(); storePrefs(); show(); });
  })();
  const leave = () => { if (STUNT) location.hash = 'stunts'; location.reload(); };
  $('exitBtn').addEventListener('click', leave);
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && state !== 'menu') leave(); });

  // The list of stunts. A stunt gives tokens the first time the player completes it: stunt 1 gives 5, and stunt 20 gives 100.
  (function () {
    const go = (n) => { location.hash = 'stunt=' + n; location.reload(); };
    function draw() {
      $('stuntTokens').textContent = '\u{1FA99} ' + save.tokens + ' race tokens  \u00b7  ' + save.stunts + '/20 stunts complete';
      const grid = $('stuntList');
      grid.textContent = '';
      for (let n = 1; n <= 20; n++) {
        const b = document.createElement('button'), done = n <= save.stunts, open = n <= save.stunts + 1;
        b.className = 'stunt' + (done ? ' done' : '') + (open ? '' : ' locked');
        b.innerHTML = '<b>' + (done ? '\u2714 ' : open ? '\u{1F525} ' : '\u{1F512} ') + n + '</b><span>' + STUNT_NAMES[n - 1] + '</span><em>\u{1FA99} ' + 5 * n + '</em>';
        b.disabled = !open;
        b.addEventListener('click', () => go(n));
        grid.appendChild(b);
      }
    }
    const open = () => { draw(); $('startScreen').classList.add('hidden'); $('stunts').classList.remove('hidden'); };
    $('stuntBtn').addEventListener('click', open);
    $('stuntsDone').addEventListener('click', () => {
      if (STUNT) { location.hash = 'course=' + (courseIndex + 1); location.reload(); return; }
      $('stunts').classList.add('hidden'); $('startScreen').classList.remove('hidden');
    });
    $('nextStuntBtn').addEventListener('click', () => go(STUNT + 1));
    $('stuntMenuBtn').addEventListener('click', () => { location.hash = 'stunts'; location.reload(); });
    $('stuntGo').addEventListener('click', () => startRace('medium'));
    $('stuntBack').addEventListener('click', () => { location.hash = 'stunts'; location.reload(); });
    if (STUNT) {
      // The start screen for a stunt.
      const sp = STUNT_SPEC;
      $('title').textContent = '\u{1F525} ' + STUNT + '. ' + sp.name;
      $('courseLabel').textContent = sp.text + ' Time: ' + sp.time + ' seconds. Reward: \u{1FA99} ' + sp.reward + (STUNT <= save.stunts ? ' (you have it)' : '') + '.';
      for (const id of ['courses', 'garageBtn', 'dealerBtn', 'stuntBtn', 'startBtn', 'levelLabel']) $(id).classList.add('hidden');
      $('stuntStart').classList.remove('hidden');
      $('stuntMenuBtn').classList.remove('hidden');
    } else if (location.hash === '#stunts') open();
  })();

  // Course buttons on the start screen. A different course loads the page again with that course.
  courses.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'course' + (i === courseIndex ? ' on' : '');
    b.textContent = String(c.name);
    b.addEventListener('click', () => {
      if (i === courseIndex) return;
      try { localStorage.setItem('racing.course', String(i + 1)); } catch (e) { /* the address keeps the course */ }
      location.hash = 'course=' + (i + 1);
      location.reload();
    });
    $('courses').appendChild(b);
  });
  if (courses.length < 2) { $('courses').classList.add('hidden'); $('courseLabel').classList.add('hidden'); }

  // Rain and snow: drops around the camera that fall and start again at the top.
  const weather = (function () {
    if (WEATHER !== 'rain' && WEATHER !== 'snow') return { update() {} };
    const rain = WEATHER === 'rain', n = rain ? 1500 : 1300, BOX = 70, TOP = 34;
    const p = new Float32Array(n * (rain ? 6 : 3)), drift = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    const xs = new Float32Array(n), ys = new Float32Array(n), zs = new Float32Array(n);
    for (let i = 0; i < n; i++) { xs[i] = (Math.random() - 0.5) * BOX; ys[i] = Math.random() * TOP; zs[i] = (Math.random() - 0.5) * BOX; drift[i] = Math.random() * 6.28; }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const obj = rain
      ? new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#bcd6ff', transparent: true, opacity: 0.55, fog: false }))
      : new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.28, transparent: true, opacity: 0.95, fog: false }));
    obj.frustumCulled = false;
    scene.add(obj);
    let clock = 0;
    return {
      update() {
        const dt = 1 / 60, fall = rain ? 42 : 5;
        clock += dt;
        for (let i = 0; i < n; i++) {
          ys[i] -= fall * dt;
          if (ys[i] < 0) ys[i] += TOP;
          const sx = rain ? 0 : Math.sin(clock * 1.3 + drift[i]) * 0.6;
          if (rain) { const k = i * 6; p[k] = xs[i]; p[k + 1] = ys[i]; p[k + 2] = zs[i]; p[k + 3] = xs[i] + 0.12; p[k + 4] = ys[i] - 1.1; p[k + 5] = zs[i]; }
          else { const k = i * 3; p[k] = xs[i] + sx; p[k + 1] = ys[i]; p[k + 2] = zs[i]; }
        }
        geo.attributes.position.needsUpdate = true;
        obj.position.set(camera.position.x, Math.max(0, camera.position.y - 12), camera.position.z);
      },
    };
  })();

  // The weather buttons on the start screen. A different weather loads the page again.
  (function () {
    const LIST = [['clear', '☀️ Clear'], ['rain', '\u{1F327}️ Rain'], ['snow', '❄️ Snow'], ['fog', '\u{1F32B}️ Fog']];
    const TEXT = { clear: '', rain: 'Rain: the track is slippery and the brakes are weak.', snow: 'Snow: the cars are slow and they slide.', fog: 'Fog: you cannot see far.' };
    for (const w of LIST) {
      const b = document.createElement('button');
      b.className = 'course' + (w[0] === prefs.weather ? ' on' : '');
      b.textContent = w[1];
      b.addEventListener('click', () => { if (w[0] === prefs.weather) return; prefs.weather = w[0]; storePrefs(); location.reload(); });
      $('weather').appendChild(b);
    }
    const tyres = (WEATHER === 'rain' && has('rain')) || (WEATHER === 'snow' && has('snow'));
    $('weatherInfo').textContent = TEXT[WEATHER] + (tyres ? ' ✔ You have the correct tyres.' : WEATHER === 'rain' || WEATHER === 'snow' ? ' Buy the correct tyres in the parts shop.' : '');
    if (STUNT) for (const id of ['weather', 'weatherInfo', 'shopBtn']) $(id).classList.add('hidden');
  })();

  // The TEST menu (top right of the start screen): select a car and a course, then drive.
  (function () {
    let car = TEST || save.car, course = courseIndex;
    function draw() {
      const cars = $('testCars'), list = $('testCourses');
      cars.textContent = ''; list.textContent = '';
      for (const id of Object.keys(DEALER).concat(Object.keys(TEST_ONLY))) {
        const b = document.createElement('button');
        b.className = 'course' + (id === car ? ' on' : '');
        b.textContent = carInfo(id).name + (save.owned.indexOf(id) >= 0 ? ' \u2714' : '');
        b.addEventListener('click', () => { car = id; draw(); });
        cars.appendChild(b);
      }
      courses.forEach((c, i) => {
        const b = document.createElement('button');
        b.className = 'course' + (i === course ? ' on' : '');
        b.textContent = String(c.name);
        b.addEventListener('click', () => { course = i; draw(); });
        list.appendChild(b);
      });
    }
    $('testBtn').addEventListener('click', () => { draw(); $('startScreen').classList.add('hidden'); $('testPanel').classList.remove('hidden'); });
    $('testBack').addEventListener('click', () => { $('testPanel').classList.add('hidden'); $('startScreen').classList.remove('hidden'); });
    $('testGo').addEventListener('click', () => {
      try { sessionStorage.setItem('racing.test', car); } catch (e) { /* no test */ }
      location.hash = 'course=' + (course + 1);
      location.reload();
    });
    $('testEnd').addEventListener('click', () => { try { sessionStorage.removeItem('racing.test'); } catch (e) {} location.reload(); });
    if (TEST && !STUNT) {
      $('testInfo').textContent = '\u{1F9EA} TEST DRIVE: ' + carInfo(TEST).name + '. Select a level to start. A test gives no tokens.';
      $('testNote').classList.remove('hidden');
      for (const id of ['garageBtn', 'dealerBtn', 'shopBtn', 'stuntBtn']) $(id).classList.add('hidden');
    }
    if (STUNT) $('testBtn').classList.add('hidden');
  })();

  // The PARTS SHOP: accessories for the car. The player buys them with race tokens. They stay on each car.
  const PARTS = [
    { id: 'rain', icon: '\u{1F327}️', name: 'Rain tyres', price: 60, text: 'Full grip in the rain. The track is not slippery for you.' },
    { id: 'snow', icon: '❄️', name: 'Snow tyres', price: 80, text: 'Almost full speed and grip in the snow.' },
    { id: 'brakes', icon: '\u{1F6D1}', name: 'Racing brake pads', price: 50, text: 'The brakes are 35% stronger.' },
    { id: 'turbo', icon: '\u{1F300}', name: 'Turbo', price: 150, text: 'Top speed +8%. Acceleration +25%.' },
    { id: 'engine', icon: '⚙️', name: 'Race engine', price: 300, text: 'Top speed +15%. Acceleration +10%.' },
    { id: 'cage', icon: '\u{1F6E1}️', name: 'Roll cage', price: 100, text: 'A crash removes 40% less health.' },
    { id: 'wing', icon: '\u{1FA81}', name: 'Racing wing', price: 70, text: 'A large wing at the rear. Steering +12%.' },
    { id: 'susp', icon: '\u{1F9F2}', name: 'Sport suspension', price: 90, text: 'Red springs. The car jumps 30% higher.' },
    { id: 'drift', icon: '\u{1F4A8}', name: 'Drift tyres', price: 90, text: 'A drift does not make the car slower.' },
    { id: 'bar', icon: '\u{1F9BE}', name: 'Bull bar', price: 120, text: 'A steel bar at the front. A crash removes 30% less health.' },
    { id: 'lights', icon: '\u{1F4A1}', name: 'Fog lights', price: 40, text: 'You can see much farther in the fog.' },
    { id: 'neon', icon: '\u2728', name: 'Neon lights', price: 50, text: 'Blue light below the car. It only looks good.' },
    { id: 'nitro', icon: '\u{1F680}', name: 'Nitro tank', price: 80, text: 'Each boost pad pushes the car for a longer time.' },
  ];
  const shop = (function () {
    function draw() {
      $('shopTokens').textContent = '\u{1FA99} ' + save.tokens + ' race tokens';
      const grid = $('shopParts');
      grid.textContent = '';
      for (const part of PARTS) {
        const own = has(part.id), d = document.createElement('div');
        d.className = 'dcar' + (own ? ' owned' : '');
        d.innerHTML = '<h3>' + part.icon + ' ' + part.name + '</h3><p>' + part.text + '</p><div class="price">' + (own ? '✔ On your car' : '\u{1FA99} ' + part.price) + '</div>';
        const b = document.createElement('button');
        b.className = 'course' + (own ? '' : ' buy');
        b.textContent = own ? 'YOU HAVE IT' : save.tokens >= part.price ? 'BUY' : 'NOT ENOUGH TOKENS';
        b.disabled = own || save.tokens < part.price;
        b.addEventListener('click', () => buy(part.id));
        d.appendChild(b);
        grid.appendChild(d);
      }
    }
    function buy(id) {
      const part = PARTS.find((q) => q.id === id);
      if (!part || has(id) || save.tokens < part.price) return false;
      save.tokens -= part.price;
      save.acc.push(id);
      storeSave();
      return true;
    }
    $('shopBtn').addEventListener('click', () => { draw(); $('startScreen').classList.add('hidden'); $('shop').classList.remove('hidden'); });
    // The tyres change the weather effect, so the page loads again when the player bought a part.
    let bought = false;
    $('shopParts').addEventListener('click', () => { const n = save.acc.length; setTimeout(() => { if (save.acc.length !== n) bought = true; draw(); }, 0); });
    $('shopDone').addEventListener('click', () => { if (bought) { location.reload(); return; } $('shop').classList.add('hidden'); $('startScreen').classList.remove('hidden'); });
    return { buy, draw };
  })();

  // The garage menu: the player buys upgrades with race tokens and changes the look of the car.
  const garage = (function () {
    const NAMES = { topSpeed: 'Top speed', acceleration: 'Acceleration', brakes: 'Brakes', steering: 'Steering', jumpPower: 'Jump' };
    const hex = (path) => '#' + color(path).getHexString();
    const controls = [];                                  // functions that show the current values in the menu
    const refresh = () => controls.forEach((f) => f());

    function apply() {
      applySaveToCar();
      readCarTraits();
      const shape = playerShape();
      scene.remove(player.mesh);
      player.mesh = fitParts(buildCar(shape, color('car.color'), color('car.stripeColor'), color('car.wheelColor'), S.car.spoiler));
      player.mesh.scale.setScalar(carSize);
      scene.add(player.mesh);
      // All the cars have the same size as the player's car, so that the race is fair.
      for (const c of cars) {
        c.size = carSize;
        c.mesh.scale.setScalar(carSize);
        c.shadow.scale.setScalar(carSize);
      }
      player.css = hex('car.color');
      storeSave();
      refresh();
    }
    function setLook(key, value) { save.look[key] = value; apply(); }
    function buy(key) {
      const cost = upgradeCost(key), top = Math.max(UPGRADES[key][1], BASE_CAR[key]);
      if (S.car[key] >= top || save.tokens < cost) return false;
      save.tokens -= cost;
      save.spent += cost;
      save.upgrades[key] = (save.upgrades[key] || 0) + 1;
      sound.coin();
      apply();
      return true;
    }

    controls.push(() => {
      $('garageTokens').textContent = '\u{1FA99} ' + save.tokens + ' race tokens';
      $('garageBtn').textContent = '\u{1F527} GARAGE  \u00b7  \u{1FA99} ' + save.tokens + ' race tokens';
    });
    Object.keys(UPGRADES).forEach((key) => {
      const row = document.createElement('div');
      row.className = 'stat';
      const text = document.createElement('span'), value = document.createElement('b'), b = document.createElement('button');
      text.textContent = NAMES[key];
      b.className = 'up';
      b.addEventListener('click', () => buy(key));
      row.append(text, value, b);
      $('garageStats').appendChild(row);
      controls.push(() => {
        const top = Math.max(UPGRADES[key][1], BASE_CAR[key]), cost = upgradeCost(key);
        value.textContent = S.car[key];
        if (S.car[key] >= top) { b.textContent = 'MAX'; b.disabled = true; }
        else { b.textContent = '\u2b06 +' + UPGRADES[key][0] + '  \u00b7  ' + cost + ' \u{1FA99}'; b.disabled = save.tokens < cost; }
      });
    });
    const size = $('gSize');
    size.addEventListener('input', () => setLook('size', Number(size.value)));
    $('gColor').addEventListener('input', (e) => setLook('color', e.target.value));
    $('gStripe').addEventListener('input', (e) => setLook('stripeColor', e.target.value));
    $('gSpoiler').addEventListener('change', (e) => setLook('spoiler', e.target.checked));
    controls.push(() => {
      $('gColor').value = hex('car.color'); $('gStripe').value = hex('car.stripeColor');
      $('gSpoiler').checked = !!S.car.spoiler; size.value = S.car.size;
    });

    $('garageBtn').addEventListener('click', () => {
      refresh();
      $('startScreen').classList.add('hidden');
      $('garage').classList.remove('hidden');
    });
    $('garageDone').addEventListener('click', () => {
      $('garage').classList.add('hidden');
      $('startScreen').classList.remove('hidden');
    });
    $('garageReset').addEventListener('click', () => {    // remove all upgrades and give the tokens back
      save.tokens += save.spent;
      save.spent = 0;
      save.upgrades = {};
      save.look = {};
      apply();
    });
    refresh();
    return { buy, refresh, save, apply };
  })();

  // ───────────────────────── Dealership ─────────────────────────
  const dealer = (function () {
    const STATS = [['topSpeed', 'Top speed', 120], ['acceleration', 'Acceleration', 10], ['brakes', 'Brakes', 10], ['steering', 'Steering', 10]];
    const bestText = (car) => {
      if (!car.best) return 'All courses';
      const list = courses.filter((c) => c.cars === car.best).map((c) => c.name);
      return list.length ? list.join(', ') : 'No course';
    };
    // A picture of each car, made with the 3D engine.
    let pictures = null;
    function takePictures() {
      const room = new THREE.Scene();
      room.background = new THREE.Color('#141833');
      room.add(new THREE.HemisphereLight('#ffffff', '#30345a', 1.6));
      const sun2 = new THREE.DirectionalLight('#ffffff', 2.2);
      sun2.position.set(4, 8, 6);
      room.add(sun2);
      const floor = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), new THREE.MeshStandardMaterial({ color: '#2a2f5c', roughness: 0.35, metalness: 0.4 }));
      floor.rotation.x = -Math.PI / 2;
      room.add(floor);
      const cam = new THREE.PerspectiveCamera(32, 360 / 210, 0.1, 100);
      cam.position.set(4.4, 2.0, 4.9);
      cam.lookAt(0, 0.7, 0);
      const old = renderer.getPixelRatio();
      renderer.setPixelRatio(1);
      renderer.setSize(360, 210, false);
      pictures = {};
      for (const id in DEALER) {
        const car = buildCar(DEALER[id].shape, DEALER[id].paint, '#ffffff', '#111111', true);
        car.rotation.y = 0.5;
        room.add(car);
        renderer.render(room, cam);
        pictures[id] = renderer.domElement.toDataURL('image/jpeg', 0.85);
        room.remove(car);
      }
      renderer.setPixelRatio(old);
      renderer.setSize(window.innerWidth, window.innerHeight);
    }
    function buy(id) {
      const car = DEALER[id];
      if (!car || save.owned.includes(id) || save.tokens < car.price) return false;
      save.tokens -= car.price;
      save.owned.push(id);
      sound.coin();
      return select(id);
    }
    function select(id) {
      if (!save.owned.includes(id)) return false;
      save.car = id;
      garage.apply();                                     // builds the car again and saves the game
      draw();
      return true;
    }
    function draw() {
      $('dealerTokens').textContent = '\u{1FA99} ' + save.tokens + ' race tokens';
      const grid = $('dealerCars');
      grid.textContent = '';
      for (const id in DEALER) {
        const car = DEALER[id], owned = save.owned.includes(id), on = save.car === id;
        const card = document.createElement('div');
        card.className = 'dcar' + (on ? ' on' : '') + (owned ? ' owned' : '');
        const img = document.createElement('img');
        img.src = pictures[id]; img.alt = car.name;
        const name = document.createElement('h3');
        name.textContent = car.name;
        const price = document.createElement('div');
        price.className = 'price';
        price.textContent = owned ? 'YOURS' : '\u{1FA99} ' + car.price;
        const text = document.createElement('p');
        text.textContent = car.text;
        card.append(img, name, price, text);
        const stats = Object.assign({}, FILE_CAR, car.stats);
        for (const [key, label, max] of STATS) {
          const row = document.createElement('div');
          row.className = 'bar';
          const l = document.createElement('span'), track = document.createElement('i'), fill = document.createElement('b'), v = document.createElement('em');
          l.textContent = label;
          fill.style.width = Math.min(100, (stats[key] / max) * 100) + '%';
          v.textContent = stats[key];
          track.appendChild(fill);
          row.append(l, track, v);
          card.appendChild(row);
        }
        const best = document.createElement('div');
        best.className = 'best';
        best.textContent = '\u{1F3C6} Best on: ' + bestText(car);
        const b = document.createElement('button');
        b.className = 'course';
        if (on) { b.textContent = '\u2714 SELECTED'; b.disabled = true; }
        else if (owned) { b.textContent = 'DRIVE THIS CAR'; b.addEventListener('click', () => select(id)); }
        else if (save.tokens >= car.price) { b.textContent = 'BUY  \u00b7  ' + car.price + ' \u{1FA99}'; b.classList.add('buy'); b.addEventListener('click', () => buy(id)); }
        else { b.textContent = 'You need ' + (car.price - save.tokens) + ' more \u{1FA99}'; b.disabled = true; }
        card.append(best, b);
        grid.appendChild(card);
      }
    }
    $('dealerBtn').addEventListener('click', () => {
      if (!pictures) takePictures();
      draw();
      $('startScreen').classList.add('hidden');
      $('dealer').classList.remove('hidden');
    });
    $('dealerDone').addEventListener('click', () => {
      $('dealer').classList.add('hidden');
      $('startScreen').classList.remove('hidden');
      garage.refresh();
    });
    return { buy, select, DEALER };
  })();

  // Minimap: a view of the track from above, with a dot for each car.
  const minimap = (function () {
    const el = $('minimap'), size = 170, dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = el.height = size * dpr;
    const g = el.getContext('2d');
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < N; i++) {
      x0 = Math.min(x0, px[i]); x1 = Math.max(x1, px[i]); z0 = Math.min(z0, pz[i]); z1 = Math.max(z1, pz[i]);
    }
    const sc = (size - 30) / Math.max(x1 - x0, z1 - z0);
    // From above, with +z up on the map, +x is to the left. This keeps left and right correct.
    const mx = (x) => size / 2 - (x - (x0 + x1) / 2) * sc;
    const my = (z) => size / 2 - (z - (z0 + z1) / 2) * sc;
    const base = document.createElement('canvas');
    base.width = base.height = size * dpr;
    const b = base.getContext('2d');
    b.scale(dpr, dpr);
    b.beginPath();
    for (let i = 0; i < N; i++) b.lineTo(mx(px[i]), my(pz[i]));
    b.closePath();
    b.lineJoin = 'round';
    b.strokeStyle = '#ffffff'; b.lineWidth = 8; b.stroke();
    b.strokeStyle = '#3a3a3a'; b.lineWidth = 5; b.stroke();
    b.strokeStyle = '#ffd84a'; b.lineWidth = 3;      // the start and finish line
    b.beginPath();
    b.moveTo(mx(px[0] + nx[0] * HW * 2.2), my(pz[0] + nz[0] * HW * 2.2));
    b.lineTo(mx(px[0] - nx[0] * HW * 2.2), my(pz[0] - nz[0] * HW * 2.2));
    b.stroke();
    return {
      mx, my,
      draw() {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, el.width, el.height);
        g.drawImage(base, 0, 0);
        g.scale(dpr, dpr);
        for (const c of cars) {
          const me = c === player;
          if (me) continue;
          g.beginPath(); g.arc(mx(c.x), my(c.z), 3.5, 0, 6.3);
          g.fillStyle = c.css; g.fill();
          g.lineWidth = 1; g.strokeStyle = '#000'; g.stroke();
        }
        // The player: a larger dot with a white ring, drawn last so it is always visible.
        g.beginPath(); g.arc(mx(player.x), my(player.z), 5.5, 0, 6.3);
        g.fillStyle = player.css; g.fill();
        g.lineWidth = 2; g.strokeStyle = '#ffffff'; g.stroke();
      },
    };
  })();

  if (window.SETTINGS_ERROR || !isObj(window.SETTINGS)) {
    const line = typeof window.SETTINGS_ERROR === 'number' && window.SETTINGS_ERROR > 0 ? ' near line ' + window.SETTINGS_ERROR : '';
    showWarn('⚠️ settings.js has a mistake' + line + '. The game uses the normal settings. Look for a missing comma , or a missing quote "');
  } else if (problems.length) {
    showWarn('⚠️ Check these settings: ' + problems.join(', ') + '. The game uses the normal values for them.');
  }
  function showWarn(text) { $('warn').textContent = text; $('warn').classList.remove('hidden'); }

  // The level changes the speed of the other racers. It multiplies the rivals.skill setting.
  const LEVELS = { easy: 0.75, medium: 1, hard: 1.12 };
  let level = 'medium';
  function startRace(chosen) {
    if (state !== 'menu') return;
    level = LEVELS[chosen] ? chosen : 'medium';
    for (const c of cars) c.aiMax = c.aiBase * LEVELS[level];
    sound.start();
    soundCheck = performance.now() + 3000;
    $('startScreen').classList.add('hidden');
    $('hudLeft').classList.remove('hidden');
    $('hudRight').classList.remove('hidden');
    $('minimap').classList.remove('hidden');
    $('exitBtn').classList.remove('hidden');
    if (HEALTH > 0) $('health').classList.remove('hidden');
    state = 'countdown';
    countdown = 3.999;
    lastCount = 0;
  }

  const fmtTime = (t) => Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2) + '.' + Math.floor((t * 10) % 10);
  const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || Math.floor(n / 10) === 1 ? 0 : n % 10]);
  const score = (c) => (c.finished ? 1e9 - c.finishTime : c.progress);
  const ranking = () => cars.slice().sort((a, b) => score(b) - score(a));

  function finishRace(exploded) {
    state = 'done';
    const order = ranking();
    const place = order.indexOf(player) + 1;
    const won = place === 1 && !exploded;
    sound.finish(won);
    if (!exploded) flash(won ? '🏆 YOU WIN!' : '🏁 FINISH!', 1500);
    $('resultTitle').textContent = exploded ? '\u{1F4A5} Your car exploded!' : won ? '🏆 YOU WIN!' : '🏁 Race finished: ' + ordinal(place) + ' place';
    if (won && !TEST) { save.tokens += S.garage.winTokens; storeSave(); garage.refresh(); }
    $('resultTokens').textContent = won
      ? '\u{1FA99} +' + S.garage.winTokens + ' race tokens! You have ' + save.tokens + '. Use them in the garage.'
      : exploded ? 'The health of the car went to zero. The car is new again in the next race.' : 'Win a race to get ' + S.garage.winTokens + ' race tokens.';
    $('resultInfo').textContent = COURSE.name + '  ·  Level ' + level.toUpperCase() + '  ·  Time ' + fmtTime(player.finished ? player.finishTime : raceTime) +
      '  ·  Coins ' + coinCount + '/' + coins.length;
    if (TEST) $('resultTokens').textContent = '\u{1F9EA} This was a test drive. A test gives no race tokens.';
    const list = $('resultList');
    list.textContent = '';
    order.forEach((c) => {
      const li = document.createElement('li');
      li.textContent = c.name;
      if (c.isPlayer) li.className = 'me';
      list.appendChild(li);
    });
    setTimeout(() => {
      $('results').classList.remove('hidden');
      if (won) confetti();
    }, 1500);
  }

  let flashTimer = 0;
  function flash(text, ms) {
    const el = $('center');
    el.textContent = text;
    el.classList.toggle('small', String(text).length > 4);
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { el.textContent = ''; }, ms);
  }
  function confetti() {
    const colors = ['#ffd84a', '#ff7a6b', '#7be07b', '#6bb8ff', '#ff8be0', '#ffffff'];
    for (let i = 0; i < 80; i++) {
      const d = document.createElement('div');
      d.className = 'confetti';
      d.style.left = Math.random() * 100 + 'vw';
      d.style.background = colors[i % colors.length];
      d.style.animationDuration = 2 + Math.random() * 2.5 + 's';
      d.style.animationDelay = Math.random() * 1.5 + 's';
      document.body.appendChild(d);
    }
  }

  // ───────────────────────── Update ─────────────────────────
  function angleDiff(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

  const STEER_IN = 2.9, STEER_BACK = 10;   // how fast the steering turns in and goes back (1 = one full turn of the steering each second)
  function drivePlayer(car, dt) {
    const grounded = car.y <= 0.01;
    const off = grounded && Math.abs(car.lat) > HW + 0.5;
    let max = WORLD_MAX * damageSlow(car) * (car.boost > 0 ? BOOST_TOP : 1);
    if (off) max *= 0.45;
    if (keys.up && car.speed < max) car.speed = Math.min(max, car.speed + ACCEL * (car.boost > 0 ? BOOST_PUSH : 1) * dt);   // the engine cannot push the car above its top speed
    if (keys.down) car.speed -= (car.speed > 0 ? BRAKE : ACCEL * 0.8) * dt;
    if (!keys.up && !keys.down) car.speed -= car.speed * 0.6 * dt;
    if (car.speed > max) car.speed -= Math.min(car.speed - max, (off ? 45 : 14) * dt);
    car.speed = Math.max(car.speed, -WORLD_MAX * 0.3);
    const steer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    const grip = Math.max(-1, Math.min(1, car.speed / 8));
    // The steering becomes stronger as the speed increases, so the car can make the same bend at high speed.
    // The steering wheel turns gradually, as in a real car: a short key press makes a small correction,
    // and a full turn needs approximately half a second. When the key is released, the wheel goes back to the centre faster.
    const back = steer === 0 || Math.sign(steer) !== Math.sign(car.steerIn);
    const rate = (back ? STEER_BACK : STEER_IN * prefs.sens) * dt;
    car.steerIn += Math.max(-rate, Math.min(rate, steer - car.steerIn));
    const quick = 1 + 0.1 * Math.max(0, Math.min(1.5, car.speed / WORLD_MAX));
    // A small steering input gives a gentle turn. Only full steering gives the full turn. This prevents oversteer.
    const steerOut = Math.sign(car.steerIn) * Math.pow(Math.abs(car.steerIn), 1.35) * 1.05;
    // DRIFT: while the player holds the drift key in a bend, the car turns more quickly and slides to the side.
    const drifting = keys.drift && grounded && car.speed > WORLD_MAX * 0.3 && Math.abs(car.steerIn) > 0.2;
    car.h += steerOut * TURN * (0.6 + 0.4 * prefs.sens) * grip * quick * (drifting ? 1.5 : 1) * (grounded ? 1 : 0.5) * dt;
    // car.vh is the direction in which the car moves. In a drift (and a little on dirt), it stays behind the direction of the nose.
    if (car.vh === undefined) car.vh = car.h;
    car.vh += angleDiff(car.h, car.vh) * Math.min(1, (drifting ? 2.2 : Math.min(DIRT ? 9 : 18, WX.slip)) * dt);
    let slip = angleDiff(car.h, car.vh);
    if (Math.abs(slip) > 0.7) { car.vh = car.h - Math.sign(slip) * 0.7; slip = Math.sign(slip) * 0.7; }
    car.slip = Math.abs(slip);
    if (drifting && !has('drift')) car.speed -= car.speed * 0.1 * car.slip * dt;   // with drift tyres, a drift does not decrease the speed
    car.steerVis = car.steerIn;
    if (keys.jump && grounded && JUMP > 0) { car.vy = 4 + JUMP * 1.6; car.y = 0.02; sound.jump(); }
  }

  function driveAI(car, dt) {
    car.aiTimer -= dt;
    if (car.aiTimer <= 0) { car.aiTimer = 2 + rand() * 3; car.aiLat = (rand() * 2 - 1) * HW * 0.6; }
    const look = mod(car.idx + 10, N), far = mod(car.idx + 28, N);
    const gx = px[look] + nx[look] * car.aiLat, gz = pz[look] + nz[look] * car.aiLat;
    const want = Math.atan2(gx - car.x, gz - car.z);
    const d = angleDiff(want, car.h);
    const turn = 2.6 * dt;
    car.h += Math.max(-turn, Math.min(turn, d));
    car.steerVis += (Math.sign(d) * Math.min(1, Math.abs(d) * 3) - car.steerVis) * Math.min(1, dt * 8);
    const bend = Math.abs(angleDiff(headingAt(far), headingAt(car.idx)));
    const target = car.aiMax * WX.rival * damageSlow(car) * (1 - Math.min(0.3, bend * 0.35)) * (car.finished ? 0.6 : 1);
    const boosted = car.boost > 0;
    if (boosted) { if (car.speed < target * BOOST_TOP) car.speed += RIVAL_ACCEL * BOOST_PUSH * dt; }
    else if (car.speed < target) car.speed += RIVAL_ACCEL * 1.1 * dt;
    else car.speed -= Math.min(car.speed - target, 20 * dt);
  }

  function moveCar(car, dt) {
    const mh = car.isAI || car.vh === undefined ? car.h : car.vh;            // the direction of movement
    car.x += Math.sin(mh) * car.speed * dt;
    car.z += Math.cos(mh) * car.speed * dt;
    if (!car.onRamp && (car.y > 0 || car.vy > 0)) {
      car.vy -= GRAVITY * dt;
      car.y += car.vy * dt;
      if (car.y <= 0) { car.y = 0; car.vy = 0; }
    }
    if (car.boost > 0) car.boost -= dt;
    locate(car);
    // Ramps: the car goes up the ramp, then it flies. More speed gives a longer jump.
    let onRamp = false;
    if (car.speed > 4 && Math.abs(car.lat) < HW + 1.6) {
      for (const r of ramps) {
        const near = mod(car.idx - r.i + 3, N);
        if (near > 20) continue;
        // The exact distance of the car from the start of the ramp, along the track.
        const d = (car.x - px[r.i]) * tx[r.i] + (car.z - pz[r.i]) * tz[r.i];
        if (d < 0 || d >= (r.bump ? r.len / 2 : r.len)) continue;                    // a bump lifts the car only to its top
        const y = r.bump ? r.h * Math.sin((d / r.len) * Math.PI) : (d / r.len) * r.h;
        if (car.y <= y + 0.4) {
          car.y = Math.max(car.y, y); car.vy = 0; onRamp = true;
          car.rampV = r.bump ? 2.4 + car.speed * 0.13 : 3 + car.speed * 0.24;   // a bump gives a small hop, a ramp gives a large jump
          car.rampBig = !r.bump;
          break;
        }
      }
    }
    if (car.onRamp && !onRamp && car.y > 0.3) {
      car.vy = car.rampV; car.jumps = (car.jumps || 0) + 1;
      if (car === player && car.rampBig) sound.jump();
    }
    car.onRamp = onRamp;
    if (BARRIERS) {
      // The tyre wall stops the car, slows it, and turns it back along the track.
      const limit = Math.max(HW * 0.5, WALL - 0.75 - 1.0 * car.size);
      if (Math.abs(car.lat) > limit) {
        const side = Math.sign(car.lat), over = Math.abs(car.lat) - limit, i = car.idx;
        car.x -= nx[i] * side * over; car.z -= nz[i] * side * over;
        car.lat = side * limit;
        const along = car.speed >= 0 ? headingAt(i) : headingAt(i) + Math.PI;
        const turn = angleDiff(along, car.h);
        if (!car.onWall) {
          car.onWall = true;
          car.wallHits = (car.wallHits || 0) + 1;
          const hard = Math.min(1, Math.abs(Math.sin(turn)) * Math.abs(car.speed) / WORLD_MAX * 1.5);
          car.speed *= 1 - 0.45 * hard;
          // The tyre walls are rubber: they slow the car, but they do no damage. Only a crash with a different car does damage.
          if (car === player && crashCool <= 0 && state === 'race') { crashCool = 0.4; sound.crash(hard); }
        }
        car.speed -= car.speed * 0.8 * dt;
        car.h += Math.max(-3.5 * dt, Math.min(3.5 * dt, turn));
      } else if (Math.abs(car.lat) < limit - 0.5) car.onWall = false;
    }
    if (Math.hypot(car.x, car.z) > GROUND_R - 3) resetToTrack(car);
    if (!car.finished && !car.dead && car.progress >= LAPS * N) { car.finished = true; car.finishTime = raceTime; }
  }

  function collide() {
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      if (Math.abs(a.y - b.y) > 2) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.001;
      const min = 1.6 * (a.size + b.size);
      if (d < min) {
        const push = (min - d) / 2, ux = dx / d, uz = dz / d;
        a.x -= ux * push; a.z -= uz * push; b.x += ux * push; b.z += uz * push;
        a.speed *= 0.985; b.speed *= 0.985;
        // Damage: from how fast the two cars come together.
        const closing = ((Math.sin(a.h) * a.speed - Math.sin(b.h) * b.speed) * ux + (Math.cos(a.h) * a.speed - Math.cos(b.h) * b.speed) * uz) / WORLD_MAX;
        if (closing > 0.12 && a.dmgCool <= 0 && b.dmgCool <= 0) {
          a.dmgCool = b.dmgCool = 0.6;
          addDamage(a, hitZone(a, ux, uz), closing * WORLD_MAX * 0.7);
          addDamage(b, hitZone(b, -ux, -uz), closing * WORLD_MAX * 0.7);
          a.speed *= 1 - Math.min(0.3, closing * 0.3); b.speed *= 1 - Math.min(0.3, closing * 0.3);
        }
        if ((a === player || b === player) && crashCool <= 0 && state === 'race') {
          crashCool = 0.5;
          sound.crash(Math.abs(a.speed - b.speed) / 12 + (min - d));
        }
      }
    }
  }

  function playerPickups() {
    // Boost pads work for all cars: the player and the other racers.
    for (const car of cars) {
      if (car.y >= 0.5 || car.boost > 0.6) continue;
      for (const i of pads) {
        let d = Math.abs(car.idx - i);
        d = Math.min(d, N - d);
        if (d <= 3 && Math.abs(car.lat) < HW * 0.6 + 1) {
          car.boost = car === player && has('nitro') ? 2 : 1.2;
          car.boostCount = (car.boostCount || 0) + 1;
          const top = car.isAI ? car.aiMax : WORLD_MAX;
          car.speed = Math.max(car.speed, top * (1 + (BOOST_TOP - 1) * 0.3));
          if (car === player) sound.boost();
          break;
        }
      }
    }
    const reach = 2.4 * Math.max(1, player.size);
    for (const c of coins) {
      if (!c.visible) continue;
      const dx = c.position.x - player.x, dz = c.position.z - player.z;
      if (dx * dx + dz * dz < reach * reach && player.y < 3.5) { c.visible = false; coinCount++; sound.coin(); }
    }
  }

  const DUST = '#' + new THREE.Color(color('track.roadColor')).lerp(new THREE.Color('#ffffff'), 0.25).getHexString();
  function syncMesh(car, dt) {
    car.mesh.position.set(car.x, car.y, car.z);
    car.mesh.rotation.y = car.h;
    const frac = car.speed / WORLD_MAX;
    car.mesh.userData.body.rotation.z = -car.steerVis * 0.07 * Math.min(1, Math.abs(frac));
    // The wheels roll with the speed, and the front wheels turn with the steering.
    for (const w of car.mesh.userData.wheels) {
      w.spin.rotation.x += (car.speed * dt) / (w.r * car.size);
      if (w.front) w.pivot.rotation.y = car.steerVis * 0.45;
    }
    // Smoke comes from a damaged engine. More damage gives more smoke, and the smoke is darker.
    if (car.dmgCool > 0) car.dmgCool -= dt;
    if (car.flames) {
      for (const f of car.flames) { const k = 0.7 + rand() * 0.7; f.scale.set(0.8 + rand() * 0.4, k, 0.8 + rand() * 0.4); f.position.y = f.userData.h + k * 0.3; }
      if (rand() < dt * 14) smoke.puff(car.x + (rand() - 0.5) * 2, car.y + 2 + rand(), car.z + (rand() - 0.5) * 2, 1, car.size * 1.3, '#141414', 1.6);
    }
    const back = -1.5 * car.size, bx = car.x + Math.sin(car.h) * back, bz = car.z + Math.cos(car.h) * back;
    // White tyre smoke in a drift.
    if (!car.isAI && car.slip > 0.22 && car.y <= 0.01 && rand() < dt * 24) smoke.puff(bx + (rand() - 0.5) * 2 * car.size, 0.3, bz + (rand() - 0.5) * 2 * car.size, 0, car.size * 0.6, DIRT ? DUST : '#f2f2f2', 0.6);
    // Dust behind the cars on a dirt track.
    if (DIRT && car.y <= 0.01 && Math.abs(car.speed) > 8 && rand() < dt * (car.isAI ? 2.5 : 6)) smoke.puff(bx, 0.3, bz, 0, car.size * 0.8, DUST, 0.55);
    if (car.dmg.front > 0.3 && rand() < dt * (4 + car.dmg.front * 22)) {
      const d = (car.mesh.userData.dims.frontZ - 0.9 - car.dmg.front * 0.4) * car.size;
      smoke.puff(car.x + Math.sin(car.h) * d, car.y + 0.95 * car.size, car.z + Math.cos(car.h) * d, car.dmg.front, car.size);
    }
    if (car.mesh.userData.flame) car.mesh.userData.flame.scale.setScalar(0.6 + Math.abs(frac) * 0.6 + rand() * 0.2);
    car.shadow.position.set(car.x, 0.1, car.z);
    car.shadow.rotation.y = car.h;
    car.shadow.material.opacity = 0.3;
  }

  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  let camReady = false;
  // FIRST-PERSON VIEW (key V): the inside of the car, with the steering wheel, the screen and the windshield.
  const cockpit = (function () {
    // Each type of car has its own cockpit.
    const BASE = { eye: 1.32, roof: 'closed', dash: '#17181d', trim: '#2b2e36', accent: '#ffd21f', wheel: 'round', screen: 'side', hood: [1.7, 1.5, 0.74], dashW: 1.9 };
    const SPORT = { eye: 1.26, accent: '#e01b1b', hood: [1.75, 1.6, 0.7] };
    const ELECTRIC = { roof: 'glass', dash: '#e4e7eb', trim: '#bfc5ce', accent: '#35c2ff', wheel: 'yoke', screen: 'big', hood: [1.7, 1.15, 0.74] };
    const STYLES = {
      racer: {}, gt: SPORT, wedge: SPORT, speedster: SPORT,
      hyper: { eye: 1.2, dash: '#0e0f12', trim: '#23262d', accent: '#ff7a1a', wheel: 'flat', screen: 'cluster', hood: [1.85, 1.3, 0.66] },
      esedan: ELECTRIC, esuv: Object.assign({}, ELECTRIC, { eye: 1.48, hood: [1.8, 1.3, 0.9] }),
      buggy: { eye: 1.46, roof: 'cage', accent: '#ff7a1a', hood: [1.1, 0.9, 0.82], wheels: [1.0, 0.48, 1.55, 0.48] },
      stock: { roof: 'closed', bars: true, gauges: true, hood: [1.85, 1.9, 0.78] },
      formula: { eye: 1.05, roof: 'halo', wheel: 'f1', screen: 'wheel', hood: [0.5, 2.3, 0.6], dashW: 0.95, wheels: [0.98, 0.37, 1.95, 0.36] },
      truck: { eye: 1.62, hood: [1.9, 1.9, 1.0] },
      rocket: { hood: [0.8, 2.2, 0.76], accent: '#35c2ff' },
    };
    const g = new THREE.Group();
    g.visible = false;
    scene.add(g);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const c2 = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
    let wheel = null, built = '', st = BASE, tick = 0, hands = [];
    // The other screens of the electric car. Each one is a picture that does not change.
    const extras = {};
    function extraScreen(kind) {
      if (extras[kind]) return extras[kind];
      return (extras[kind] = canvasTexture(256, 128, (c) => {
        c.fillStyle = '#071019'; c.fillRect(0, 0, 256, 128);
        c.textAlign = 'left'; c.font = 'bold 14px sans-serif';
        if (kind === 'map') {
          c.strokeStyle = '#1e3a52'; c.lineWidth = 2;
          for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 - 20, 128); c.stroke(); c.beginPath(); c.moveTo(0, i * 18); c.lineTo(256, i * 18 + 10); c.stroke(); }
          c.strokeStyle = '#35c2ff'; c.lineWidth = 5; c.beginPath(); c.moveTo(20, 115); c.lineTo(80, 80); c.lineTo(130, 85); c.lineTo(180, 40); c.lineTo(236, 22); c.stroke();
          c.fillStyle = '#ff4a4a'; c.beginPath(); c.arc(236, 22, 7, 0, 6.3); c.fill();
          c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(20, 104); c.lineTo(28, 120); c.lineTo(12, 120); c.fill();
          c.fillText('NAVIGATION', 10, 18);
        } else if (kind === 'battery') {
          c.fillStyle = '#ffffff'; c.fillText('BATTERY', 12, 20);
          c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeRect(14, 34, 190, 44); c.fillRect(206, 46, 8, 20);
          c.fillStyle = '#4fe07a'; c.fillRect(19, 39, 150, 34);
          c.fillStyle = '#ffffff'; c.font = 'bold 26px sans-serif'; c.fillText('82%', 14, 112); c.font = 'bold 14px sans-serif'; c.fillText('Range 246 mi', 100, 108);
        } else if (kind === 'climate') {
          c.fillStyle = '#ffffff'; c.font = 'bold 34px sans-serif'; c.fillText('70\u00B0', 16, 56); c.fillText('70\u00B0', 176, 56);
          c.font = 'bold 14px sans-serif'; c.fillText('AUTO', 108, 44);
          c.fillStyle = '#35c2ff'; for (let i = 0; i < 6; i++) c.fillRect(22 + i * 38, 84, 26, 26);
        } else {
          const sky = c.createLinearGradient(0, 0, 0, 128); sky.addColorStop(0, '#6f9fc8'); sky.addColorStop(0.55, '#b8cfe0'); sky.addColorStop(0.56, '#4b4f57'); sky.addColorStop(1, '#2a2d33');
          c.fillStyle = sky; c.fillRect(0, 0, 256, 128);
          c.strokeStyle = '#f2f2f2'; c.lineWidth = 3; c.setLineDash([10, 10]); c.beginPath(); c.moveTo(128, 72); c.lineTo(128, 128); c.stroke();
          c.fillStyle = '#ff4a4a'; c.beginPath(); c.arc(14, 14, 5, 0, 6.3); c.fill();
        }
      }));
    }
    const UP = new THREE.Vector3(0, 1, 0), hp3 = new THREE.Vector3(), dir3 = new THREE.Vector3();

    function build(shape) {
      built = shape + '|' + S.car.color;
      st = Object.assign({}, BASE, STYLES[shape] || {});
      g.clear();
      const dark = mat(st.dash, { flatShading: false, roughness: 0.7 }), grey = mat(st.trim, { flatShading: false, roughness: 0.5 });
      const black = mat('#17181d', { flatShading: false, roughness: 0.7 }), accent = mat(st.accent, { flatShading: false, roughness: 0.5 });
      const paint = new THREE.MeshPhysicalMaterial({ color: color('car.color'), roughness: 0.3, metalness: 0.5, clearcoat: 1, envMap: carEnvMap(), envMapIntensity: 0.45 });
      const f = new THREE.Group();                                               // the parts that are at the height of the eyes
      f.position.y = st.eye - 1.32;
      g.add(f);
      const box = (w, h, d, x, y, z, m, to) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || dark); q.position.set(x, y, z); (to || f).add(q); return q; };
      // A tube between two points.
      const tube = (x1, y1, z1, x2, y2, z2, r, m) => {
        const p1 = new THREE.Vector3(x1, y1, z1), p2 = new THREE.Vector3(x2, y2, z2), q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, p1.distanceTo(p2), 10), m);
        q.position.copy(p1).add(p2).multiplyScalar(0.5);
        q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
        f.add(q); return q;
      };
      const W = st.dashW;
      box(W, 0.3, 0.5, 0, 0.66, 0.88);                                           // the dashboard, with a round top
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, W, 28).rotateZ(Math.PI / 2), grey);
      top.scale.set(1, 0.42, 1); top.position.set(0, 0.8, 0.9); f.add(top);
      box(W, 0.025, 0.03, 0, 0.93, 0.6, accent);                                 // a line in the colour of the car type
      // The hood (or the nose of a formula car), in the colour of the car.
      const hood = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 20), paint);  // a smooth, round hood
      hood.scale.set(st.hood[0] / 2, 0.11, st.hood[1] * 0.62); hood.position.set(0, st.hood[2] - 0.12, 1.05 + st.hood[1] / 2); g.add(hood);
      if (st.wheels) for (const sx of [-1, 1]) {                                 // the front wheels that the driver can see
        const t = new THREE.Mesh(new THREE.CylinderGeometry(st.wheels[1], st.wheels[1], st.wheels[3], 20).rotateZ(Math.PI / 2), mat('#111214', { flatShading: false, roughness: 0.9 }));
        t.position.set(sx * st.wheels[0], st.wheels[1], st.wheels[2]); g.add(t);
      }
      if (st.roof === 'closed' || st.roof === 'glass') {
        const thin = st.roof === 'glass';
        for (const sx of [-1, 1]) {
          tube(sx * 0.95, 0.86, 1.04, sx * 0.86, 1.8, 0.36, thin ? 0.035 : 0.055, black);                 // the two sides of the windshield
          box(0.1, 0.5, 1.7, sx * 0.97, 0.66, 0);                                // the doors
          box(0.24, 0.14, 0.05, sx * 1.12, 0.98, 0.75, grey).rotation.y = sx * 0.3;   // the side mirrors
          if (st.bars) { tube(sx * 0.86, 0.9, 0.98, sx * 0.8, 1.72, 0.42, 0.04, accent); }   // the roll cage of a stock car
        }
        box(1.95, thin ? 0.04 : 0.1, thin ? 0.12 : 0.5, 0, 1.76, thin ? 0.42 : 0.36, black);              // the top of the windshield
        if (st.bars) tube(-0.8, 1.7, 0.42, 0.8, 1.7, 0.42, 0.04, accent);
        box(0.3, 0.09, 0.04, 0, 1.63, 0.5, grey);                                // the mirror in the centre
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.95), new THREE.MeshBasicMaterial({ color: '#9fd4ff', transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }));
        glass.position.set(0, 1.33, 0.72); glass.rotation.x = 0.62; f.add(glass);
        if (thin) {                                                              // the glass roof of an electric car
          const roof = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.4), new THREE.MeshBasicMaterial({ color: '#16324a', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
          roof.rotation.x = Math.PI / 2; roof.position.set(0, 1.8, -0.3); f.add(roof);
        }
      } else if (st.roof === 'cage') {                                           // a buggy: steel tubes, no glass, no doors
        const steel = mat('#2a2c31', { flatShading: false, roughness: 0.4, metalness: 0.7 });
        for (const sx of [-1, 1]) {
          tube(sx * 0.9, 0.85, 0.98, sx * 0.85, 1.78, 0.4, 0.045, accent);
          tube(sx * 0.85, 1.78, 0.4, sx * 0.85, 1.78, -0.9, 0.045, accent);
          tube(sx * 0.95, 0.62, 0.95, sx * 0.95, 0.62, -0.8, 0.04, steel);
          tube(sx * 0.9, 0.85, 0.98, sx * 0.95, 0.62, 0.3, 0.035, steel);
        }
        tube(-0.85, 1.78, 0.4, 0.85, 1.78, 0.4, 0.045, accent);
      } else if (st.roof === 'halo') {                                           // a formula car: an open cockpit with a halo bar
        for (const sx of [-1, 1]) {
          box(0.12, 0.3, 1.8, sx * 0.52, 0.84, 0.1, paint);                      // the low sides of the cockpit
          box(0.16, 0.09, 0.04, sx * 0.72, 1.12, 0.8, grey);                     // small mirrors
          tube(sx * 0.52, 0.98, 0.8, sx * 0.72, 1.1, 0.8, 0.015, black);
        }
        tube(0, 1.47, 0.94, 0, 1.0, 1.02, 0.03, black);                          // the centre bar of the halo
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 8, 26, Math.PI), black);
        halo.rotation.x = Math.PI / 2; halo.position.set(0, 1.47, 0.38); f.add(halo);
        for (const sx of [-1, 1]) {
          tube(sx * 0.56, 1.47, 0.39, sx * 0.5, 1.36, -0.9, 0.04, black);        // the rear arms of the halo go back to the car body
          tube(sx * 0.52, 0.98, -0.9, sx * 0.5, 1.36, -0.9, 0.05, black);
          const end = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), black); end.position.set(sx * 0.56, 1.47, 0.38); f.add(end);
          for (const dz of [-0.3, 0.3]) {                                         // the wishbones that hold the front wheels
            const p1 = new THREE.Vector3(sx * 0.2, 0.52, 1.95 + dz), p2 = new THREE.Vector3(sx * 0.8, 0.46, 1.95);
            const w = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, p1.distanceTo(p2), 8), black);
            w.position.copy(p1).add(p2).multiplyScalar(0.5); w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.sub(p1).normalize()); g.add(w);
          }
        }
        const base = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), black); base.position.set(0, 1.47, 0.94); f.add(base);
        box(2.0, 0.05, 0.35, 0, 0.32, 3.55, paint, g);                           // the front wing
        for (const sx of [-1, 1]) box(0.05, 0.22, 0.4, sx * 1.0, 0.4, 3.55, black, g);
      }
      if (st.gauges) for (const x of [0.5, 0.74]) {                              // the round dials of a stock car
        const rim = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshBasicMaterial({ color: '#f1f1f1' })); rim.position.set(x, 1.02, 0.6); rim.rotation.y = Math.PI; f.add(rim);
        const face = new THREE.Mesh(new THREE.CircleGeometry(0.085, 20), new THREE.MeshBasicMaterial({ color: '#111' })); face.position.set(x, 1.02, 0.598); face.rotation.y = Math.PI; f.add(face);
        const hand = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.075), new THREE.MeshBasicMaterial({ color: '#ff3b3b', side: THREE.DoubleSide })); hand.position.set(x + 0.02, 1.04, 0.596); hand.rotation.z = 0.7; f.add(hand);
      }
      // The steering wheel. Each type of car has a different wheel.
      const column = new THREE.Group();
      wheel = new THREE.Group();
      column.position.set(0, 0.92, 0.52); column.rotation.x = 0.38;
      const hub = () => wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16).rotateX(Math.PI / 2), grey));
      const wb = (w, h, x, y, m, rz) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), m); q.position.set(x, y, 0); q.rotation.z = rz || 0; wheel.add(q); return q; };
      if (st.wheel === 'yoke') {                                                 // electric car: a yoke
        wb(0.34, 0.06, 0, 0, black); wb(0.06, 0.2, -0.17, 0.03, black); wb(0.06, 0.2, 0.17, 0.03, black); hub();
      } else if (st.wheel === 'f1') {                                            // formula car: a small wheel with buttons and a screen
        wb(0.34, 0.2, 0, 0, black); wb(0.07, 0.24, -0.19, -0.01, grey); wb(0.07, 0.24, 0.19, -0.01, grey);
        ['#ff3b3b', '#35e06a', '#35c2ff', '#ffd21f'].forEach((c, k) => { const q = wb(0.035, 0.035, -0.11 + k * 0.073, -0.065, new THREE.MeshBasicMaterial({ color: c })); q.position.z = -0.018; });
      } else {
        const flat = st.wheel === 'flat';
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.028, 10, 30, flat ? Math.PI * 1.5 : Math.PI * 2), black);
        if (flat) { rim.rotation.z = -Math.PI / 4; wb(0.27, 0.05, 0, -0.134, black); }      // hypercar: a wheel with a flat bottom
        wheel.add(rim);
        for (const a of [0, 2.1, -2.1]) wb(0.035, 0.19, Math.sin(a) * 0.095, -Math.cos(a) * 0.095, grey, a);
        hub();
        const mark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.06), accent); mark.position.y = 0.19; wheel.add(mark);
      }
      // The hands of the driver hold the wheel. The arms go from the hands to the body of the driver.
      hands = [];
      const glove = mat('#c08a5c', { flatShading: false, roughness: 0.75 }),   // light brown hands
      sleeve = mat(color('car.color'), { flatShading: false, roughness: 0.8 });
      const grip = st.wheel === 'yoke' ? [0.17, 0.03] : st.wheel === 'f1' ? [0.19, -0.01] : [0.185, 0.02];
      for (const sx of [-1, 1]) {
        const hand = new THREE.Group();
        const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), glove); palm.scale.set(0.85, 1.3, 0.8); palm.position.z = -0.03; hand.add(palm);
        for (let k = 0; k < 4; k++) {                                            // the fingers go around the wheel
          const fin = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.06, 4, 8).rotateZ(Math.PI / 2), glove); fin.position.set(sx * 0.005, -0.04 + k * 0.027, 0.025); hand.add(fin);
          const kn = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), glove); kn.position.set(sx * 0.03, -0.04 + k * 0.027, -0.012); hand.add(kn);
        }
        const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.05, 4, 8), glove); thumb.position.set(-sx * 0.035, 0.05, -0.02); thumb.rotation.z = sx * 0.5; hand.add(thumb);
        hand.position.set(sx * grip[0], grip[1], 0);
        wheel.add(hand);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1, 14), sleeve);
        column.add(arm);
        hands.push({ arm, x: sx * grip[0], y: grip[1], elbow: new THREE.Vector3(sx * 0.36, -0.5, -0.45) });
      }
      column.add(wheel);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 10).rotateX(Math.PI / 2), black); stem.position.z = 0.15; column.add(stem);
      f.add(column);
      // The screen: it shows the speed, the lap, the position and the health.
      const scr = (w, x, y, z, turn, to, map) => {
        const q = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), new THREE.MeshBasicMaterial({ map: map || tex }));
        q.position.set(x, y, z); q.rotation.y = Math.PI + turn; (to || f).add(q);
        if (!to) box(w + 0.04, w / 2 + 0.04, 0.03, x, y, z + 0.02, grey).rotation.y = turn;
      };
      if (st.screen === 'big') {                                                 // electric car: many screens
        scr(0.24, 0, 1.08, 0.76, 0);                                             // the speed, behind the yoke
        scr(0.44, -0.5, 0.99, 0.68, 0.22, null, extraScreen('map'));            // a large map in the centre
        scr(0.4, -0.5, 0.82, 0.5, 0.22, null, extraScreen('climate'));           // the climate screen below it
        scr(0.34, 0.52, 0.98, 0.7, -0.22, null, extraScreen('battery'));         // the battery screen at the other side
        scr(0.24, 0, 1.64, 0.47, 0, null, extraScreen('camera'));                 // a camera screen in place of the mirror
        for (const sx of [-1, 1]) scr(0.2, sx * 0.86, 1.08, 0.86, sx * -0.5, null, extraScreen('camera'));   // camera screens in place of the side mirrors
      }
      else if (st.screen === 'cluster') scr(0.4, 0, 1.17, 0.74, 0);              // hypercar: the screen is behind the wheel
      else if (st.screen === 'wheel') scr(0.16, 0, 0.03, -0.02, 0, wheel);       // formula car: the screen is on the wheel
      else scr(0.46, -0.52, 1.03, 0.66, 0.25);
    }

    return {
      get on() { return prefs.view === 'cockpit' && !player.dead && state !== 'menu'; },
      get eye() { return st.eye; },
      get style() { return built; },
      update() {
        const on = this.on;
        g.visible = on;
        player.mesh.visible = !on;
        if (!on) return;
        if (built !== playerShape() + '|' + S.car.color) build(playerShape());
        g.position.set(player.x, player.y, player.z);
        g.rotation.y = player.h;
        g.scale.setScalar(player.size);
        const a = -(player.steerVis || 0) * (st.wheel === 'f1' || st.wheel === 'yoke' ? 1.15 : 1.6);
        wheel.rotation.z = a;
        for (const h of hands) {                                                 // each arm goes from the elbow to the hand
          hp3.set(h.x * Math.cos(a) - h.y * Math.sin(a), h.x * Math.sin(a) + h.y * Math.cos(a), -0.05);
          dir3.copy(hp3).sub(h.elbow);
          const len = dir3.length();
          h.arm.position.copy(h.elbow).addScaledVector(dir3, 0.5);
          h.arm.scale.set(1, len, 1);
          h.arm.quaternion.setFromUnitVectors(UP, dir3.normalize());
        }
        if (tick++ % 6) return;
        c2.fillStyle = '#06121c'; c2.fillRect(0, 0, 256, 128);
        c2.fillStyle = st.accent === '#ffd21f' ? '#35e0ff' : st.accent; c2.font = 'bold 54px sans-serif'; c2.textAlign = 'center';
        c2.fillText(Math.round(Math.abs(player.speed) * 2) + '', 100, 60);
        c2.font = 'bold 18px sans-serif'; c2.fillText('mph', 185, 58);
        c2.fillStyle = '#ffffff'; c2.font = 'bold 15px sans-serif';
        c2.fillText(($('lap').textContent + '  ' + $('place').textContent).replace(/[^\x20-\x7E]/g, '').trim().slice(0, 30), 128, 88);
        const hp = Math.max(0, Math.min(1, player.health / (HEALTH || 100)));
        c2.fillStyle = '#243240'; c2.fillRect(28, 100, 200, 14);
        c2.fillStyle = hp > 0.6 ? '#4fe07a' : hp > 0.3 ? '#ffd84a' : '#ff4a4a'; c2.fillRect(28, 100, 200 * hp, 14);
        tex.needsUpdate = true;
      },
    };
  })();

  function updateCamera(dt) {
    cockpit.update();
    if (cockpit.on) {
      // The eyes of the driver.
      const s = player.size, fx = Math.sin(player.h), fz = Math.cos(player.h), frac = Math.max(0, Math.min(1, player.speed / WORLD_MAX));
      camera.position.set(player.x - fx * 0.12 * s, player.y + cockpit.eye * s, player.z - fz * 0.12 * s);
      if (shake > 0) { camera.position.y += (rand() - 0.5) * shake * 0.3; shake = Math.max(0, shake - dt * 1.1); }
      camLook.set(player.x + fx * 12, player.y + (cockpit.eye - 0.12) * s, player.z + fz * 12);
      camera.lookAt(camLook);
      camPos.copy(camera.position); camReady = false;
      camera.near = 0.2;
      camera.fov += (prefs.fov + 8 + frac * 5 - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
      return;
    }
    camera.near = 0.5;
    // The camera looks along the direction of movement, so in a drift the player sees the car at an angle.
    const ch = player.isAI || player.vh === undefined ? player.h : player.vh;
    const fx = Math.sin(ch), fz = Math.cos(ch);
    const frac = Math.max(0, Math.min(1, player.speed / WORLD_MAX));
    const dist = (9 + frac * 2.5) * Math.max(0.8, player.size);
    const height = 4.6 * Math.max(0.8, player.size);
    const tx2 = player.x - fx * dist, tz2 = player.z - fz * dist;
    if (!camReady) { camPos.set(tx2, height, tz2); camReady = true; }
    // The camera follows the car more tightly at high speed, so the car does not swing to the side of the view.
    const k = 1 - Math.exp(-(5 + 4 * Math.min(1.5, Math.max(0, player.speed / WORLD_MAX))) * dt);
    camPos.x += (tx2 - camPos.x) * k;
    camPos.z += (tz2 - camPos.z) * k;
    camPos.y += (height + player.y * 0.5 - camPos.y) * k;
    camLook.set(player.x + fx * 5, 1.5 + player.y * 0.7, player.z + fz * 5);
    camera.position.copy(camPos);
    if (shake > 0) {
      camera.position.x += (rand() - 0.5) * shake * 1.2; camera.position.y += (rand() - 0.5) * shake * 0.9;
      shake = Math.max(0, shake - dt * 1.1);
    }
    camera.lookAt(camLook);
    const fov = prefs.fov + (player.boost > 0 ? 3 : 0) + frac * 5;
    camera.fov += (fov - camera.fov) * k;
    camera.updateProjectionMatrix();
  }

  function updateHud() {
    const lap = Math.max(1, Math.min(LAPS, Math.floor(player.progress / N) + 1));
    $('lap').textContent = '🏁 Lap ' + lap + '/' + LAPS;
    $('place').textContent = '🏅 ' + ordinal(ranking().indexOf(player) + 1) + ' of ' + cars.length;
    $('time').textContent = '⏱ ' + fmtTime(player.finished ? player.finishTime : raceTime);
    $('speed').textContent = Math.round(Math.abs(player.speed) * 2) + (player.boost > 0 ? ' 🔥' : '');
    $('coins').textContent = '🪙 ' + coinCount + '/' + coins.length;
    const hurt = Math.round(totalDamage(player) * 100);
    $('damage').textContent = hurt ? '🔧 Damage ' + hurt + '%' : '';
    const hp = Math.max(0, Math.round((player.health / (HEALTH || 100)) * 100));
    $('healthFill').style.width = hp + '%';
    $('healthFill').style.background = hp > 60 ? '#4fe07a' : hp > 30 ? '#ffd84a' : '#ff4a4a';
    $('healthNum').textContent = Math.ceil(player.health);
    if (stunt) {
      $('lap').textContent = '\u{1F525} ' + STUNT + '. ' + STUNT_SPEC.name;
      $('place').textContent = stunt.status();
      $('time').textContent = '\u23F1 ' + Math.max(0, stunt.timeLeft).toFixed(1) + ' s';
      $('coins').textContent = stunt.hint();
    }
  }

  function update(dt) {
    if (state === 'countdown') {
      countdown -= dt;
      const n = Math.floor(countdown);
      if (n !== lastCount) {
        lastCount = n;
        if (n >= 1) { flash(n, 1200); sound.startHorn(false); setStartLamps(n === 3 ? 2 : n === 2 ? 4 : 5, '#ff1a1a'); }
        else {
          flash('GO!', 900); sound.startHorn(true); state = 'race';
          setStartLamps(5, '#27e04a');
          setTimeout(() => setStartLamps(0), 2500);
        }
      }
    }
    if (state === 'race' || state === 'done') {
      raceTime += dt;
      for (const car of cars) {
        if (car.dead) car.speed -= car.speed * 2.5 * dt;                    // an exploded car rolls to a stop
        else if (car.isAI) driveAI(car, dt); else drivePlayer(car, dt);
        moveCar(car, dt);
      }
      collide();
      playerPickups();
      if (stunt && state === 'race') stunt.update(dt);
      if (state === 'race' && player.finished) { player.isAI = true; finishRace(); }
      else if (state === 'race') {
        const lapNow = Math.floor(player.progress / N) + 1;
        if (lapNow > shownLap) {
          shownLap = lapNow;
          if (lapNow > 1) { flash(lapNow === LAPS ? '🏁 FINAL LAP!' : 'LAP ' + lapNow, 1500); sound.lap(); }
        }
      }
    }
    for (const c of coins) c.rotation.y += dt * 3;
    for (const car of cars) syncMesh(car, dt);
    smoke.update(dt);
    debris.update(dt);
    if (stunt) stunt.flicker();
    weather.update();
    const driving = state === 'race' && !player.isAI;
    sound.engine(player.speed / WORLD_MAX, state === 'race' || state === 'countdown', driving && keys.up);
    sound.brake(driving && player.y <= 0.01 && ((keys.down && player.speed > 5) || player.slip > 0.25), player.speed / WORLD_MAX);
    if (crashCool > 0) crashCool -= dt;
    // If the sound clock does not move 3 seconds after the start, the browser cannot open the sound output. Tell the player.
    if (soundCheck && performance.now() > soundCheck) {
      soundCheck = 0;
      if (S.sound.on && sound.clock >= 0 && sound.clock < 1) {
        showWarn('🔇 The browser cannot play sound on this computer at this time. Close the browser fully and open it again. If there is still no sound, restart the computer.');
      }
    }
    updateCamera(dt);
    if (state !== 'menu') { updateHud(); minimap.draw(); }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // For testing only.
  window.__game = { cockpit, renderNow() { updateCamera(1 / 60); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.8); }, prefs, shop, WX, WEATHER, save, stunt, px, pz, tx, tz, nx, nz, debris, explode, dealer, ramps, shot(car, dx, dy, dz) { camera.position.set(car.x + dx, car.y + dy, car.z + dz); camera.lookAt(car.x, car.y + 0.6, car.z); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.8); }, smoke, addDamage, totalDamage, get crowdSize() { return crowdSize; }, garage, minimap, courses, courseIndex, sound, cars, player, keys, S, problems, camera, get WORLD_MAX() { return WORLD_MAX; }, get traits() { return { carSize, WORLD_MAX, ACCEL, BRAKE, TURN, JUMP }; }, get state() { return state; }, step: update };
})();
