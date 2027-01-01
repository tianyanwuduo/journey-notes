// These functions run in the browser via CDP, before and after the production bundle loads.
export function observe(profileFrame, capture) {
  const probe = window.probe = { frames: {}, scene: null };
  if (capture) {
    probe.captures = {};
    probe.capture = name => { probe.captureNext = name; };
  }
  const tools = window.__THREE_DEVTOOLS__ = new EventTarget();
  tools.addEventListener('observe', ({ detail }) => {
    if (detail.isWebGLRenderer) {
      const gl = detail.getContext();
      gl.canvas.addEventListener('webglcontextlost', () => console.error('WebGL context lost'));
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      console.info('WebGL2', debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL), 'samples', gl.getParameter(gl.SAMPLES));
    }
    if (!detail.isScene) return;
    const before = detail.onBeforeRender;
    detail.onBeforeRender = function (renderer, scene, ...rest) {
      const error = renderer.getContext().getError();
      if (error) console.error('before render', scene.name, error, 'at', JSON.stringify(probe.frames));
      before.call(this, renderer, scene, ...rest);
    };
    const after = detail.onAfterRender;
    detail.onAfterRender = function (renderer, scene, camera) {
      after.call(this, renderer, scene, camera);
      const name = scene.name || 'buena_village';
      const gl = renderer.getContext();
      const error = gl.getError();
      if (error || gl.isContextLost()) console.error(name, 'frame', (probe.frames[name] ?? 0) + 1, 'WebGL', error, 'lost', gl.isContextLost());
      if (!renderer.info.render.calls) console.error(name, 'empty frame');
      profileFrame?.(probe, renderer, scene, name);
      probe.frames[name] = (probe.frames[name] ?? 0) + 1;
      probe.scene = scene;
    };
  });
  addEventListener('unhandledrejection', event => console.error('Unhandled rejection:', event.reason));
  // Advance the game by its maximum normal step on each real browser frame.
  const raf = window.requestAnimationFrame.bind(window);
  let time = performance.now();
  window.requestAnimationFrame = callback => raf(() => callback(time += 100));
  probe.tick = () => new Promise(raf);
}

export async function journey(repeatTransitions, portOnly = false) {
  const { probe } = window;
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const obj = name => probe.scene.getObjectByName(name);
  const player = () => obj('root').position;
  const saved = () => JSON.parse(localStorage.getItem('mj.progress'));
  const caption = () => $('.waypoint-caption.is-visible')?.textContent ?? '';
  const prompt = () => $('.waypoint-prompt.is-visible')?.textContent ?? '';
  const has = id => saved().discovered.includes(id);
  const pass = label => console.info('PASS', label);
  function check(ok, label) {
    if (ok) return;
    const p = obj('root')?.position;
    throw Error(`${label} | ${probe.scene.name} @ ${p?.x}, ${p?.z} | ${prompt()} | ${caption()}`);
  }
  function click(selector) {
    const el = $(selector);
    check(el && !el.disabled && !el.closest('[hidden]'), selector);
    el.click();
  }
  const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {
    code, bubbles: true, cancelable: true,
  }));
  function tap(code) {
    key(code, true);
    key(code, false);
  }
  async function frames(n, ...keys) {
    for (const code of keys) key(code, true);
    for (let i = 0; i < n; i++) await probe.tick();
    for (const code of keys) key(code, false);
  }
  async function until(test, label, limit = 120) {
    for (let i = 0; i < limit && !test(); i++) await probe.tick();
    check(test(), label);
  }
  async function arrive(name) {
    await until(() => probe.scene.name === name && !$('.scene-fade, .title-screen, dialog[open]'), `arrive ${name}`, 300);
    await frames(2);
    check(obj('root') && all('.waypoint-prompt').length === 1, 'player / scene UI');
  }
  async function interact(text) {
    check(prompt().includes(text), `missing prompt: ${text}`);
    await frames(1, 'KeyE');
    await frames(1);
  }
  // The village camera faces south. Everywhere else, initial W points north.
  async function walk(x, z, tolerance = 0.48) {
    const south = !!obj('buena-village-terrain');
    for (let i = 0; i < 220; i++) {
      const dx = x - player().x;
      const dz = z - player().z;
      if (Math.hypot(dx, dz) < tolerance) break;
      const keys = [];
      if (Math.abs(dx) > 0.22) keys.push((dx > 0) !== south ? 'KeyD' : 'KeyA');
      if (Math.abs(dz) > 0.22) keys.push((dz > 0) !== south ? 'KeyS' : 'KeyW');
      if (Math.hypot(dx, dz) > 1.4) keys.push('ShiftLeft');
      await frames(1, ...keys);
    }
    await frames(3);
    check(Math.hypot(x - player().x, z - player().z) < tolerance + 0.2, `walk to ${x}, ${z}`);
  }
  function characters(unlocked) {
    check($('.journal-overlay').open && all('.journal-character-tab').length === 4, 'journal tabs');
    for (const tab of all('.journal-character-tab')) {
      tab.click();
      const id = tab.dataset.character;
      const note = $('.journal-character-note p').textContent;
      check(tab.dataset.unlocked === String(unlocked.includes(id)) && tab.ariaSelected === 'true'
        && $('.journal-character-note').dataset.character === id && note && note.includes('Locked') !== unlocked.includes(id), id);
    }
  }
  function totals(footprints, flavors, observations) {
    for (const [name, value] of Object.entries({ footprints, flavors, observations })) {
      check($(`[data-counter="${name}"] b`).textContent === value, `counter: ${name} ${value}`);
    }
  }
  function selectPin(id) {
    if (!$('.map-overlay').open) tap('KeyM');
    const selector = `.map-pin[data-stop-id="${id}"]`;
    click(selector);
    check($('.map-overlay').open && $(selector).getAttribute('aria-pressed') === 'true'
      && $('.map-card-title').textContent.includes($(selector).title)
      && $('.map-card-description').textContent.length > 20, `map card ${id}`);
  }
  async function travel(id, sceneName) {
    const previous = probe.scene;
    selectPin(id);
    click('.map-action-travel');
    await arrive(sceneName);
    check(!previous.children.length && saved().visitedStations.includes(id), `unload / visit ${id}`);
    pass(`travel: ${id}`);
  }

  check(probe.frames['journey-notes-title'], 'new title');
  await arrive('');
  check(saved().version === 1 && saved().visitedStations.join() === 'buena_village', 'new journey');
  tap('KeyJ');
  characters(['rudeus', 'sylphiette']);
  totals('01/25', '00/12', '00/79');
  tap('Escape');
  pass('title → new journey / initial journal');

  if (portOnly) {
    await travel('wind_port', 'wind-port');
    await walk(0.6, -25.5);
    await interact('登船');
    await frames(29, 'KeyW');
    check(!has('wind-port-beacons'), 'no premature gate reward');
    await frames(38, 'KeyW');
    check(has('wind-port-beacons'), 'three gates completed');
    await frames(26, 'KeyA', 'KeyW');
    await until(() => caption().includes('一盏小灯'), 'fish close-up');
    await frames(13);
    check(obj('wind-port-fat-fish') && has('wind-port-fat-fish'), 'lantern encounter');
    probe.capture?.('wind-port-whale');
    await frames(2);
    await interact('下船');
    selectPin('wind_port');
    click('.map-action-memory');
    const page = $('.journal-entry[data-stop-id="wind_port"]').textContent;
    check(page.includes('大肥鱼') && page.includes('三道灯标'), 'port keepsakes');
    totals('02/25', '00/12', '00/79');
    tap('Escape');
    await travel('sharia', 'sharia-winter-dusk');
    await walk(3.8, 7.6);
    await interact('拾起雪地里的回信');
    check(has('snow-letter-picked') && !has('snow-letter-delivered'), 'letter picked');
    await travel('buena_village', '');
    await travel('sharia', 'sharia-winter-dusk');
    await walk(0, -13);
    await walk(-3.4, -15);
    await interact('投递回信');
    check(has('snow-letter-delivered'), 'letter delivered after travel');
    await frames(12);
    probe.capture?.('snow-letter');
    await frames(2);
    selectPin('sharia');
    click('.map-action-memory');
    check($('.journal-entry[data-stop-id="sharia"]').textContent.includes('小铜旗'), 'letter journal');
    totals('03/25', '00/12', '00/79');
    tap('Escape');
    pass('snow letter / travel / delivery / journal');
    await travel('buena_village', '');
    pass('three gates / whale / keepsakes / no counter changes');
    return probe.frames;
  }

  await walk(0, 29);
  await interact('阅读路牌');
  check(caption().includes('village breeze') && has('signpost'), 'signpost');
  pass('signpost');
  await walk(-11.4, 8.1);
  probe.capture?.('village-cottage');
  const door = player().clone();
  await interact('进入村民的家');
  await arrive('south_cottage_interior');
  check(obj('orange-tabby-cat') && has('cottage'), 'cottage');
  pass('enter cottage');
  await walk(-2.25, -0.2, 0.28);
  await interact('抚摸橘猫');
  await frames(4);
  check(caption().includes('purring') && obj('cat-eye').scale.y < 0.3 && obj('cat-tail').rotation.x < -0.5, 'pet cat');
  await walk(0, 2.2);
  check(Math.abs(obj('cat-tail').rotation.x) < 0.1, 'release cat');
  await interact('返回布耶纳村');
  await arrive('');
  check(player().distanceTo(door) < 0.01, 'cottage return position');
  pass('pet cat / return');

  const mira = obj('buena-villager-mira');
  check(obj('buena-villagers').children.length === 5, 'villagers');
  for (let i = 0; i < 4 && !prompt().includes('交谈'); i++) await walk(mira.position.x, mira.position.z);
  await interact('交谈');
  check(caption().includes('Mira') && has('villager-mira'), 'Mira');
  await until(() => !caption(), 'conversation end');
  await frames(13);
  pass('village conversation');
  await walk(-3, 15.1);
  const cart = obj('buena-handcart');
  const parked = cart.position.clone();
  await interact('推动手推车');
  await frames(12, 'KeyW');
  check(!prompt() && cart.position.distanceTo(parked) > 1, 'push cart');
  await frames(1, 'KeyE');
  await frames(2);
  const released = cart.position.clone();
  await walk(24, 22.9);
  check(released.distanceTo(cart.position) < 0.01, 'release cart');
  pass('push and release cart');
  await interact('观察');
  check(obj('adult-spotted-deer') && saved().observed.join() === 'observation-deer-pond' && caption(), 'observe deer');
  pass('observe deer');
  await walk(-14, -8.4);
  check(obj('wayside-inn') && obj('inn-dog') && obj('inn-donkey'), 'inn GLB assets');
  probe.capture?.('village-inn');
  const inn = player().clone();
  await interact('进入旅舍');
  await arrive('north_cottage_interior');
  check(obj('stew-serving-tray'), 'inn');
  const table = obj('stew-serving-tray').parent.position;
  check(player().z - table.z >= 1.43, `inn spawn inside table/bench: z=${player().z}, table=${table.z}`);
  await frames(4, 'KeyW');
  await frames(2);
  check(player().z - table.z >= 1.43, `walked through bench to z=${player().z}`);
  await interact('尝尝炖菜');
  check(caption() && saved().flavors.join() === 'flavor-root-vegetables', 'taste stew');
  await frames(6, 'KeyS');
  await frames(2);
  await interact('返回布耶纳村');
  await arrive('');
  check(player().distanceTo(inn) < 0.01, 'inn return position');
  pass('inn / taste / return');

  tap('KeyJ');
  totals('01/25', '01/12', '01/79');
  characters(['rudeus', 'sylphiette', 'roxy']);
  click('.journal-category-tab[data-category="flavors"]');
  check($('.journal-entry.is-visited[data-category="flavors"]') && all('.journal-recipe li').length === 4, 'recipe');
  click('.journal-category-tab[data-category="observations"]');
  check($('.journal-entry.is-visited[data-category="observations"]') && $('.journal-detail-note').textContent, 'observation');
  click('.journal-category-tab[data-category="footprints"]');
  check($('.journal-entry.is-visited[data-stop-id="buena_village"]'), 'footprints');
  tap('Escape');
  pass('journal / three categories / character tabs and unlocks');

  tap('KeyM');
  check(all('.map-pin').length === 25, '25 pins');
  for (const pin of all('.map-pin')) selectPin(pin.dataset.stopId);
  selectPin('roa');
  click('.map-action-travel');
  await until(() => !$('.map-action-notice').hidden, 'closed station notice');
  selectPin('ars');
  check($('.map-action-notice').hidden, 'old notice not carried into new card');
  check(saved().visitedStations.length === 1, 'preview must not count as arrival');
  pass('25 pins / info cards / closed station');
  await travel('ars', 'ars-royal-capital');

  function city() {
    selectPin('ars');
    click('.map-action-city');
    check($('.city-map-overlay').open, 'open city map');
    return $('[data-city-player-marker]').getAttribute('transform');
  }
  const cityAtSpawn = city();
  await until(() => !$('.map-overlay').open, 'world map closed');
  click('.city-map-close');
  check(obj('ars-grand-stone-plaza') && obj('ars-plaza-fountain') && obj('ars-circular-city-walls'), 'plaza');
  await walk(7, 6);
  probe.capture?.('ars-plaza');
  pass('plaza and fountain');
  await walk(9.8, -19);
  await frames(32, 'KeyW', 'ShiftLeft');
  await frames(3);
  check(player().z >= -28.251 && player().z < -26, `palace wall crossed: z=${player().z}`);
  const wall = player().z;
  await frames(3);
  check(player().z === wall, 'no teleport on wall contact');
  await walk(9.8, -19);
  await walk(7, -19.84, 0.28);
  check(obj('ars-silver-palace-courtyard') && obj('ars-palace-courtyard-nobles').children.length === 4, 'courtyard');
  await interact('品尝亚尔斯下午茶');
  probe.capture?.('ars-tea');
  check(caption() && has('ars-afternoon-tea'), 'afternoon tea');
  await until(() => !caption(), 'end tea');
  pass('silver palace / nobles / afternoon tea');

  for (const point of [[12, 5], [30, 12.4], [37, 15.3], [46, 19.1], [54, 22.4], [64.67, 26.79]]) await walk(...point);
  const show = obj('ars-arena-double-ride');
  await interact('观看演出');
  check(show.visible && $('#app.is-watching-arena') && show.children.filter(child => child.name === 'ars-arena-rider').length === 2, 'arena');
  const horse = obj('saddled-brown-horse');
  const start = horse.position.clone();
  tap('KeyM');
  await frames(3, 'KeyW');
  check(horse.position.equals(start), 'arena paused');
  tap('Escape');
  await frames(18);
  probe.capture?.('ars-arena');
  check(horse.position.distanceTo(start) > 5 && horse.position.y > 1, 'arena movement / jump');
  await until(() => !show.visible, 'complete show');
  check(!$('#app.is-watching-arena') && has('ars-arena-show'), 'end show');
  await frames(2);
  await interact('观看演出');
  check(show.visible, 'replay show');
  await frames(1, 'KeyE');
  await frames(2);
  check(!show.visible && saved().discovered.filter(id => id === 'ars-arena-show').length === 1, 'early exit / deduplication');
  pass('arena / pause / jump / completion / early exit');

  const cityAtArena = city();
  const marker = $('[data-city-player-marker]').transform.baseVal.consolidate().matrix;
  check(cityAtArena !== cityAtSpawn && Math.hypot(marker.e - 790, marker.f - 565) < 3,
    `city marker misplaced: ${cityAtArena}`);
  await until(() => !$('.map-overlay').open, 'world map closed');
  check(all('.city-map-pin').length === 8, 'city landmarks');
  for (const pin of all('.city-map-pin')) {
    pin.click();
    check($('.city-map-card-title').textContent.includes(pin.title), 'city landmark card');
  }
  for (const [filter, count] of [['market', 2], ['workshop', 1], ['all', 8]]) {
    click(`.city-map-filter[data-filter="${filter}"]`);
    check(all('.city-map-pin:not([hidden])').length === count, filter);
  }
  click('.city-map-zoom-in');
  click('.city-map-center-player');
  click('.city-map-pin[data-landmark-id="grand-arena"]');
  click('.city-map-mark-button');
  check(saved().trackedCityLandmark === 'grand-arena', 'mark arena');
  click('.city-map-mark-button');
  click('.city-map-back');
  check($('.map-overlay').open && !saved().trackedCityLandmark, 'unmark / back');
  check(!$('.map-pin.is-tracked'), 'cleared city mark still highlights village');
  selectPin('buena_village');
  check(!$('.map-action-track').disabled, 'cleared tracking button');
  pass('city map / pins / filters / mark / back');

  await travel('wind_port', 'wind-port');
  city();
  await until(() => !$('.map-overlay').open, 'world map closed');
  check($('.city-map-center-player').disabled && $('[data-city-player-marker]').style.display === 'none', 'remote city map');
  click('.city-map-close');
  const boat = obj('wind-port-sailboat');
  await walk(0.6, -25.5);
  probe.capture?.('wind-port-pier');
  await interact('登船');
  await frames(29, 'KeyW');
  check(boat.position.z < -32 && obj('sailboat-wake-and-spray').children.some(p => p.visible), 'sailing / wake');
  const sea = boat.position.clone();
  tap('KeyM');
  await frames(3);
  check(boat.position.equals(sea), 'sailing paused');
  tap('Escape');
  await frames(8, 'KeyW', 'KeyD');
  check(boat.position.x > sea.x + 0.2, 'steer right');
  await interact('下船');
  check(Math.abs(player().z + 25.5) < 0.01 && Math.abs(boat.position.x - 3.55) < 0.01, 'dock');
  selectPin('wind_port');
  click('.map-action-memory');
  check($('.journal-entry[data-stop-id="wind_port"]'), 'map → journal');
  characters(['rudeus', 'sylphiette', 'roxy', 'eris']);
  tap('Escape');
  pass('sailboat / wake / pause / steering / docking / fourth unlock');

  await travel('sharia', 'sharia-winter-dusk');
  const snow = obj('sharia-snowfall');
  const time = snow.material.uniforms.time.value;
  await walk(-0.6, 10.5);
  check(snow.geometry.attributes.position.count === 3500 && snow.material.uniforms.time.value > time, 'snowfall');
  await interact('与艾莉丝交谈');
  check($('#app.is-sharia-closeup') && has('sharia-eris') && caption(), 'snow street dialogue');
  await until(() => !caption(), 'finish conversation');
  await walk(-0.6, 5.75);
  await walk(-4.2, 5.75, 0.33);
  await interact('品尝凯利香料浓汤');
  check(caption().includes('Spiced Soup') && saved().flavors.includes('flavor-kelly-spiced-soup'), 'taste soup');
  await until(() => !$('#app.is-sharia-closeup'), 'closeup end');
  tap('KeyJ');
  click('.journal-category-tab[data-category="flavors"]');
  tap('PageDown');
  tap('PageDown');
  click('.journal-stop[data-stop-id="flavor-kelly-spiced-soup"]');
  check($('.journal-entry.is-visited') && all('.journal-recipe li').length === 4, 'soup recipe');
  tap('Escape');
  pass('snow / dialogue / soup / recipe');

  await travel('ancient_forest_clearing', 'ancient-forest-clearing');
  check(obj('forest-grove') && obj('forest-golden-light') && obj('forest-companion'), 'forest');
  await walk(0, 2.1);
  await interact('交谈');
  const lines = new Set();
  for (let i = 0; i < 190 && $('#app.is-forest-reunion'); i++) {
    check(!has('memory-forest-reunion') && caption(), 'premature memory');
    lines.add(caption());
    await probe.tick();
  }
  check(lines.size === 5 && has('memory-forest-reunion'), 'five lines / memory');
  selectPin('ancient_forest_clearing');
  check($('.map-pin.is-selected.is-lit'), 'lit forest pin');
  click('.map-action-memory');
  check($('.journal-memory:not([hidden])').textContent.includes('古树下的重逢'), 'forest journal');
  tap('Escape');
  pass('forest / five lines / map and journal memory');

  await travel('magic_ruins', 'magic-ruins');
  check(obj('ruins-torches') && obj('ruins-crystals') && obj('ruins-chamber'), 'ruins');
  await frames(14, 'KeyW', 'ShiftLeft');
  check(Math.abs(player().z - 4.55) < 0.01 && obj('ruins-cyan-circle').rotation.y > 0
    && obj('ruins-red-circle').rotation.y < 0, 'rim and circles');
  await interact('观察');
  check(caption() && saved().observed.includes('observation-ruins-circles'), 'observe circles');
  await until(() => !caption(), 'end circles');
  await walk(-3.03, 7.65, 0.33);
  await interact('观察');
  check(caption() && saved().observed.includes('observation-ruins-crystal'), 'observe crystal');
  tap('KeyJ');
  totals('06/25', '02/12', '03/79');
  click('.journal-category-tab[data-category="observations"]');
  tap('PageDown');
  for (const id of ['circles', 'crystal']) {
    click(`.journal-stop[data-stop-id="observation-ruins-${id}"]`);
    check($('.journal-entry.is-visited') && $('.journal-detail-note').textContent.length > 60, id);
  }
  tap('Escape');
  pass('ruins / pit guard / circles and crystal / final counters');

  if (repeatTransitions) {
    for (let i = 0; i < 3; i++) {
      await travel('sharia', 'sharia-winter-dusk');
      await travel('ancient_forest_clearing', 'ancient-forest-clearing');
      await travel('magic_ruins', 'magic-ruins');
      await frames(14, 'KeyW', 'ShiftLeft');
      await interact('观察');
      await until(() => !caption(), 'repeat pit observation');
      check(saved().observed.length === 3, 'repeat observations');
    }
    pass('three extra snow → forest → ruins transitions');
  }

  await travel('buena_village', '');
  tap('Tab');
  click('.settings-title-button');
  await until(() => $('.title-screen') && !$('.scene-fade'), 'back to title');
  click('.title-action-secondary');
  await until(() => !$('.title-screen, .scene-fade'), 'continue');
  await frames(2);
  check(obj('buena-village-terrain'), `continue after revisit landed in ${probe.scene.name}`);
  check(saved().visitedStations.length === 6 && saved().flavors.length === 2 && saved().observed.length === 3, 'save');
  pass('revisit / title / continue');
  return probe.frames;
}
