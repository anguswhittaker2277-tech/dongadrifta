// everything Spud says, for render_thf.mjs. Usage: node spud-lines.mjs > spud-lines.json
import { LINES } from '../../delivery.mjs';
process.stdout.write(JSON.stringify({ spud: [...new Set(Object.values(LINES).flat())] }, null, 1));
