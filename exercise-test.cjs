'use strict';
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { check } = require('./check.js');
const demo = require('./handover-data.js');
const { stages, create, jsonl, awaiting } = demo;
function run(args, input, status) {
  const r = spawnSync(process.execPath, args, {cwd:__dirname, input, encoding:'utf8'});
  assert.equal(r.status, status, r.stderr);
  if (status !== 2) assert.equal(r.stderr, '');
  else assert.equal(r.stdout, '');
  return r.stdout;
}
let cases = 0;
for (const [i,stage] of stages.entries()) {
  for (const cite of [true, false]) for (const loop of [true, false]) {
    const rows = create(stage, cite, loop);
    const text = jsonl(rows);
    const missing = (i === 1 ? 1 : 0) + (i !== 2 && cite ? 1 : 0);
    const status = Number(!!(loop || missing));
    const expected = {missingReferences:missing, missingTargets:Number(missing > 0),
      cycles:Number(loop), awaiting:Number(i === 0), referenceExit:status};
    assert.equal(awaiting(rows), expected.awaiting);
    const args = [stage, ...(cite ? ['--cite'] : []), ...(loop ? ['--loop'] : [])];
    assert.equal(run(['exercise.cjs', ...args], '', 0), text);
    const got = run(['window.cjs', '--json', '-'], text, status);
    const r = JSON.parse(got);
    assert.deepEqual(r, check(text));
    assert.deepEqual([r.missing, r.cycles, r.cycleMembers, r.records],
      [missing, Number(loop), loop ? 2 : 0, i === 2 ? 4 : 3]);
    const counted = run(['exercise.cjs', 'count'], text, status);
    assert.deepEqual(JSON.parse(counted), expected);
    assert.equal(rows.some(row => row.outcome === 'declined'), i === 2);
    cases++;
  }
}
assert.equal(cases,12);
for (const bad of ['', '{}', '{"id":"ask","id":"ask"}', '{"id":"x"}', '[1]',
  jsonl(create('attached')).replace('declined','approved'), Buffer.from([0xff,0x0a]), Buffer.alloc(8388609)]) {
  run(['exercise.cjs', 'count'], bad, 2);
}
for (const args of [[], ['missing'], ['reported','--help'], ['attached','--cite','--cite'], ['count','--loop']]) {
  run(['exercise.cjs', ...args], '', 2);
}
console.log('Passed 12 paired examples with both CLIs. Rejected 8 altered inputs and 5 malformed commands.');
