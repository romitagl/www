import { CALI_KEY, movements, workouts, schedule, setCount, position, newSession, logSet, finishSession, sanitizePlan } from './calisthenics-core.mjs';

import { exerciseById } from './catalog.mjs';
import { demo } from './views.mjs';
import { mountDemo } from './media.mjs';

const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let memory = { version: 1, sessions: {} };
let selected = null;

export function mountCalisthenics(root) {
  let state = memory;
  let persistent = true;
  try { state = sanitizePlan(JSON.parse(localStorage.getItem(CALI_KEY)) ?? memory); } catch { persistent = false; }
  let disposeDemos = () => {};
  let legacy = null;
  try { legacy = JSON.parse(localStorage.getItem('romitagl.fitness.calisthenics.v1')); } catch {}
  let remaining = 90;
  let interval = null;
  let deadline = 0;
  const save = () => {
    memory = state;
    try { localStorage.setItem(CALI_KEY, JSON.stringify(state)); } catch { persistent = false; }
  };
  const updateSession = session => { state.sessions[selected] = session; save(); };
  function pause() {
    if (interval) remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    clearInterval(interval); interval = null;
  }
  function paintTimer() {
    const output = root.querySelector('[data-cali-clock]');
    if (!output) return;
    output.textContent = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
    const toggle = root.querySelector('[data-cali-timer]');
    toggle.textContent = interval ? 'Pause rest timer' : 'Start rest timer';
    toggle.disabled = remaining === 0;
    root.querySelector('[data-cali-rest-status]').textContent = remaining ? 'Rest 60–120 seconds, or longer if needed. Continue when ready.' : 'Rest timer finished. Continue when ready; nothing advances automatically.';
  }
  function render(focus = false) {
    disposeDemos();
    const completed = Object.values(state.sessions).filter(s => s.completedAt).length;
    const next = schedule.find(s => !state.sessions[s.id]?.completedAt);
    const selectedSlot = schedule[selected];
    root.innerHTML = `<section class="fit-cali-hero"><div><p class="fit-eyebrow">Four-week foundation · beginner / returning</p><h1>Calisthenics.<br>Build your baseline.</h1><p>Two alternating full-body workouts. Train with control, record your sets and make the next session a little stronger.</p><p class="fit-muted">30–40 minutes · 2–3 days a week · no specialist equipment</p>${next ? `<button type="button" class="fit-primary" data-cali-open="${next.id}">${state.sessions[next.id] ? 'Resume' : 'Open'} next session · ${next.workout}</button>` : '<p><strong>All 12 sessions completed. Review your log below.</strong></p>'}</div><div class="fit-cali-score"><strong>${completed}<span> / 12</span></strong><p>sessions completed</p><progress max="12" value="${completed}" aria-label="Completed calisthenics sessions"></progress><p class="fit-small">Your first goal: a routine you can repeat.</p></div></section>
      <p class="fit-cali-storage" role="status">${persistent ? 'Saved on this browser only. No account or cloud sync. Clearing browser data removes this plan log.' : 'Browser storage is unavailable. Progress lasts only while this page stays open.'}</p>
      ${legacy?.version === 1 && Object.keys(legacy.sessions || {}).length ? `<details class="fit-cali-guide"><summary>Earlier plan log · before equipment-free revision</summary><p>These earlier results are preserved separately. The revised plan starts a fresh log because the exercise lineup changed.</p>${Object.entries(legacy.sessions).filter(([id, session]) => /^(?:[0-9]|1[01])$/.test(id) && session && typeof session === 'object').map(([id, session]) => `<h3>Week ${schedule[id].week} · ${schedule[id].day} · Workout ${schedule[id].workout}</h3><ol>${(Array.isArray(session.logs) ? session.logs : []).filter(log => log && typeof log === 'object').slice(0, 15).map((log, index) => `<li>${escape((schedule[id].workout === 'A' ? ['Incline push-up', 'Squat', 'Band row', 'Bridge', 'Dead bug'] : ['Split squat', 'Incline push-up', 'Band row', 'Paused bridge', 'Side plank'])[Math.floor(index / (session.sets === 3 ? 3 : 2))])}: ${escape(Array.isArray(log.values) ? log.values.join(' / ') : '')} · ${escape(log.variation || '')}</li>`).join('')}</ol>`).join('')}</details>` : ''}
      <details class="fit-cali-guide"><summary>How to follow this plan</summary><p>Leave at least a day between workouts. If currently inactive, use Monday and Friday only in week one; the middle session can stay uncompleted. Week labels are a suggested rhythm, not deadlines.</p><p><strong>Straight sets:</strong> complete every set of one exercise before moving on. Rest 60–120 seconds between sets and exercises. Finish with about 2–3 good repetitions left; stop a hold before posture breaks.</p><p><strong>Weeks 1–2:</strong> two sets per exercise. Learn the movements, then add a repetition where comfortable. <strong>Weeks 3–4:</strong> add a third set only if you recover comfortably by the next session; two remains an option.</p><p>Once every set reaches the top of its range in two consecutive sessions using the same variation, make that exercise slightly harder. Record actual results even when below the suggested range. For unilateral exercises, finish both sides before logging the set.</p><p>You need clear floor space and a wall. A mat and a sturdy chair or fixed counter are optional for comfort or easier variations. No bands, weights or pull-up bar are required. Bird dog replaces the band row to train back and trunk control; it does not supply the same pulling resistance.</p><p>Keep the walking and nutrition approach alongside this plan. Assess consistency and strength after four weeks; assess physique changes over a longer period. This original routine makes no rapid-transformation promise. Stop for sharp or increasing joint pain; existing medical conditions may need individual adjustments.</p><p>Training basis: <a href="https://acsm.org/resistance-training-guidelines-update-2026/" target="_blank" rel="noopener noreferrer">ACSM resistance-training guidance</a>.</p></details>
      <div class="fit-section-heading"><h2>Your four weeks</h2><p class="fit-muted">Choose any session to start, resume or review.</p></div>
      <div class="fit-cali-weeks">${[1, 2, 3, 4].map(week => `<section class="fit-card"><h3>Week ${week}</h3><p class="fit-small fit-muted">${['Learn the movements · 2 sets', 'Build repetitions · 2 sets', 'Add a set if recovered · 2–3 sets', 'Consolidate and progress · 2–3 sets'][week - 1]}</p>${schedule.filter(s => s.week === week).map(slot => { const saved = state.sessions[slot.id]; return `<button type="button" class="fit-cali-slot" data-cali-open="${slot.id}" aria-pressed="${selected === slot.id}"><span>${slot.day}<strong>Workout ${slot.workout}</strong></span><span>${saved?.completedAt ? 'Completed' : saved ? 'In progress' : 'Not started'}</span></button>`; }).join('')}</section>`).join('')}</div>
      <div data-cali-session>${selectedSlot ? sessionMarkup(selectedSlot) : '<div class="fit-empty"><h2>Start where you are.</h2><p>Open your next session to see the warm-up and all five exercises.</p></div>'}</div>`;
    const cleanups = [...root.querySelectorAll('[data-cali-movement]')].map(container => mountDemo(container));
    disposeDemos = () => cleanups.forEach(dispose => dispose());
    paintTimer();
    if (focus) { const heading = root.querySelector('[data-cali-heading]'); heading?.focus({ preventScroll: true }); heading?.scrollIntoView({ block: 'start', behavior: 'instant' }); }
  }
  function sessionMarkup(slot) {
    const session = state.sessions[slot.id];
    const count = session?.sets ?? setCount(slot.week);
    const pos = session ? position(session) : { exercise: 0, set: 0, total: count * 5 };
    const done = !!session?.completedAt;
    return `<section class="fit-cali-session"><div class="fit-section-heading"><div><p class="fit-eyebrow">Week ${slot.week} · ${slot.day}</p><h2 data-cali-heading tabindex="-1">Workout ${slot.workout}${done ? ' · completed' : ''}</h2></div><p>${session?.logs.length || 0} / ${count * 5} sets logged</p></div>
      ${done ? `<p>Completed ${escape(new Date(session.completedAt).toLocaleDateString())}. Your actual repetitions, hold times and variations are recorded below.</p>` : !session?.warmed ? `<div class="fit-preparation"><h3>Warm up for five minutes</h3><p>March briskly for two minutes, then perform shoulder circles, 8 easy shallow squats, 8 hip hinges and 8 wall push-ups. Move comfortably for the remaining time.</p>${!session && slot.week >= 3 ? '<label>Sets per exercise <select data-cali-sets><option value="3">3 · if recovering comfortably</option><option value="2">2 · keep building consistency</option></select></label>' : `<p>${count} sets per exercise.</p>`}<p><button type="button" class="fit-primary" data-cali-warm>Warm-up done · begin workout</button></p></div>` : ''}
      <div class="fit-cali-exercises">${workouts[slot.workout].map((id, index) => {
        const ex = movements[id];
        const logs = session?.logs.slice(index * count, (index + 1) * count) || [];
        const current = session?.warmed && !done && pos.exercise === index;
        const unit = ex.timed ? 'seconds' : 'reps';
        return `<article class="fit-card${current ? ' fit-cali-current' : ''}"><p class="fit-eyebrow">Exercise ${index + 1} / 5${current ? ' · current' : ''}</p><h3>${escape(ex.name)}</h3><p class="fit-cali-target">${count} sets × ${ex.min}–${ex.max} ${unit}${ex.sides ? ' each side' : ''}</p><p>${escape(ex.cue)}</p><div class="fit-cali-visual"><img src="${escape(exerciseById[ex.demoId].image)}" width="${exerciseById[ex.demoId].imageWidth}" height="${exerciseById[ex.demoId].imageHeight}" alt="${escape(exerciseById[ex.demoId].alt)}" loading="lazy" decoding="async"></div><details class="fit-cali-demo" data-cali-movement><summary>Pictures, examples & guided lesson</summary><p class="fit-small fit-muted">${id === 'push' ? 'Pictures demonstrate the floor push-up; use the wall option described in the lesson for an easier start.' : id === 'sideplank' ? 'Pictures demonstrate the full side plank; the lesson also explains support from the knees.' : id === 'pausebridge' ? 'Follow the bridge demonstration and add a two-second pause at the top.' : 'Follow the illustrated positions, spoken explanation or numbered steps.'}</p>${demo(exerciseById[ex.demoId])}</details><details><summary>Easier option & progression</summary><p><strong>Easier:</strong> ${escape(ex.easy)}</p><p><strong>Progress:</strong> ${escape(ex.progress)}</p></details>
          ${logs.length ? `<ul class="fit-cali-log">${logs.map((log, i) => `<li>Set ${i + 1}: <strong>${log.values.join(' / ')} ${unit}${ex.sides ? ' (left / right)' : ''}</strong> · ${escape(log.variation)}</li>`).join('')}</ul>` : ''}
          ${current ? `<form data-cali-log><p><strong>Log set ${pos.set + 1} of ${count}</strong></p><label>Variation <select name="variation">${ex.options.map(option => `<option${option === (logs.at(-1)?.variation || ex.options[0]) ? ' selected' : ''}>${escape(option)}</option>`).join('')}</select></label><div class="fit-cali-values">${(ex.sides ? ['Left', 'Right'] : ['Completed']).map((side, i) => `<label>${side} ${unit}<input name="value${i}" type="number" min="1" max="300" step="1" required inputmode="numeric" placeholder="Actual ${unit}"></label>`).join('')}</div><p class="fit-small fit-muted">${ex.sides ? 'Complete both sides, then enter each result.' : 'Enter what you actually completed.'} Leave 2–3 good reps in reserve.</p><button type="submit" class="fit-primary">Save set ${pos.set + 1}</button></form>` : ''}</article>`;
      }).join('')}</div>
      ${session?.warmed && !done ? `<aside class="fit-cali-rest" aria-label="Optional recovery timer"><div><strong>Recovery between sets</strong><p data-cali-rest-status role="status"></p></div><output data-cali-clock aria-label="Rest time remaining">01:30</output><div class="fit-actions"><button type="button" data-cali-timer>Start rest timer</button><button type="button" data-cali-reset>Reset to 90 seconds</button></div><p class="fit-small fit-muted">Optional. Pauses when hidden or leaving this page; reload resets it. Timers never log a set.</p></aside>` : ''}
      ${session?.warmed && !done && pos.exercise === 5 ? '<div class="fit-preparation"><h3>Bring the pace down</h3><p>Walk or march gently for about three minutes and let your breathing settle. Add comfortable gentle mobility if you like.</p><button type="button" class="fit-primary" data-cali-finish>Cooldown done · finish session</button></div>' : ''}
      ${done ? '<p><a class="fit-button" href="#progress">Open circuit journal</a> <span class="fit-muted">Calisthenics set logs stay here in this plan.</span></p>' : ''}</section>`;
  }
  function click(event) {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-cali-open')) { pause(); remaining = 90; selected = Number(button.dataset.caliOpen); render(true); }
    else if (button.hasAttribute('data-cali-warm')) {
      const session = state.sessions[selected] || newSession(selected, Number(root.querySelector('[data-cali-sets]')?.value || setCount(schedule[selected].week)));
      updateSession({ ...session, warmed: true }); render(true);
    } else if (button.hasAttribute('data-cali-finish')) { pause(); updateSession(finishSession(state.sessions[selected])); render(true); }
    else if (button.hasAttribute('data-cali-reset')) { pause(); remaining = 90; paintTimer(); }
    else if (button.hasAttribute('data-cali-timer')) {
      if (interval) pause();
      else if (remaining > 0) {
        deadline = Date.now() + remaining * 1000;
        interval = setInterval(() => { remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); if (!remaining) pause(); paintTimer(); }, 200);
      }
      paintTimer();
    }
  }
  function submit(event) {
    const form = event.target.closest('[data-cali-log]');
    if (!form) return;
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = [...form.querySelectorAll('input')].map(input => Number(input.value));
    updateSession(logSet(selected, state.sessions[selected], values, form.elements.variation.value));
    pause(); remaining = 90; render();
    const next = root.querySelector('[data-cali-log] input') || root.querySelector('[data-cali-finish]');
    next?.focus({ preventScroll: true });
  }
  const visibility = () => { if (document.hidden) { pause(); paintTimer(); } };
  root.addEventListener('click', click);
  root.addEventListener('submit', submit);
  document.addEventListener('visibilitychange', visibility);
  render();
  return () => { pause(); disposeDemos(); root.removeEventListener('click', click); root.removeEventListener('submit', submit); document.removeEventListener('visibilitychange', visibility); };
}
