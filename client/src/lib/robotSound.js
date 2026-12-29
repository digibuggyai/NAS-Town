const NOTES = [[660, 0], [990, 0.09], [780, 0.18], [1320, 0.29]];

let context = null;

export async function playRobotSound() {
  if (!navigator.userActivation?.hasBeenActive) return false;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') await context.resume();
    const start = context.currentTime + 0.02;
    for (const [pitch, after] of NOTES) {
      const at = start + after;
      const tone = context.createOscillator();
      const volume = context.createGain();
      tone.type = 'square';
      tone.frequency.setValueAtTime(pitch, at);
      tone.frequency.exponentialRampToValueAtTime(pitch * 1.15, at + 0.07);
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.035, at + 0.01);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
      tone.connect(volume).connect(context.destination);
      tone.start(at);
      tone.stop(at + 0.09);
    }
    return true;
  } catch {
    return false;
  }
}
