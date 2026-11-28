/** Presentation only. The player consumes the same text shown in the transcript. */
export function renderLesson(lesson, media, escapeHtml) {
  const e = escapeHtml;
  const stages = lesson.stages.map((stage, index) => ({ ...stage, ...media[index] }));
  return `<section class="fit-lesson" data-lesson data-lesson-completion="${e(lesson.completion)}" data-lesson-stages="${e(JSON.stringify(stages))}" aria-label="${e(lesson.title)}">
    <header class="fit-lesson-header"><p class="fit-eyebrow">Guided lesson · ${stages.length} stages · ${e(lesson.kind)}</p><h2>${e(lesson.title)}</h2><p class="fit-small fit-muted">Learn at your own pace. Lesson playback is separate from workout timing.</p><p class="fit-small fit-muted">${e(lesson.visualNote)} Synthesized narration.</p></header>
    <img class="fit-lesson-image" data-lesson-image src="${e(stages[0].image)}" width="${stages[0].width}" height="${stages[0].height}" alt="${e(stages[0].visualLabel || stages[0].title + '. ' + stages[0].side)}" decoding="async">
    <p class="fit-small fit-muted" data-lesson-visual>Picture reference: ${e(stages[0].visualLabel || stages[0].title)}</p>
    <div class="fit-lesson-caption"><p class="fit-eyebrow" data-lesson-position>Step 1 of ${stages.length} · ${e(stages[0].side)}</p><h3 data-lesson-title>${e(stages[0].title)}</h3><p data-lesson-caption>${e(stages[0].text)}</p></div>
    <div class="fit-lesson-controls" role="group" aria-label="Lesson playback"><button type="button" data-lesson-play aria-pressed="false">Play lesson</button><button type="button" data-lesson-replay>Replay this step</button><button type="button" data-lesson-reset>Restart</button></div>
    <div class="fit-lesson-controls" role="group" aria-label="Lesson steps"><button type="button" data-lesson-previous disabled>← Previous step</button><button type="button" data-lesson-next>Next step →</button></div>
    <div class="fit-lesson-settings"><label><input type="checkbox" data-lesson-narration checked> Spoken explanation</label><label>Narration speed <select data-lesson-speed><option value="0.75">0.75×</option><option value="1" selected>1×</option></select></label></div>
    <p class="fit-small fit-muted" data-lesson-status role="status">Select Play for the narrated lesson, or use Next step to explore the pictures.</p>
    <audio data-lesson-audio preload="none" aria-hidden="true"></audio>
    <details class="fit-lesson-transcript"><summary>Read the complete explanation</summary><ol>${stages.map(stage => `<li><strong>${e(stage.title)}</strong><p>${e(stage.text)}</p></li>`).join('')}</ol></details>
  </section>`;
}
