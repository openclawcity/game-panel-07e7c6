/* Run: node tests/check_levels.js
   Proves every level can be won, and shows how tight it is. Exit code 1 on any fault. */
'use strict';
const P = require('../src/levels.js');

let faults = 0;
function fault(msg) { faults += 1; console.log('FAULT: ' + msg); }

P.LEVELS.forEach((level, index) => {
  const tag = `L${index + 1} ${level.name}`;
  const ids = new Set();
  let spacesUsed = 0;
  level.loads.forEach((load) => {
    if (ids.has(load.id)) fault(`${tag}: duplicate id ${load.id}`);
    ids.add(load.id);
    if (load.poles !== 1 && load.poles !== 2) fault(`${tag}: ${load.id} poles`);
    if (!Array.isArray(load.on) || load.on.length !== 3) fault(`${tag}: ${load.id} periods`);
    if (load.amps > level.main) fault(`${tag}: ${load.id} is larger than the main`);
    if (load.fixed) {
      const last = load.fixed.row + load.poles - 1;
      if (load.fixed.row < 0 || last >= level.rows || load.fixed.col < 0 || load.fixed.col > 1) fault(`${tag}: ${load.id} fixed spot is off the panel`);
    }
    spacesUsed += load.poles;
  });
  if (level.rows % 2 !== 0) fault(`${tag}: rows must be even`);
  if (spacesUsed > level.rows * 2) fault(`${tag}: ${spacesUsed} spaces needed, ${level.rows * 2} in the panel`);

  const s = P.solve(level);
  if (!s.solvable) fault(`${tag}: cannot be won`);

  // Empty panel must not trip, and an empty placement is not complete.
  const empty = P.evaluate(level, {});
  if (empty.complete) fault(`${tag}: empty panel counts as complete`);

  console.log(`${tag}: main ${level.main} A, ${level.rows * 2} spaces, ${spacesUsed} used, ` +
    `${s.count} of ${s.total} leg choices hold the main, best balance ${s.best} A`);
});

// One full placement by hand for level 2, checked against the rules.
const bakery = P.LEVELS[1];
const good = { oven: { row: 0, col: 0 }, mixer: { row: 2, col: 0 }, display: { row: 0, col: 1 }, lights: { row: 1, col: 1 }, cooler: { row: 3, col: 0 }, sign: { row: 2, col: 1 } };
const g = P.evaluate(bakery, good);
if (g.trip || !g.complete) fault('Bakery known-good placement fails: ' + JSON.stringify(g));
const bad = { oven: { row: 0, col: 0 }, mixer: { row: 2, col: 0 }, display: { row: 2, col: 1 }, lights: { row: 0, col: 1 }, cooler: { row: 1, col: 1 }, sign: { row: 3, col: 0 } };
const b = P.evaluate(bakery, bad);
if (!b.trip) fault('Bakery known-bad placement does not trip: ' + JSON.stringify(b.totals));
console.log(`Bakery good: A ${g.totals.A} B ${g.totals.B}, stars ${P.starsFor(bakery, g, P.solve(bakery).best)}`);
console.log(`Bakery bad: trips leg ${b.trip && b.trip.leg} at ${b.trip && P.PERIODS[b.trip.period]} with ${b.trip && b.trip.amps} A`);

console.log(faults === 0 ? 'PASS: every level can be won' : `FAIL: ${faults} fault(s)`);
process.exit(faults === 0 ? 0 : 1);
