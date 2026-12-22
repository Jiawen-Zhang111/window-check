/* Print one example, or check a handover in this example's format. */
'use strict';
const { stages, create, awaiting, jsonl } = require('./handover-data.js');
const { check, limits } = require('./check.js');

const [arg, ...flags] = process.argv.slice(2);
if (stages.includes(arg) && flags.every(f => ['--cite', '--loop'].includes(f)) &&
    new Set(flags).size === flags.length) {
  process.stdout.write(jsonl(create(arg, flags.includes('--cite'), flags.includes('--loop'))));
} else if (arg === 'count' && flags.length === 0) {
  // Only exercise files are accepted. A schema change must not silently erase pending items.
  try {
    const { readSync } = require('node:fs');
    const fd = 0;
    const bytes = Buffer.alloc(limits.bytes + 1);
    let n = 0;
    while (n < bytes.length) {
      const k = readSync(fd, bytes, n, bytes.length - n, null);
      if (k === 0) break;
      n += k;
    }
    if (n > limits.bytes) throw new Error('oversize');
    const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, n));
    const report = check(source);
    const rows = source.split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line));
    const signature = JSON.stringify(rows);
    const matches = stages.some(s => [false, true].some(cite =>
      [false, true].some(loop => JSON.stringify(create(s, cite, loop)) === signature)));
    if (!matches) throw new Error('outside exercise');
    console.log(JSON.stringify({
      missingReferences: report.missing,
      missingTargets: new Set(report.rows.flatMap(row => row.missing)).size,
      cycles: report.cycles,
      awaiting: awaiting(rows),
      referenceExit: report.complete ? 0 : 1,
    }));
    process.exitCode = report.complete ? 0 : 1;
  } catch {
    console.error('Expected unmodified exercise JSON Lines on standard input.');
    process.exitCode = 2;
  }
} else {
  console.error('Usage\n  node exercise.cjs requested|reported|attached [--cite] [--loop]\n  node exercise.cjs count < example.jsonl');
  process.exitCode = 2;
}
