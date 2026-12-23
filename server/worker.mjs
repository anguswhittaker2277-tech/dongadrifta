// The yard server on Cloudflare. Each yard is one Durable Object, which everyone in it is connected to.
// wrangler.jsonc has the settings and README.md says how to put it up.
import { DurableObject } from 'cloudflare:workers';
import { createRoom } from './room.mjs';

// Only pages from these places may use it: the game's own address, and a computer it's being worked on at.
const OURS = /^https:\/\/anguswhittaker2277-tech\.github\.io$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export default {
  fetch(request, env) {
    const code = /^\/yard\/([A-Z0-9]{4})$/.exec(new URL(request.url).pathname)?.[1];
    if (request.headers.get('upgrade') !== 'websocket') return new Response('The yard server is up.\n', { status: code ? 426 : 200 });
    if (!code || !OURS.test(request.headers.get('origin') || '')) return new Response('Not here.\n', { status: 403 });
    return env.YARD.get(env.YARD.idFromName(code)).fetch(request);
  },
};

export class Yard extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // The best laps are kept on disk. Everything else only matters while somebody's here.
    ctx.blockConcurrencyWhile(async () => {
      this.room = createRoom({ best: await ctx.storage.get('best') || {}, save: best => ctx.storage.put('best', best) });
    });
  }
  fetch() {
    const { 0: theirs, 1: ours } = new WebSocketPair();
    ours.accept();
    const player = this.room.open({ send: text => ours.send(text), close: (code, why) => { try { ours.close(code, why); } catch { /* already closed */ } } });
    ours.addEventListener('message', e => player.message(e.data));
    for (const end of ['close', 'error']) ours.addEventListener(end, () => player.closed());
    return new Response(null, { status: 101, webSocket: theirs });
  }
}
