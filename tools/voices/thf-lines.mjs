// the diesel thieves' and the cops' lines (THF_L in index.html) for render_thf.mjs. Usage: node thf-lines.mjs > thf-lines.json
import fs from 'fs';
const s = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8'), i = s.indexOf('const THF_L = {'), j = s.indexOf('\n};', i);
const L = Function('return (' + s.slice(i + 13, j + 2) + ')')(), COP = ['cop', 'copShot', 'copLead'];
const th = [...new Set(Object.entries(L).filter(([k]) => !COP.includes(k)).flatMap(([, v]) => v))], cp = [...new Set(COP.flatMap(k => L[k] || []))];
process.stdout.write(JSON.stringify({ th1: th, th2: th, c1: cp, c2: cp }));
