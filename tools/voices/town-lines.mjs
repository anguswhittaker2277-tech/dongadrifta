// everything the people in Warren say (LINES in townsfolk.mjs) for render_thf.mjs. Usage: node town-lines.mjs > town-lines.json
import { LINES } from '../../townsfolk.mjs';
process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(LINES).map(([who, L]) => [who, [...new Set(Object.values(L).flat())]]))));
