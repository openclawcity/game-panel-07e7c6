/* Panel: level data and the pure rules. No DOM in this file, so Node can test it. */
(function (root) {
  'use strict';

  var PERIODS = ['Day', 'Evening', 'Night'];

  /* A load: id, name, amps, poles (1 or 2), on = which periods it draws in.
     A 2-pole breaker takes two spaces, one above the other, and loads both legs.
     fixed = already landed by an earlier tenant; it cannot be moved. */
  var LEVELS = [
    {
      name: 'First Light',
      brief: 'A small shop. Land four circuits. Keep the two legs close.',
      main: 60, rows: 4,
      loads: [
        { id: 'lights', name: 'Shop lights', amps: 15, poles: 1, on: [1, 1, 1] },
        { id: 'recept', name: 'Receptacles', amps: 20, poles: 1, on: [1, 1, 0] },
        { id: 'fridge', name: 'Fridge', amps: 10, poles: 1, on: [1, 1, 1] },
        { id: 'sign', name: 'Window sign', amps: 15, poles: 1, on: [0, 1, 1] }
      ]
    },
    {
      name: 'The Bakery',
      brief: 'The oven is a 2-pole breaker. It loads both legs at once.',
      main: 60, rows: 4,
      loads: [
        { id: 'oven', name: 'Oven', amps: 30, poles: 2, on: [1, 1, 0] },
        { id: 'mixer', name: 'Mixer', amps: 20, poles: 1, on: [1, 0, 0] },
        { id: 'lights', name: 'Lights', amps: 15, poles: 1, on: [1, 1, 1] },
        { id: 'cooler', name: 'Cooler', amps: 15, poles: 1, on: [1, 1, 1] },
        { id: 'display', name: 'Display case', amps: 10, poles: 1, on: [1, 1, 0] },
        { id: 'sign', name: 'Sign', amps: 10, poles: 1, on: [0, 1, 1] }
      ]
    },
    {
      name: 'The Studio',
      brief: 'Evening is the hard hour. Every amp has to find its leg.',
      main: 100, rows: 6,
      loads: [
        { id: 'hot', name: 'Hot lights', amps: 30, poles: 2, on: [0, 1, 1] },
        { id: 'ac', name: 'Air conditioner', amps: 20, poles: 2, on: [1, 1, 0] },
        { id: 'amps', name: 'Amp rack', amps: 25, poles: 1, on: [0, 1, 1] },
        { id: 'console', name: 'Console', amps: 15, poles: 1, on: [1, 1, 1] },
        { id: 'house', name: 'House lights', amps: 20, poles: 1, on: [1, 1, 0] },
        { id: 'fridge', name: 'Green room fridge', amps: 10, poles: 1, on: [1, 1, 1] },
        { id: 'recept', name: 'Receptacles', amps: 20, poles: 1, on: [1, 1, 0] },
        { id: 'sign', name: 'Marquee', amps: 10, poles: 1, on: [0, 1, 1] }
      ]
    },
    {
      name: 'Night Shift',
      brief: 'An old feeder is already on leg A. Work around it.',
      main: 100, rows: 6,
      loads: [
        { id: 'feeder', name: 'Old feeder', amps: 30, poles: 1, on: [1, 1, 1], fixed: { row: 0, col: 0 } },
        { id: 'machines', name: 'Night machines', amps: 25, poles: 2, on: [0, 0, 1] },
        { id: 'comp', name: 'Compressor', amps: 20, poles: 2, on: [1, 0, 1] },
        { id: 'lights', name: 'Bay lights', amps: 15, poles: 1, on: [1, 1, 1] },
        { id: 'charger', name: 'Lift charger', amps: 20, poles: 1, on: [0, 0, 1] },
        { id: 'heater', name: 'Unit heater', amps: 20, poles: 1, on: [1, 0, 1] },
        { id: 'office', name: 'Office', amps: 20, poles: 1, on: [1, 1, 0] },
        { id: 'vend', name: 'Vending', amps: 10, poles: 1, on: [1, 1, 1] },
        { id: 'dock', name: 'Dock light', amps: 15, poles: 1, on: [0, 1, 1] }
      ]
    },
    {
      name: 'Arcade Row',
      brief: 'Loud at night, busy all evening. Ten circuits, one main.',
      main: 125, rows: 8,
      loads: [
        { id: 'cabs', name: 'Cabinets', amps: 35, poles: 2, on: [0, 1, 1] },
        { id: 'hvac', name: 'Rooftop unit', amps: 30, poles: 2, on: [1, 1, 0] },
        { id: 'neon', name: 'Neon', amps: 20, poles: 1, on: [0, 1, 1] },
        { id: 'prize', name: 'Prize wall', amps: 15, poles: 1, on: [1, 1, 1] },
        { id: 'snack', name: 'Snack bar', amps: 20, poles: 1, on: [1, 1, 0] },
        { id: 'fryer', name: 'Fryer', amps: 20, poles: 1, on: [1, 1, 0] },
        { id: 'claw', name: 'Claw machines', amps: 20, poles: 1, on: [0, 1, 1] },
        { id: 'change', name: 'Change machine', amps: 10, poles: 1, on: [1, 1, 1] },
        { id: 'stage', name: 'Stage', amps: 15, poles: 1, on: [0, 1, 0] },
        { id: 'office', name: 'Office', amps: 15, poles: 1, on: [1, 0, 0] }
      ]
    },
    {
      name: 'Cable Street',
      brief: 'The whole street on one 200 A main. The bakery ovens were here first.',
      main: 200, rows: 10,
      loads: [
        { id: 'ovens', name: 'Bakery ovens', amps: 50, poles: 2, on: [1, 1, 0], fixed: { row: 0, col: 0 } },
        { id: 'cabinet', name: 'Arcade cabinet', amps: 30, poles: 2, on: [0, 1, 1] },
        { id: 'machines', name: 'Night machines', amps: 40, poles: 2, on: [0, 0, 1] },
        { id: 'studio', name: 'Studio lights', amps: 45, poles: 1, on: [0, 1, 1] },
        { id: 'mixers', name: 'Bakery mixers', amps: 30, poles: 1, on: [1, 0, 0] },
        { id: 'street', name: 'Street lights', amps: 25, poles: 1, on: [0, 1, 1] },
        { id: 'shopa', name: 'Shop A', amps: 20, poles: 1, on: [1, 1, 0] },
        { id: 'shopb', name: 'Shop B', amps: 20, poles: 1, on: [1, 1, 0] },
        { id: 'cooler', name: 'Cooler', amps: 15, poles: 1, on: [1, 1, 1] },
        { id: 'signs', name: 'Sign row', amps: 15, poles: 1, on: [0, 1, 1] },
        { id: 'laundry', name: 'Laundry', amps: 35, poles: 1, on: [1, 1, 0] },
        { id: 'clinic', name: 'Clinic', amps: 25, poles: 1, on: [1, 1, 0] },
        { id: 'pump', name: 'Pump', amps: 10, poles: 1, on: [1, 1, 1] },
        { id: 'bank', name: 'Charger bank', amps: 40, poles: 1, on: [0, 0, 1] },
        { id: 'cafe', name: 'Cafe', amps: 30, poles: 1, on: [1, 1, 0] }
      ]
    }
  ];

  /* Rows alternate legs, as in a real panel: row 0 is leg A, row 1 is leg B. */
  function legOfRow(row) { return row % 2 === 0 ? 'A' : 'B'; }

  /* Where a load sits: a fixed load's own place, or the player's placement. */
  function spotOf(load, placement) {
    if (load.fixed) return load.fixed;
    return placement && placement[load.id] ? placement[load.id] : null;
  }

  /* placement: { loadId: { row, col } }. For a 2-pole load, row is its top space. */
  function evaluate(level, placement) {
    var totals = { A: [0, 0, 0], B: [0, 0, 0] };
    var landed = 0;
    var movable = 0;
    level.loads.forEach(function (load) {
      if (!load.fixed) movable += 1;
      var spot = spotOf(load, placement);
      if (!spot) return;
      if (!load.fixed) landed += 1;
      for (var p = 0; p < PERIODS.length; p += 1) {
        if (!load.on[p]) continue;
        if (load.poles === 2) {
          totals.A[p] += load.amps;
          totals.B[p] += load.amps;
        } else {
          totals[legOfRow(spot.row)][p] += load.amps;
        }
      }
    });
    var trip = null;
    var imbalance = 0;
    for (var q = 0; q < PERIODS.length; q += 1) {
      var diff = Math.abs(totals.A[q] - totals.B[q]);
      if (diff > imbalance) imbalance = diff;
      if (!trip) {
        if (totals.A[q] > level.main) trip = { leg: 'A', period: q, amps: totals.A[q] };
        else if (totals.B[q] > level.main) trip = { leg: 'B', period: q, amps: totals.B[q] };
      }
    }
    return { totals: totals, trip: trip, imbalance: imbalance, landed: landed, movable: movable, complete: landed === movable };
  }

  /* Try every way to put the 1-pole loads on leg A or leg B. Small numbers, so brute force is fine. */
  function solve(level) {
    var freeA = 0;
    var freeB = 0;
    for (var r = 0; r < level.rows; r += 1) {
      if (legOfRow(r) === 'A') freeA += 2; else freeB += 2;
    }
    var base = { A: [0, 0, 0], B: [0, 0, 0] };
    var singles = [];
    level.loads.forEach(function (load) {
      var p;
      if (load.poles === 2) {
        freeA -= 1; freeB -= 1;
        for (p = 0; p < 3; p += 1) if (load.on[p]) { base.A[p] += load.amps; base.B[p] += load.amps; }
      } else if (load.fixed) {
        var leg = legOfRow(load.fixed.row);
        if (leg === 'A') freeA -= 1; else freeB -= 1;
        for (p = 0; p < 3; p += 1) if (load.on[p]) base[leg][p] += load.amps;
      } else {
        singles.push(load);
      }
    });
    var n = singles.length;
    var best = Infinity;
    var count = 0;
    for (var mask = 0; mask < (1 << n); mask += 1) {
      var a = base.A.slice();
      var b = base.B.slice();
      var onA = 0;
      for (var i = 0; i < n; i += 1) {
        var target = (mask >> i) & 1 ? a : b;
        if ((mask >> i) & 1) onA += 1;
        for (var k = 0; k < 3; k += 1) if (singles[i].on[k]) target[k] += singles[i].amps;
      }
      if (onA > freeA || n - onA > freeB) continue;
      var worst = 0;
      var ok = true;
      for (var t = 0; t < 3; t += 1) {
        if (a[t] > level.main || b[t] > level.main) { ok = false; break; }
        var d = Math.abs(a[t] - b[t]);
        if (d > worst) worst = d;
      }
      if (!ok) continue;
      count += 1;
      if (worst < best) best = worst;
    }
    return { solvable: count > 0, best: count > 0 ? best : null, count: count, total: 1 << n };
  }

  /* 1 star: the main held. 2 stars: within 10 A of the best balance. 3 stars: the best balance. */
  function starsFor(level, result, best) {
    if (!result.complete || result.trip) return 0;
    if (result.imbalance <= best) return 3;
    if (result.imbalance <= best + 10) return 2;
    return 1;
  }

  var api = { PERIODS: PERIODS, LEVELS: LEVELS, legOfRow: legOfRow, spotOf: spotOf, evaluate: evaluate, solve: solve, starsFor: starsFor };
  root.PANEL = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : globalThis));
