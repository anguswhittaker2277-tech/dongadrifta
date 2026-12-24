// The patrol car's siren: a real police car's wail and yelp (two loops, see
// town-sfx-v1.bin), played on the audio clock so a slow frame, network update or
// busy scene cannot break them up. clips is { wail, yelp }, or a promise of them.
export function patrolSiren(context, output, clips) {
  const air = context.createBiquadFilter();
  air.type = 'lowpass';
  air.Q.value = -3;
  const level = context.createGain();
  level.gain.value = 0;
  air.connect(level);
  const pan = context.createStereoPanner?.();
  if (pan) level.connect(pan).connect(output);
  else level.connect(output);

  // One quieter, softer reflection from the sheds, independent of direct pan.
  const echo = context.createDelay(.2);
  echo.delayTime.value = .093;
  const wall = context.createBiquadFilter();
  wall.frequency.value = 1850;
  const reflected = context.createGain();
  reflected.gain.value = .18;
  level.connect(echo).connect(wall).connect(reflected).connect(output);

  const start = context.currentTime, tones = {};
  let stopped = false, rate = 1, yelp = false;
  const play = (loops) => {
    if (stopped) return;
    for (const name of ['wail', 'yelp']) {
      if (!loops?.[name]) continue;
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = loops[name];
      source.loop = true;
      source.playbackRate.value = rate;
      gain.gain.value = (name === 'yelp') === yelp ? 1 : 0;
      source.connect(gain).connect(air);
      source.start();
      tones[name] = { source, gain };
    }
  };
  if (clips?.then) clips.then(play, () => {});
  else play(clips);

  return {
    update(distance, side, approach, now = context.currentTime) {
      if (stopped) return;
      // Brief yelps while approaching a nearby pickup, then return to wail.
      yelp = distance < 95 && (now - start) % 7.2 < 1.85;
      const closing = Math.max(-60, Math.min(60, approach));
      rate = 343 / (343 - closing);
      for (const name in tones) {
        tones[name].source.playbackRate.setTargetAtTime(rate, now, .075);
        tones[name].gain.gain.setTargetAtTime((name === 'yelp') === yelp ? 1 : 0, now, .008);
      }
      pan?.pan.setTargetAtTime(.8 * Math.max(-1, Math.min(1, side)), now, .07);
      air.frequency.setTargetAtTime(1100 + 3800 / (1 + distance / 65), now, .12);
      const gain = .3 / (1 + distance / 47) * Math.max(0, 1 - distance / 740);
      level.gain.setTargetAtTime(gain, now, .09);
    },
    stop(now = context.currentTime) {
      if (stopped) return;
      stopped = true;
      level.gain.setTargetAtTime(0, now, .025);
      // Disconnect after the fade and the last reflection have both finished.
      const all = Object.values(tones);
      const done = () => {
        air.disconnect();
        level.disconnect();
        pan?.disconnect();
        reflected.disconnect();
      };
      if (!all.length) { done(); return; }
      all[0].source.onended = done;
      for (const { source } of all) source.stop(now + .3);
    }
  };
}
