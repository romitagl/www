/** Original four-week foundation. Separate IDs keep existing circuit journals intact. */
export const CALI_KEY = 'romitagl.fitness.calisthenics.v2';
export const movements = {
  push: { name: 'Push-up', demoId: 'push-up', min: 6, max: 12, options: ['Wall', 'Sturdy counter', 'Floor push-up'], cue: 'Keep head, trunk and legs aligned. Bend elbows back at an angle and lower your chest, then press away. Start against a wall if the floor version is too demanding.', easy: 'Use a wall or a higher fixed support. Check the surface cannot move.', progress: 'Lower the support slightly once all sets reach 12 controlled reps.' },
  squat: { name: 'Bodyweight squat', demoId: 'squat', min: 8, max: 15, options: ['Chair sit-to-stand', 'Free squat', 'Slower free squat'], cue: 'Send hips back and bend your knees, keeping heels grounded and knees following your toes. Stand tall again.', easy: 'Sit down and stand up from a sturdy chair secured against a wall.', progress: 'Add a slower lowering phase; later progress to a supported split squat.' },
  bird: { name: 'Bird dog', demoId: 'bird-dog', min: 6, max: 10, sides: true, options: ['Arm only', 'Leg only', 'Opposite arm and leg'], cue: 'Start on hands and knees. Reach one arm and the opposite leg away, return, then change sides. Keep your hips level and your back comfortable.', easy: 'Move only one arm or one leg at a time.', progress: 'Pause briefly in the extended position without rotating your hips.' },
  bridge: { name: 'Glute bridge', demoId: 'bridge', min: 10, max: 15, options: ['Smaller lift', 'Standard bridge', 'Staggered stance'], cue: 'Lie on your back with knees bent and feet planted. Lift hips until shoulders, hips and knees align, then lower slowly. Avoid arching your back.', easy: 'Lift through a smaller comfortable range.', progress: 'Try a staggered stance, then a single-leg version when ready.' },
  deadbug: { name: 'Dead bug', demoId: 'dead-bug', min: 6, max: 10, sides: true, options: ['Heel taps, arms still', 'Short opposite reach', 'Full opposite reach'], cue: 'Lie on your back, arms raised and knees over hips. Extend opposite arm and leg, then return. Alternate sides without arching your lower back.', easy: 'Keep arms still and move one heel towards the floor at a time.', progress: 'Reach farther only while your trunk stays steady.' },
  split: { name: 'Reverse lunge', demoId: 'reverse-lunge', min: 6, max: 10, sides: true, options: ['Shallow with wall support', 'Comfortable range with wall support', 'Bodyweight reverse lunge'], cue: 'From standing, step one foot backwards and bend both knees through a comfortable range. Push through the front foot to return to standing. Alternate legs and keep the front knee following your toes.', easy: 'Keep one hand near a wall for balance and take a shallow step-back lunge.', progress: 'Increase your comfortable range before reducing hand support.' },
  pausebridge: { name: 'Glute bridge · two-second pause', demoId: 'bridge', min: 10, max: 15, options: ['Standard bridge, no pause', 'Two-second pause', 'Staggered stance with pause'], cue: 'Plant both feet and lift your hips without arching your lower back. Pause for two seconds at the top, breathe, then lower with control.', easy: 'Use a standard bridge without the pause.', progress: 'Keep the pause and gradually try a staggered stance.' },
  sideplank: { name: 'Side plank', demoId: 'side-plank', min: 15, max: 25, sides: true, timed: true, options: ['Short knee-supported hold', 'Knee-supported hold', 'Straight-leg hold'], cue: 'Lie on your side with knees bent and elbow beneath shoulder. Lift hips to align knees, hips and shoulders. Breathe, lower, then repeat on the other side.', easy: 'Use a shorter hold. End the hold before your hips drop or shoulder collapses.', progress: 'Reach 25 seconds with steady posture before trying straight legs.' },
};
export const workouts = { A: ['push', 'squat', 'bird', 'bridge', 'deadbug'], B: ['split', 'push', 'bird', 'pausebridge', 'sideplank'] };
export const schedule = Array.from({ length: 12 }, (_, id) => ({ id, week: Math.floor(id / 3) + 1, day: ['Monday', 'Wednesday', 'Friday'][id % 3], workout: id % 2 ? 'B' : 'A' }));
export const setCount = week => week < 3 ? 2 : 3;
export function position(session) {
  return { exercise: Math.floor(session.logs.length / session.sets), set: session.logs.length % session.sets, total: session.sets * 5 };
}
export function newSession(id, sets = setCount(schedule[id]?.week)) {
  if (!schedule[id] || ![2, 3].includes(sets) || (schedule[id].week < 3 && sets !== 2)) throw new Error('Choose a scheduled session and suitable sets.');
  return { sets, warmed: false, logs: [], completedAt: null };
}
export function logSet(id, session, values, variation) {
  const slot = schedule[id];
  if (!slot || !session.warmed || session.completedAt || position(session).exercise >= 5) throw new Error('No set is ready to log.');
  const exercise = movements[workouts[slot.workout][position(session).exercise]];
  if (!exercise.options.includes(variation) || !Array.isArray(values) || values.length !== (exercise.sides ? 2 : 1) || !values.every(n => Number.isInteger(n) && n >= 1 && n <= 300)) throw new Error('Enter a whole number from 1 to 300 for each side.');
  return { ...session, logs: [...session.logs, { values, variation }] };
}
export function finishSession(session, now = Date.now()) {
  if (!session.warmed || session.logs.length !== session.sets * 5) throw new Error('Complete every set before finishing.');
  return { ...session, completedAt: session.completedAt || now };
}
export function sanitizePlan(raw) {
  const sessions = {};
  if (raw?.version !== 1) return { version: 1, sessions };
  for (const slot of schedule) {
    const saved = raw.sessions?.[slot.id];
    if (!saved || !Array.isArray(saved.logs) || saved.logs.length > 15 || typeof saved.warmed !== 'boolean') continue;
    try {
      let session = { ...newSession(slot.id, saved.sets), warmed: saved.warmed };
      for (const log of saved.logs) session = logSet(slot.id, session, log.values, log.variation);
      if (saved.completedAt !== null) {
        if (!Number.isFinite(saved.completedAt) || saved.completedAt <= 0 || saved.completedAt > 8.64e15) continue;
        session = finishSession(session, saved.completedAt);
      }
      sessions[slot.id] = session;
    } catch { /* Ignore corrupt entries without losing the rest of the plan. */ }
  }
  return { version: 1, sessions };
}
