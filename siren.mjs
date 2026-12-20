// Electronic patrol-car horn. Run the pitch sweep on the audio clock so a
// slow frame, network update or busy scene cannot turn it into a staircase.
function sweepBuffer(context) {
  const buffer = context.createBuffer(1, 8192, 8192);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / samples.length;
    // Quicker rise than fall, rounded at the top and bottom. The control
    // signal is in cents so the high and low registers get equal time.
    const u = t < 0.42 ? t / 0.42 : (1 - t) / 0.58;
    const ramp = u * (1 - 0.32 * (1 - u) * (1 - 2 * u));
    samples[i] = 1880 * ramp;
  }
  return buffer;
}

export function patrolSiren(context, output) {
  const horn = context.createOscillator();
  // A slightly asymmetric square wave through a compression driver.
  const harmonics = new Float32Array([0, 1, .18, .46, .07, .21, .05, .08, 0, .03]);
  horn.setPeriodicWave(context.createPeriodicWave(new Float32Array(harmonics.length), harmonics));
  horn.frequency.value = 545;
  const sweep = context.createBufferSource();
  sweep.buffer = sweepBuffer(context);
  sweep.loop = true;
  sweep.playbackRate.value = 1 / 4.5;
  sweep.connect(horn.detune);

  const speaker = context.createBiquadFilter();
  speaker.type = 'peaking';
  speaker.frequency.value = 1530;
  speaker.gain.value = 4;
  speaker.Q.value = 1.1;
  const air = context.createBiquadFilter();
  air.type = 'lowpass';
  air.Q.value = -3;
  const level = context.createGain();
  level.gain.value = 0;
  horn.connect(speaker).connect(air).connect(level);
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
  const start = context.currentTime;
  horn.start(start);
  sweep.start(start);
  let stopped = false;
  return {
    update(distance, side, approach, now = context.currentTime) {
      if (stopped) return;
      // Brief yelps while approaching a nearby pickup, then return to wail.
      const yelp = distance < 95 && (now - start) % 7.2 < 1.85;
      sweep.playbackRate.setTargetAtTime(yelp ? 3.35 : 1 / 4.5, now, .045);
      const closing = Math.max(-60, Math.min(60, approach));
      horn.frequency.setTargetAtTime(545 * 343 / (343 - closing), now, .075);
      pan?.pan.setTargetAtTime(.8 * Math.max(-1, Math.min(1, side)), now, .07);
      air.frequency.setTargetAtTime(1100 + 3800 / (1 + distance / 65), now, .12);
      const gain = .135 / (1 + distance / 47) * Math.max(0, 1 - distance / 740);
      level.gain.setTargetAtTime(gain, now, .09);
    },
    stop(now = context.currentTime) {
      if (stopped) return;
      stopped = true;
      level.gain.setTargetAtTime(0, now, .025);
      // Disconnect after the fade and the last reflection have both finished.
      horn.onended = () => {
        level.disconnect();
        pan?.disconnect();
        reflected.disconnect();
        sweep.disconnect();
      };
      sweep.stop(now + .3);
      horn.stop(now + .3);
    }
  };
}
