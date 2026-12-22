/* Fictional records for an exercise in separating evidence from outstanding work. MIT. */
(function(root, build) {
  const demo = build();
  if (typeof module === 'object' && module.exports) module.exports = demo;
  else root.Handover = demo;
})(globalThis, function() {
  'use strict';
  const stages = Object.freeze(['requested', 'reported', 'attached']);

  function create(stage, citeReply = false, cycle = false) {
    if (!stages.includes(stage) || typeof citeReply !== 'boolean' || typeof cycle !== 'boolean')
      throw new TypeError('Unknown example');
    const index = { id: 'index', refs: ['note'] };
    const note = { id: 'note', refs: ['ask'] };
    if (citeReply) note.refs.push('reply');
    // A link for readers is separate from the material that supports a claim.
    if (cycle) note.refs.push('index');
    else note.links = ['index'];
    const ask = { id: 'ask', kind: 'request', status: 'pending' };
    const records = [index, note, ask];
    if (stage !== 'requested') {
      ask.status = 'answered';
      ask.refs = ['reply'];
    }
    if (stage === 'attached') records.push({ id: 'reply', outcome: 'declined' });
    return records;
  }

  // Deliberately a local convention. Window Check itself attaches no meaning to status.
  function awaiting(records) {
    return records.filter(row => row.kind === 'request' && row.status === 'pending').length;
  }
  const jsonl = rows => rows.map(r => JSON.stringify(r)).join('\n') + '\n';
  return Object.freeze({ stages, create, awaiting, jsonl });
});
