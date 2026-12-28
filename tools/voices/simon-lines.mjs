// everything Simon says, for render_thf.mjs. Usage: node simon-lines.mjs > simon-lines.json
import { LINES } from '../../delivery.mjs';
process.stdout.write(JSON.stringify({ simon: [...new Set(Object.values(LINES).flat())] }, null, 1));
