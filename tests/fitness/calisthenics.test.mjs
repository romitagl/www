import test from 'node:test';
import assert from 'node:assert/strict';
import { exerciseById } from '../../assets/js/fitness/catalog.mjs';
import { lessons } from '../../assets/js/fitness/lessons.mjs';
import { existsSync } from 'node:fs';
import { movements, workouts, schedule, setCount, position, newSession, logSet, finishSession, sanitizePlan } from '../../assets/js/fitness/calisthenics-core.mjs';

function advance(id, session) {
  const ex = movements[workouts[schedule[id].workout][position(session).exercise]];
  return logSet(id, session, ex.sides ? [ex.min, ex.min + 1] : [ex.min], ex.options[0]);
}
test('four-week schedule alternates A/B with correct targets and flexible later volume', () => {
  assert.equal(schedule.length, 12);
  assert.deepEqual(schedule.map(s => s.workout), ['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B', 'A', 'B', 'A', 'B']);
  assert.deepEqual([1, 2, 3, 4].map(setCount), [2, 2, 3, 3]);
  assert.equal(newSession(6, 2).sets, 2);
  assert.throws(() => newSession(0, 3));
  assert.throws(() => newSession(12));
  assert.deepEqual(workouts.B, ['split', 'push', 'bird', 'pausebridge', 'sideplank']);
});
test('straight sets stay on the same exercise, finish explicitly and preserve both sides', () => {
  for (const id of [0, 1, 6, 7]) {
    let session = newSession(id);
    assert.throws(() => advance(id, session));
    session.warmed = true;
    assert.throws(() => finishSession(session));
    session = advance(id, session);
    assert.equal(position(session).exercise, 0);
    for (let i = 1; i < session.sets * 5; i++) session = advance(id, session);
    assert.equal(session.completedAt, null);
    assert.equal(position(session).exercise, 5);
    assert.throws(() => advance(id, session));
    session = finishSession(session, 1000);
    assert.equal(finishSession(session, 2000).completedAt, 1000);
    const loaded = sanitizePlan(JSON.parse(JSON.stringify({ version: 1, sessions: { [id]: session } })));
    assert.deepEqual(loaded.sessions[id], session);
  }
});
test('invalid logs cannot fabricate completed sessions or discard healthy neighboring sessions', () => {
  let session = { ...newSession(1), warmed: true };
  const variation = movements.split.options[0];
  for (const values of [[6], [0, 6], [6.5, 6], [6, 301], ['6', 6], [NaN, 6]]) assert.throws(() => logSet(1, session, values, variation));
  assert.throws(() => logSet(1, session, [6, 6], '<script>'));
  session = logSet(1, session, [5, 4], variation); // Actual results may fall below target.
  const result = sanitizePlan({ version: 1, sessions: { 0: { ...newSession(0), completedAt: 1000 }, 1: session, 2: { ...newSession(2), logs: [{}] } } });
  assert.deepEqual(result.sessions, { 1: session });
  assert.deepEqual(sanitizePlan(null), { version: 1, sessions: {} });
  assert.deepEqual(sanitizePlan({ version: 2, sessions: { 1: session } }).sessions, {});
});

test('plan UI resumes saved sets, pauses recovery when hidden, and handles denied storage', async t => {
  const { mountCalisthenics } = await import('../../assets/js/fitness/calisthenics.mjs');
  const savedGlobals = Object.fromEntries(['localStorage', 'document', 'setInterval', 'clearInterval'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  t.after(() => { for (const [key, descriptor] of Object.entries(savedGlobals)) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; } });
  const listeners = {};
  const docListeners = {};
  const elements = new Map();
  const element = selector => {
    if (!elements.has(selector)) elements.set(selector, { textContent: '', disabled: false, focus() {}, scrollIntoView() {} });
    return elements.get(selector);
  };
  const root = { innerHTML: '', addEventListener: (type, fn) => { listeners[type] = fn; }, removeEventListener: type => { delete listeners[type]; }, querySelector: element, querySelectorAll: () => [] };
  const legacy = JSON.stringify({ version: 1, sessions: { 0: { sets: 2, logs: [null, { values: [8], variation: 'Wall' }, { values: [9], variation: 'Wall' }, { values: [12], variation: 'Free squat' }, { values: [12], variation: 'Free squat' }, { values: [10], variation: 'Light band' }] }, 1: null } });
  let stored = null;
  let ticking = false;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => key.endsWith('.v2') ? stored : legacy, setItem: (_, value) => { stored = value; } } });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: false, addEventListener: (type, fn) => { docListeners[type] = fn; }, removeEventListener: type => { delete docListeners[type]; } } });
  globalThis.setInterval = () => { ticking = true; return 1; };
  globalThis.clearInterval = () => { ticking = false; };
  const click = (attribute, value) => listeners.click({ target: { closest: () => ({ hasAttribute: name => name === attribute, dataset: { caliOpen: value } }) } });
  let dispose = mountCalisthenics(root);
  assert.match(root.innerHTML, /0<span> \/ 12/);
  assert.match(root.innerHTML, /earlier results are preserved separately/);
  assert.match(root.innerHTML, /Band row/);
  click('data-cali-open', '0');
  assert.match(root.innerHTML, /Warm up for five minutes/);
  assert.equal((root.innerHTML.match(/data-cali-movement/g) || []).length, 5);
  assert.equal((root.innerHTML.match(/data-lesson data-lesson-completion/g) || []).length, 5);
  assert.match(root.innerHTML, /bird-dog.jpg/);
  assert.doesNotMatch(root.innerHTML, /Standing resistance-band row|secure anchor/);
  click('data-cali-warm');
  assert.match(root.innerHTML, /Log set 1 of 2/);
  listeners.submit({ preventDefault() {}, target: { closest: () => ({ reportValidity: () => true, querySelectorAll: () => [{ value: '7' }], elements: { variation: { value: movements.push.options[0] } } }) } });
  assert.match(root.innerHTML, /Set 1: <strong>7 reps/);
  assert.match(root.innerHTML, /Log set 2 of 2/);
  click('data-cali-timer');
  assert.equal(ticking, true);
  document.hidden = true;
  docListeners.visibilitychange();
  assert.equal(ticking, false);
  assert.equal(element('[data-cali-timer]').textContent, 'Start rest timer');
  dispose();
  assert.equal(Object.keys(listeners).length, 0);
  assert.equal(Object.keys(docListeners).length, 0);
  dispose = mountCalisthenics(root);
  assert.match(root.innerHTML, /Log set 2 of 2/);
  assert.equal(JSON.parse(stored).sessions[0].logs.length, 1);
  dispose();
  localStorage.getItem = () => { throw new Error('denied'); };
  localStorage.setItem = () => { throw new Error('denied'); };
  dispose = mountCalisthenics(root);
  assert.match(root.innerHTML, /Browser storage is unavailable/);
  assert.match(root.innerHTML, /Log set 2 of 2/);
  dispose();
});

test('every equipment-free movement has matching existing pictures and a narrated lesson', () => {
  for (const movement of Object.values(movements)) {
    const exercise = exerciseById[movement.demoId];
    assert.ok(exercise, movement.name);
    assert.ok(lessons[movement.demoId], movement.name);
    assert.ok(existsSync(new URL(`../../${exercise.image}`, import.meta.url)));
    assert.match(exercise.equipment, /^Bodyweight/);
    assert.doesNotMatch(movement.options.join(' '), /dumbbell|band|bar/i);
  }
});
