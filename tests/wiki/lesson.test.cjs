const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const {JSDOM} = require('jsdom');
const flush = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };

async function fixture(t, exerciseId = 'reverse-lunge') {
  const {lessons} = await import('../../assets/js/fitness/lessons.mjs');
  const {lessonMedia} = await import('../../assets/js/fitness/lesson-media.mjs');
  const {renderLesson} = await import('../../assets/js/fitness/lesson-view.mjs');
  const {escapeHtml} = await import('../../assets/js/fitness/views.mjs');
  const {mountLesson} = await import('../../assets/js/fitness/lesson.mjs');
  const dom = new JSDOM(renderLesson(lessons[exerciseId], lessonMedia[exerciseId], escapeHtml), {url:'http://localhost/fitness.html',pretendToBeVisual:true});
  const doc = dom.window.document;
  const get = name => doc.querySelector(`[data-lesson-${name}]`);
  const audio = get('audio');
  let plays = 0, pauses = 0;
  audio.play = () => { plays++; return Promise.resolve(); };
  audio.pause = () => { pauses++; };
  audio.load = () => {};
  get('image').decode = () => Promise.resolve();
  const dispose = mountLesson(doc);
  t.after(() => { dispose(); dom.window.close(); });
  return {dom,doc,get,audio,dispose, get plays(){return plays;},get pauses(){return pauses;}};
}

test('pilot has eight pictured stages and narration matching every visible caption', async () => {
  const {lessons} = await import('../../assets/js/fitness/lessons.mjs');
  const {lessonMedia} = await import('../../assets/js/fitness/lesson-media.mjs');
  const lesson=lessons['reverse-lunge'], media=lessonMedia['reverse-lunge'];
  assert.equal(lesson.stages.length,8); assert.equal(media.length,8);
  for(const [index,item] of media.entries()) {
    assert.equal(crypto.createHash('sha256').update(lesson.stages[index].text).digest('hex'),item.textSha256);
    assert.ok(item.durationMs>1000);
    for(const key of ['audio','image']) assert.ok(fs.statSync(item[key]).size>1000);
  }
  assert.match(lesson.stages[1].text,/right foot backward/);
  assert.match(lesson.stages[5].text,/left foot backward/);
  assert.match(lesson.stages[4].text,/one repetition/);
});

test('narration starts explicitly and advances from audio completion, not a fixed animation timer', async t => {
  t.mock.timers.enable({apis:['setTimeout','Date']});
  const f=await fixture(t);
  assert.equal(f.plays,0);
  f.get('play').click(); await flush();
  assert.equal(f.plays,1);
  assert.match(f.audio.src,/step-01.mp3$/);
  t.mock.timers.tick(60000);
  assert.match(f.get('position').textContent,/Step 1 of 8/);
  f.audio.dispatchEvent(new f.dom.window.Event('ended'));
  t.mock.timers.tick(799);assert.match(f.get('position').textContent,/Step 1 of 8/);
  t.mock.timers.tick(1);await flush();
  assert.match(f.get('position').textContent,/Step 2 of 8/);
  assert.match(f.audio.src,/step-02.mp3$/);
  assert.match(f.get('caption').textContent,/right foot backward/);
});

test('pause/resume retains the audio position; manual steps pause and replace all synchronized content', async t => {
  const f=await fixture(t);
  f.get('play').click();await flush();
  f.audio.currentTime=1.25;
  f.get('play').click();assert.equal(f.audio.currentTime,1.25);
  assert.equal(f.get('play').textContent,'Resume lesson');
  f.get('play').click();await flush();assert.equal(f.audio.currentTime,1.25);
  f.get('next').click();assert.equal(f.get('play').getAttribute('aria-pressed'),'false');
  assert.match(f.get('image').src,/step-02.jpg$/);assert.match(f.audio.src,/step-02.mp3$/);
  assert.match(f.get('caption').textContent,/right foot backward/);
  for(let i=0;i<6;i++)f.get('next').click();
  assert.equal(f.get('next').disabled,true);
  f.get('reset').click();assert.match(f.get('position').textContent,/Step 1 of 8/);
});

test('single-step replay stays on that pose and hiding the page stops playback', async t => {
  t.mock.timers.enable({apis:['setTimeout','Date']});
  const f=await fixture(t);
  f.get('replay').click();await flush();
  f.audio.dispatchEvent(new f.dom.window.Event('ended'));t.mock.timers.tick(800);await flush();
  assert.match(f.get('position').textContent,/Step 1 of 8/);assert.equal(f.get('play').getAttribute('aria-pressed'),'false');
  f.get('play').click();await flush();
  Object.defineProperty(f.doc,'hidden',{configurable:true,value:true});
  f.doc.dispatchEvent(new f.dom.window.Event('visibilitychange'));
  assert.equal(f.get('play').getAttribute('aria-pressed'),'false');
  const plays=f.plays;f.dispose();f.get('play').click();await flush();assert.equal(f.plays,plays);
});

test('audio failures keep captions and manual steps usable; captions-only mode can advance', async t => {
  t.mock.timers.enable({apis:['setTimeout','Date']});
  const f=await fixture(t);
  f.audio.play=()=>Promise.reject(new Error('blocked'));
  f.get('play').click();await flush();
  assert.match(f.get('status').textContent,/Narration is unavailable/);
  f.get('narration').checked=false;f.get('narration').dispatchEvent(new f.dom.window.Event('change'));
  f.get('play').click();await flush();t.mock.timers.tick(30000);await flush();
  assert.match(f.get('position').textContent,/Step 2 of 8/);
  assert.equal(f.get('speed').disabled,true);
});

test('finishing the last explanation stops and Replay lesson returns to the start', async t => {
  t.mock.timers.enable({apis:['setTimeout','Date']});
  const f=await fixture(t);
  for(let i=0;i<7;i++)f.get('next').click();
  f.get('play').click();await flush();
  f.audio.dispatchEvent(new f.dom.window.Event('ended'));t.mock.timers.tick(800);await flush();
  assert.equal(f.get('play').textContent,'Replay lesson');
  assert.match(f.get('status').textContent,/Lesson complete/);
  f.get('play').click();await flush();
  assert.match(f.get('position').textContent,/Step 1 of 8/);
});

test('changing stages during an image load cancels the stale narration start', async t => {
  const f=await fixture(t);
  let resolve;
  f.get('image').decode=()=>new Promise(done=>{resolve=done;});
  f.get('play').click();
  f.get('next').click();
  resolve();await flush();
  assert.equal(f.plays,0);
  assert.match(f.get('position').textContent,/Step 2 of 8/);
});

test('every catalog exercise has a complete lesson with matching, intact local media', async () => {
  const {exercises} = await import('../../assets/js/fitness/catalog.mjs');
  const {lessons} = await import('../../assets/js/fitness/lessons.mjs');
  const {lessonMedia} = await import('../../assets/js/fitness/lesson-media.mjs');
  const {libraryView,exerciseView} = await import('../../assets/js/fitness/views.mjs');
  assert.deepEqual(Object.keys(lessons).sort(),exercises.map(item=>item.id).sort());
  assert.deepEqual(Object.keys(lessonMedia).sort(),Object.keys(lessons).sort());
  const library = new JSDOM(libraryView());
  assert.equal(library.window.document.querySelectorAll('.fit-gif-badge').length,exercises.length);
  library.window.close();
  for(const exercise of exercises) {
    const lesson=lessons[exercise.id], media=lessonMedia[exercise.id];
    assert.equal(lesson.stages.length,8,exercise.id);
    assert.equal(media.length,lesson.stages.length,exercise.id);
    const dom = new JSDOM(exerciseView(exercise));
    assert.equal(dom.window.document.querySelectorAll('[data-lesson]').length,1);
    assert.equal(dom.window.document.querySelectorAll('[data-lesson-audio][autoplay]').length,0);
    assert.equal(dom.window.document.querySelectorAll('.fit-lesson-transcript li').length,8);
    for(const [index,item] of media.entries()) {
      assert.equal(crypto.createHash('sha256').update(lesson.stages[index].text).digest('hex'),item.textSha256,`${exercise.id}: spoken and visible text`);
      assert.ok(item.durationMs>1000 && item.durationMs<30000,`${exercise.id}: useful clip duration`);
      assert.ok(item.width>0 && item.height>0);
      for(const key of ['audio','image']) {
        assert.ok(item[key].startsWith(`assets/media/fitness/lessons/${exercise.id}/`));
        const bytes=fs.readFileSync(item[key]);
        assert.ok(bytes.length>1000);
        assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),item[`${key}Sha256`]);
      }
    }
    dom.window.close();
  }
});

test('all lessons keep picture, caption and audio aligned when stepped manually', async t => {
  const {lessons} = await import('../../assets/js/fitness/lessons.mjs');
  const {lessonMedia} = await import('../../assets/js/fitness/lesson-media.mjs');
  for(const [id,lesson] of Object.entries(lessons)) {
    const f=await fixture(t,id);
    for(const [index,stage] of lesson.stages.entries()) {
      assert.equal(f.get('caption').textContent,stage.text,id);
      assert.equal(f.get('title').textContent,stage.title,id);
      assert.equal(f.get('image').getAttribute('src'),lessonMedia[id][index].image,id);
      assert.equal(f.audio.getAttribute('src'),lessonMedia[id][index].audio,id);
      assert.equal(f.get('image').alt,stage.visualLabel || `${stage.title}. ${stage.side}`);
      assert.equal(f.plays,0,'manual navigation never starts speech');
      f.get('next').click();
    }
    assert.equal(f.get('next').disabled,true);
    f.dispose();
  }
});

test('hold lessons finish with hold guidance and do not claim standing repetitions', async t => {
  t.mock.timers.enable({apis:['setTimeout','Date']});
  const {lessons} = await import('../../assets/js/fitness/lessons.mjs');
  const holdIds=['side-plank','suitcase-hold','forearm-plank','squat-hold','single-leg-balance','single-leg-squat-hold'];
  for(const id of holdIds) {
    assert.equal(lessons[id].kind,'hold');
    const f=await fixture(t,id);
    for(let i=0;i<7;i++) f.get('next').click();
    f.get('play').click();await flush();
    f.audio.dispatchEvent(new f.dom.window.Event('ended'));
    t.mock.timers.tick(800);await flush();
    assert.match(f.get('status').textContent,/Lesson complete.*hold.*time/);
    assert.doesNotMatch(f.get('status').textContent,/repetition|return to standing/);
    assert.equal(f.get('play').textContent,'Replay lesson');
    f.dispose();
  }
});

test('workout targets retain circuit overrides while shared narration stays dose independent', async () => {
  const {exerciseById} = await import('../../assets/js/fitness/catalog.mjs');
  const {exerciseView} = await import('../../assets/js/fitness/views.mjs');
  const {lessons} = await import('../../assets/js/fitness/lessons.mjs');
  const cases=[['squat','pdf-b','20 reps'],['push-up','pdf-a','12 reps'],['sit-up','pdf-c','8 reps'],['side-plank','pdf-b','30 seconds per side'],['single-leg-balance','pdf-a','15 seconds']];
  for(const [id,circuit,target] of cases) {
    const dom=new JSDOM(exerciseView(exerciseById[id],circuit));
    assert.ok(dom.window.document.querySelector('.fit-instructions').textContent.includes(target));
    const text=lessons[id].stages.map(stage=>stage.text).join(' ');
    assert.match(text,/current workout|workout screen/);
    assert.doesNotMatch(text,/\b(?:8|10|12|15|20|30|45|60)\s+(?:reps|repetitions|seconds)\b/);
    dom.window.close();
  }
  const squat=new JSDOM(exerciseView(exerciseById.squat));
  assert.doesNotMatch(squat.window.document.querySelector('.fit-lesson-header').textContent,/both sides|ankle|bands/);
  assert.match(squat.window.document.querySelector('.fit-lesson-header').textContent,/2 key-position illustrations/);
  squat.window.close();
});
