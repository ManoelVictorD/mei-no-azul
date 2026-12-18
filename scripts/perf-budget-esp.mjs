// Budget de bytes da UI web (ESP-15), ratchet medido; estouro reprova.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const cfg = JSON.parse(readFileSync('scripts/perf-budget-esp.json', 'utf8'));
let total = 0;
for (const p of cfg.paths) {
  const st = statSync(p);
  if (st.isFile()) total += st.size;
  else (function andar(d){ for (const n of readdirSync(d)) { const q = join(d,n);
    statSync(q).isDirectory() ? andar(q) : total += statSync(q).size; } })(p);
}
console.log(`total ${total} bytes; budget ${cfg.maxBytes} bytes (${cfg.nota})`);
if (total > cfg.maxBytes) { console.error('PERF BUDGET ESTOURADO'); process.exit(1); }
