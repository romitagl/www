/** Audio-ended events drive the lesson, not an unrelated animation/workout clock. */
export function mountLesson(container) {
  const root = container.querySelector('[data-lesson]');
  if (!root) return () => {};
  const stages = JSON.parse(root.dataset.lessonStages);
  const find = name => root.querySelector(`[data-lesson-${name}]`);
  const image = find('image'), audio = find('audio'), play = find('play');
  const previous = find('previous'), next = find('next');
  const narration = find('narration'), speed = find('speed'), status = find('status');
  const doc = root.ownerDocument;
  const cleanups = [];
  let index = 0, playing = false, started = false, completed = false, disposed = false;
  let revision = 0, mode = 'lesson', pending = null, timer;
  const listen = (target, event, handler) => {
    target.addEventListener(event, handler);
    cleanups.push(() => target.removeEventListener(event, handler));
  };
  function controls() {
    play.textContent = playing ? 'Pause lesson' : completed ? 'Replay lesson' : started ? 'Resume lesson' : 'Play lesson';
    play.setAttribute('aria-pressed', String(playing));
    previous.disabled = index === 0;
    next.disabled = index === stages.length - 1;
    speed.disabled = !narration.checked;
  }
  function clearPending() { clearTimeout(timer); timer = undefined; pending = null; }
  function schedule(callback, milliseconds) {
    clearTimeout(timer);
    pending = { callback, remaining: milliseconds, deadline: Date.now() + milliseconds };
    timer = setTimeout(() => { pending = null; timer = undefined; callback(); }, milliseconds);
  }
  function pause() {
    revision++;
    playing = false;
    audio.pause();
    if (pending) {
      clearTimeout(timer); timer = undefined;
      pending.remaining = Math.max(0, pending.deadline - Date.now());
    }
    controls();
  }
  function showStage() {
    const stage = stages[index];
    image.src = stage.image;
    image.width = stage.width; image.height = stage.height;
    image.alt = stage.visualLabel || `${stage.title}. ${stage.side}`;
    find('visual').textContent = `Picture reference: ${stage.visualLabel || stage.title}`;
    find('position').textContent = `Step ${index + 1} of ${stages.length} · ${stage.side}`;
    find('title').textContent = stage.title;
    find('caption').textContent = stage.text;
    audio.src = stage.audio;
    audio.playbackRate = Number(speed.value);
    audio.load();
    controls();
  }
  function advance() {
    if (!playing || disposed) return;
    if (mode === 'step' || index === stages.length - 1) {
      pause(); started = false;
      completed = mode === 'lesson' && index === stages.length - 1;
      status.textContent = completed ? `Lesson complete. ${root.dataset.lessonCompletion}` : 'Step explained. Explore another step or play the full lesson.';
      controls();
      return;
    }
    index++; showStage(); start();
  }
  function unavailable() {
    pause(); clearPending();
    status.textContent = 'Narration is unavailable. Turn off Spoken explanation to play with captions, or use the step controls.';
  }
  async function start() {
    if (disposed || doc.hidden) return;
    playing = true; started = true; completed = false;
    const token = ++revision;
    controls();
    status.textContent = narration.checked ? 'Playing the spoken explanation for the current step.' : 'Playing with captions. Pause whenever you need more time.';
    try {
      if (image.decode) await image.decode();
      if (disposed || !playing || token !== revision) return;
      if (pending) { schedule(pending.callback, pending.remaining); return; }
      if (narration.checked) await audio.play();
      else schedule(advance, Math.max(5000, stages[index].durationMs / Number(speed.value)));
    } catch {
      if (disposed || token !== revision) return;
      unavailable();
    }
  }
  function selectStep(target) {
    pause(); clearPending();
    index = Math.max(0, Math.min(stages.length - 1, target));
    started = false; completed = false; mode = 'lesson';
    showStage();
    status.textContent = `Step ${index + 1} of ${stages.length}. Read the caption or select Replay this step to hear it.`;
  }
  listen(play, 'click', () => {
    if (playing) { pause(); status.textContent = 'Paused. Resume when ready.'; return; }
    if (completed) selectStep(0);
    mode = 'lesson'; start();
  });
  listen(find('replay'), 'click', () => {
    pause(); clearPending(); audio.currentTime = 0; mode = 'step'; start();
  });
  listen(find('reset'), 'click', () => selectStep(0));
  listen(previous, 'click', () => selectStep(index - 1));
  listen(next, 'click', () => selectStep(index + 1));
  listen(narration, 'change', () => {
    pause(); clearPending(); audio.currentTime = 0;
    status.textContent = narration.checked ? 'Spoken explanation enabled. Select Play to continue.' : 'Sound off. Select Play for captions or use the step controls.';
  });
  listen(speed, 'change', () => { audio.playbackRate = Number(speed.value); });
  listen(audio, 'ended', () => { if (playing && narration.checked) schedule(advance, 800); });
  listen(audio, 'error', () => { if (playing && narration.checked) unavailable(); });
  listen(image, 'error', () => { pause(); status.textContent = 'This image could not load. The full written explanation is available below.'; });
  listen(doc, 'visibilitychange', () => {
    if (doc.hidden && playing) { pause(); status.textContent = 'Paused while the page is hidden. Resume when ready.'; }
  });
  showStage();
  return () => {
    disposed = true; pause(); clearPending();
    cleanups.forEach(cleanup => cleanup());
    audio.removeAttribute('src'); audio.load();
  };
}
