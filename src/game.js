/* Panel: the screen. Rules and levels live in levels.js. */
(function () {
  'use strict';

  var P = window.PANEL;
  var KEY = 'panel.v1';
  var STEP_MS = 600;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function loadStore() {
    var blank = { stars: [], blind: [], unlocked: 0 };
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return blank;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.stars)) return blank;
      return { stars: data.stars, blind: Array.isArray(data.blind) ? data.blind : [], unlocked: Number(data.unlocked) || 0 };
    } catch (err) { return blank; }
  }
  function saveStore() {
    try { window.localStorage.setItem(KEY, JSON.stringify(store)); } catch (err) { /* private mode: play on without saving */ }
  }

  var store = loadStore();
  var S = { level: 0, placement: {}, selected: null, trips: 0, busy: false, meters: true, sound: true, reveal: -1, now: -1, best: 0, timer: null };

  function level() { return P.LEVELS[S.level]; }
  function movable() { return level().loads.filter(function (l) { return !l.fixed; }); }
  function waiting() { return movable().filter(function (l) { return !S.placement[l.id]; }); }
  function findLoad(id) {
    var hit = null;
    level().loads.forEach(function (l) { if (l.id === id) hit = l; });
    return hit;
  }

  /* "row,col" -> { load, top } for every taken space. */
  function occupancy() {
    var map = {};
    level().loads.forEach(function (load) {
      var spot = P.spotOf(load, S.placement);
      if (!spot) return;
      map[spot.row + ',' + spot.col] = { load: load, top: true };
      if (load.poles === 2) map[(spot.row + 1) + ',' + spot.col] = { load: load, top: false };
    });
    return map;
  }
  function freeAt(map, row, col) { return row >= 0 && row < level().rows && !map[row + ',' + col]; }
  /* Top row where this load can sit if the player taps (row, col), or -1. */
  function anchorFor(load, row, col, map) {
    if (load.poles === 1) return freeAt(map, row, col) ? row : -1;
    if (freeAt(map, row, col) && freeAt(map, row + 1, col)) return row;
    if (freeAt(map, row, col) && freeAt(map, row - 1, col)) return row - 1;
    return -1;
  }

  /* ---------- sound: made only after a tap, and never required ---------- */
  var audio = null;
  function beep(freq, ms, kind) {
    if (!S.sound) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audio) audio = new Ctx();
      if (audio.state === 'suspended' && audio.resume) audio.resume();
      var osc = audio.createOscillator();
      var gain = audio.createGain();
      osc.type = kind || 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.04;
      osc.connect(gain); gain.connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + ms / 1000);
    } catch (err) { /* no sound on this device */ }
  }

  function say(text, tone) {
    var msg = $('msg');
    msg.textContent = text;
    msg.className = 'msg' + (tone ? ' ' + tone : '');
  }

  /* ---------- actions ---------- */
  function startLevel(index) {
    if (S.timer) { window.clearTimeout(S.timer); S.timer = null; }
    S.level = Math.max(0, Math.min(P.LEVELS.length - 1, index));
    S.placement = {};
    S.trips = 0;
    S.busy = false;
    S.reveal = -1;
    S.now = -1;
    S.best = P.solve(level()).best || 0;
    S.selected = movable()[0] ? movable()[0].id : null;
    document.body.classList.remove('tripped');
    say('Pick a circuit, then tap a space. Rows marked A feed leg A. Rows marked B feed leg B.');
    render();
  }

  function changed() { S.reveal = -1; S.now = -1; }

  function selectLoad(id) {
    if (S.busy) return;
    S.selected = id;
    var load = findLoad(id);
    if (load) say(load.name + ': ' + load.amps + ' A' + (load.poles === 2 ? ', 2-pole. It needs two free spaces, one above the other.' : '. Tap a space to land it.'));
    beep(520, 50);
    render();
  }

  function tapSpace(row, col) {
    if (S.busy) return;
    var map = occupancy();
    var here = map[row + ',' + col];
    if (here) {
      if (here.load.fixed) { say(here.load.name + ' was here first. It stays.'); return; }
      delete S.placement[here.load.id];
      S.selected = here.load.id;
      changed();
      say(here.load.name + ' pulled. Land it somewhere else.');
      beep(300, 60);
      render();
      return;
    }
    var load = S.selected ? findLoad(S.selected) : null;
    if (!load || S.placement[load.id]) { say('Pick a circuit from the list first.'); return; }
    var top = anchorFor(load, row, col, map);
    if (top < 0) { say('A 2-pole breaker needs two free spaces, one above the other.', 'bad'); beep(160, 120, 'square'); return; }
    S.placement[load.id] = { row: top, col: col };
    changed();
    var left = waiting();
    S.selected = left[0] ? left[0].id : null;
    say(left.length ? load.name + ' landed. ' + left.length + ' to go.' : 'Every circuit is landed. Energize when you are ready.', left.length ? '' : 'good');
    beep(660, 60);
    render();
  }

  function pullAll() {
    if (S.busy) return;
    S.placement = {};
    S.selected = movable()[0] ? movable()[0].id : null;
    changed();
    say('Panel cleared.');
    render();
  }

  function energize() {
    if (S.busy) return;
    var left = waiting().length;
    if (left) { say('Land every circuit first. ' + left + ' left.', 'bad'); return; }
    var result = P.evaluate(level(), S.placement);
    S.busy = true;
    document.body.classList.remove('tripped');
    say('Energizing...');
    var p = 0;
    function step() {
      S.timer = null;
      S.reveal = p;
      S.now = p;
      var over = result.trip && result.trip.period === p;
      render();
      if (over) { trip(result.trip); return; }
      beep(440 + p * 110, 90);
      p += 1;
      if (p < P.PERIODS.length) { S.timer = window.setTimeout(step, STEP_MS); return; }
      S.timer = window.setTimeout(function () { S.timer = null; win(result); }, STEP_MS);
    }
    step();
  }

  function trip(info) {
    S.trips += 1;
    document.body.classList.add('tripped');
    beep(110, 380, 'sawtooth');
    say('TRIP. Leg ' + info.leg + ' reached ' + info.amps + ' A in the ' + P.PERIODS[info.period].toLowerCase() + '. The main is ' + level().main + ' A. Move a load and try again.', 'bad');
    render(true);
    S.timer = window.setTimeout(function () {
      S.timer = null;
      S.busy = false;
      document.body.classList.remove('tripped');
      render();
    }, 1300);
  }

  function win(result) {
    S.busy = false;
    S.now = -1;
    var stars = P.starsFor(level(), result, S.best);
    if (!(store.stars[S.level] >= stars)) store.stars[S.level] = stars;
    if (!S.meters) store.blind[S.level] = true;
    if (store.unlocked < S.level + 1) store.unlocked = Math.min(P.LEVELS.length - 1, S.level + 1);
    saveStore();
    beep(880, 160);
    say('The main held. Worst gap between the legs: ' + result.imbalance + ' A.', 'good');
    render();
    showWin(result, stars);
  }

  /* ---------- drawing ---------- */
  function starText(n) { return '\u2605\u2605\u2605'.slice(0, n) + '\u2606\u2606\u2606'.slice(0, 3 - n); }

  function drawMeters(result) {
    var box = $('meters');
    box.textContent = '';
    P.PERIODS.forEach(function (name, p) {
      var card = el('div', 'meter' + (S.now === p ? ' now' : ''));
      card.appendChild(el('h2', null, name));
      ['A', 'B'].forEach(function (leg) {
        var amps = result.totals[leg][p];
        var shown = S.meters || S.reveal >= p;
        var row = el('div', 'leg ' + leg.toLowerCase());
        row.appendChild(el('b', null, leg));
        var bar = el('div', 'bar' + (shown && amps > level().main ? ' over' : ''));
        var fill = el('i');
        fill.style.width = shown ? Math.min(100, Math.round(amps / level().main * 100)) + '%' : '0%';
        bar.appendChild(fill);
        bar.appendChild(el('span', null, shown ? amps + ' / ' + level().main : '?'));
        row.appendChild(bar);
        card.appendChild(row);
      });
      box.appendChild(card);
    });
  }

  function drawSpaces() {
    var grid = $('spaces');
    grid.textContent = '';
    var map = occupancy();
    var sel = S.selected ? findLoad(S.selected) : null;
    if (sel && S.placement[sel.id]) sel = null;
    for (var row = 0; row < level().rows; row += 1) {
      var leg = P.legOfRow(row);
      var bus = el('div', 'bus ' + leg.toLowerCase(), leg);
      bus.style.gridRow = String(row + 1);
      bus.style.gridColumn = '2';
      grid.appendChild(bus);
      for (var col = 0; col < 2; col += 1) {
        var here = map[row + ',' + col];
        if (here && !here.top) continue;
        var num = row * 2 + 1 + col;
        var btn = el('button', 'space');
        btn.type = 'button';
        btn.setAttribute('data-key', 'space:' + row + ',' + col);
        btn.setAttribute('data-row', String(row));
        btn.setAttribute('data-col', String(col));
        btn.style.gridColumn = col === 0 ? '1' : '3';
        btn.appendChild(el('span', 'num', String(num)));
        if (here) {
          var load = here.load;
          btn.className = 'space full ' + (load.poles === 2 ? 'two' : leg.toLowerCase()) + (load.fixed ? ' fixed' : '');
          btn.style.gridRow = load.poles === 2 ? (row + 1) + ' / span 2' : String(row + 1);
          var what = el('span', 'what');
          what.appendChild(el('strong', null, load.name));
          what.appendChild(el('small', null, load.amps + ' A' + (load.poles === 2 ? ' \u00b7 2-pole' : '') + (load.fixed ? ' \u00b7 fixed' : '')));
          btn.appendChild(what);
          btn.setAttribute('aria-label', load.name + ', ' + load.amps + ' amps' + (load.poles === 2 ? ', 2-pole, legs A and B' : ', leg ' + leg) + (load.fixed ? ', fixed' : '. Press to pull it'));
        } else {
          btn.style.gridRow = String(row + 1);
          if (sel && anchorFor(sel, row, col, map) >= 0) btn.className = 'space can';
          btn.setAttribute('aria-label', 'Space ' + num + ', leg ' + leg + ', empty');
        }
        grid.appendChild(btn);
      }
    }
  }

  function drawTray() {
    var tray = $('tray');
    tray.textContent = '';
    var left = waiting();
    $('leftCount').textContent = left.length + ' of ' + movable().length + ' left';
    if (!left.length) { tray.appendChild(el('div', 'done', 'All landed. Tap a breaker in the panel to pull it back.')); return; }
    left.forEach(function (load) {
      var card = el('button', 'card' + (S.selected === load.id ? ' sel' : ''));
      card.type = 'button';
      card.setAttribute('data-key', 'load:' + load.id);
      card.setAttribute('data-load', load.id);
      card.setAttribute('aria-pressed', S.selected === load.id ? 'true' : 'false');
      var line = el('span', 'line');
      line.appendChild(el('strong', null, load.name));
      line.appendChild(el('span', 'amps', load.amps + ' A'));
      card.appendChild(line);
      var pips = el('span', 'pips');
      P.PERIODS.forEach(function (name, p) { pips.appendChild(el('span', load.on[p] ? 'on' : '', name)); });
      card.appendChild(pips);
      card.appendChild(el('span', 'tag', load.poles === 2 ? '2-pole: both legs, two spaces' : '1-pole: one leg, one space'));
      tray.appendChild(card);
    });
  }

  function render(tripped) {
    var active = document.activeElement;
    var key = active && active.getAttribute ? active.getAttribute('data-key') : null;
    var result = P.evaluate(level(), S.placement);
    $('jobName').textContent = 'Job ' + (S.level + 1) + ' of ' + P.LEVELS.length + ': ' + level().name;
    $('jobBrief').textContent = level().brief;
    $('mainRating').textContent = 'MAIN ' + level().main + ' A';
    var off = !!tripped || document.body.classList.contains('tripped');
    $('mainHandle').className = 'handle' + (off ? '' : ' on');
    $('mainState').textContent = off ? 'TRIPPED' : 'ON';
    $('mainState').className = 'state' + (off ? ' off' : '');
    $('tripCount').textContent = S.trips ? 'Trips: ' + S.trips : '';
    $('btnMeters').textContent = 'Meters: ' + (S.meters ? 'on' : 'off');
    $('btnSound').textContent = 'Sound: ' + (S.sound ? 'on' : 'off');
    $('btnEnergize').disabled = S.busy;
    $('btnClear').disabled = S.busy;
    drawMeters(result);
    drawSpaces();
    drawTray();
    if (key) {
      var again = document.querySelector('[data-key="' + key + '"]');
      if (again && again.focus) again.focus();
    }
  }

  /* ---------- sheets ---------- */
  function openSheet(build) {
    var sheet = $('sheet');
    sheet.textContent = '';
    build(sheet);
    $('overlay').hidden = false;
    var first = sheet.querySelector('button');
    if (first) first.focus();
  }
  function closeSheet() { $('overlay').hidden = true; }
  function sheetButton(parent, label, fn, cls) {
    var b = el('button', cls || '', label);
    b.type = 'button';
    b.addEventListener('click', fn);
    parent.appendChild(b);
    return b;
  }
  function title(sheet, text) { var h = el('h2', null, text); h.id = 'sheetTitle'; sheet.appendChild(h); }

  function showHelp() {
    openSheet(function (sheet) {
      title(sheet, 'How to play');
      var list = el('ol');
      [
        'Each job gives you a panel, a main breaker and a list of circuits.',
        'Pick a circuit, then tap a space. Rows marked A feed leg A. Rows marked B feed leg B.',
        'A 2-pole breaker takes two spaces, one above the other, and loads both legs.',
        'Each circuit runs at set times: day, evening or night. The marks on its card show when.',
        'Press Energize. If a leg goes over the main rating at any time of day, the main trips.',
        'Keep the two legs close for more stars. Turn the meters off to work it out like a journeyman.'
      ].forEach(function (line) { list.appendChild(el('li', null, line)); });
      sheet.appendChild(list);
      var row = el('div', 'row');
      sheetButton(row, 'Got it', closeSheet, 'primary');
      sheet.appendChild(row);
    });
  }

  function showJobs() {
    openSheet(function (sheet) {
      title(sheet, 'Jobs');
      var list = el('div', 'jobs');
      P.LEVELS.forEach(function (lv, i) {
        var b = sheetButton(list, '', function () { closeSheet(); startLevel(i); });
        b.appendChild(el('span', null, (i + 1) + '. ' + lv.name + (store.blind[i] ? ' \u00b7 no meters' : '')));
        b.appendChild(el('span', 'st', starText(store.stars[i] || 0)));
        b.disabled = i > store.unlocked;
      });
      sheet.appendChild(list);
      var row = el('div', 'row');
      sheetButton(row, 'Close', closeSheet);
      sheet.appendChild(row);
    });
  }

  function showWin(result, stars) {
    var last = S.level === P.LEVELS.length - 1;
    openSheet(function (sheet) {
      title(sheet, last ? 'Cable Street is lit.' : 'The main held.');
      sheet.appendChild(el('div', 'stars', starText(stars)));
      sheet.appendChild(el('p', null, 'Worst gap between the legs: ' + result.imbalance + ' A. The best possible on this job is ' + S.best + ' A.'));
      sheet.appendChild(el('p', null, S.trips ? 'Trips on the way: ' + S.trips + '.' : 'No trips. Clean work.'));
      if (!S.meters) sheet.appendChild(el('p', null, 'Done without meters. That is journeyman work.'));
      if (last) sheet.appendChild(el('p', null, 'A full panel is not the job. A kept promise is.'));
      var row = el('div', 'row');
      if (!last) sheetButton(row, 'Next job', function () { closeSheet(); startLevel(S.level + 1); }, 'primary');
      sheetButton(row, 'Play this job again', function () { closeSheet(); startLevel(S.level); });
      sheetButton(row, 'Jobs', showJobs);
      sheet.appendChild(row);
    });
  }

  /* ---------- wiring ---------- */
  $('spaces').addEventListener('click', function (event) {
    var btn = event.target.closest ? event.target.closest('button.space') : null;
    if (!btn) return;
    tapSpace(Number(btn.getAttribute('data-row')), Number(btn.getAttribute('data-col')));
  });
  $('tray').addEventListener('click', function (event) {
    var btn = event.target.closest ? event.target.closest('button.card') : null;
    if (btn) selectLoad(btn.getAttribute('data-load'));
  });
  $('btnEnergize').addEventListener('click', energize);
  $('btnClear').addEventListener('click', pullAll);
  $('btnMeters').addEventListener('click', function () { S.meters = !S.meters; S.reveal = -1; render(); });
  $('btnSound').addEventListener('click', function () { S.sound = !S.sound; render(); beep(520, 60); });
  $('btnHelp').addEventListener('click', showHelp);
  $('btnLevels').addEventListener('click', showJobs);
  $('overlay').addEventListener('click', function (event) { if (event.target === $('overlay')) closeSheet(); });

  document.addEventListener('keydown', function (event) {
    var open = !$('overlay').hidden;
    if (event.key === 'Escape') { if (open) closeSheet(); return; }
    if (open) return;
    var moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    var move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    var active = document.activeElement;
    var row = 0;
    var col = 0;
    if (active && active.classList && active.classList.contains('space')) {
      row = Number(active.getAttribute('data-row')) + move[0];
      col = Number(active.getAttribute('data-col')) + move[1];
    }
    row = Math.max(0, Math.min(level().rows - 1, row));
    col = Math.max(0, Math.min(1, col));
    var target = document.querySelector('[data-key="space:' + row + ',' + col + '"]');
    /* The lower half of a 2-pole breaker has no button of its own: use the one above or below. */
    if (!target && move[0] > 0 && row + 1 < level().rows) target = document.querySelector('[data-key="space:' + (row + 1) + ',' + col + '"]');
    if (!target && row > 0) target = document.querySelector('[data-key="space:' + (row - 1) + ',' + col + '"]');
    if (target && target.focus) target.focus();
  });

  window.PANEL_GAME = { state: S, start: startLevel };
  startLevel(Math.min(store.unlocked, P.LEVELS.length - 1));
}());
