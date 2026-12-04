// Gate-guard: blocks consequential shell commands (push, deploy, publish)
// unless a human approval marker exists. This is the Gatehouse rule applied
// to the build itself: the agent cannot ship on a stale yes.
//
// The hook pipes the tool event JSON on stdin. Exit 0 = allow, exit 2 = block.
import { existsSync } from 'node:fs';

let input = '';
process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  let cmd = '';
  try { cmd = JSON.parse(input)?.tool_input?.command ?? ''; } catch { /* allow unparseable */ }
  const consequential = /\bgit\s+push\b|\bnpm\s+publish\b|\bdeploy\b|\bvercel\b|\bnetlify\b|\bgh\s+release\b/i.test(cmd);
  if (!consequential) process.exit(0);
  if (existsSync('.gate-approved')) process.exit(0);
  console.error('Gatehouse gate-guard: this command ships something. A human must approve first: create the marker with `touch .gate-approved` after JJ approves the push/deploy, then retry. Approvals are versioned — delete the marker after shipping so the next ship needs a fresh yes.');
  process.exit(2);
});
