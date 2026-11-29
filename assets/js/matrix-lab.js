/* Independent animation lab. No network calls and no command execution. */
(() => {
  'use strict';
  const config = { glyphSize: 18, framesPerSecond: 30, fadePerSecond: 5, characterMs: 65, holdMs: 1100, gapMs: 650 };
  const commands = [
    { command: 'whoami', output: 'visitor / curious human' },
    { command: 'ls ./experiments', output: 'digital-rain   blinking-cursor   typewriter' },
    { command: 'cat README.txt', output: 'Canvas paints the rain. CSS blinks. JavaScript types.' },
    { command: 'echo "follow the white rabbit"', output: 'follow the white rabbit' }
  ];
  const glyphs = Array.from('アイウエオカキクケコサシスセソタチツテトナニヌネノ012345789ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  const canvas = document.querySelector('#rain');
  const ctx = canvas.getContext('2d');
  const stage = document.querySelector('.stage');
  const typed = document.querySelector('#typed-command');
  const history = document.querySelector('#terminal-history');
  const toggle = document.querySelector('#toggle-motion');
  const speedInput = document.querySelector('#rain-speed');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = preference.matches;
  let frameId = null, lastTime = null, accumulator = 0;
  let width = 0, height = 0, streams = [], speed = 1;
  let commandIndex = 0, characterCount = 0, phase = 'typing', phaseTime = 0;
  const randomGlyph = () => glyphs[Math.floor(Math.random() * glyphs.length)];

  function resize() {
    const rect = stage.getBoundingClientRect();
    width = rect.width; height = rect.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `${config.glyphSize}px monospace`;
    ctx.textBaseline = 'top';
    streams = Array.from({ length: Math.ceil(width / config.glyphSize) }, (_, i) => ({
      x: i * config.glyphSize, y: Math.random() * height,
      speed: 45 + Math.random() * 65, sinceGlyph: 0
    }));
    ctx.fillStyle = '#030907'; ctx.fillRect(0, 0, width, height);
    // A static scene is useful even when motion is disabled.
    for (const stream of streams) {
      for (let j = 0; j < 9; j++) {
        ctx.fillStyle = `rgba(75, 220, 107, ${0.5 * (1 - j / 9)})`;
        ctx.fillText(randomGlyph(), stream.x, stream.y - j * config.glyphSize);
      }
    }
  }

  function rain(seconds) {
    if (!ctx) return;
    // Exponential fading is independent of the rendering frame rate.
    const fade = 1 - Math.exp(-config.fadePerSecond * seconds);
    ctx.fillStyle = `rgba(3, 9, 7, ${fade})`;
    ctx.fillRect(0, 0, width, height);
    for (const stream of streams) {
      const movement = stream.speed * seconds * speed;
      stream.y += movement; stream.sinceGlyph += movement;
      if (stream.sinceGlyph >= config.glyphSize) {
        stream.sinceGlyph %= config.glyphSize;
        ctx.fillStyle = '#50d76c';
        ctx.fillText(randomGlyph(), stream.x, stream.y - config.glyphSize);
        ctx.fillStyle = '#c5ffd0';
        ctx.fillText(randomGlyph(), stream.x, stream.y);
      }
      if (stream.y > height + 200) { stream.y = -Math.random() * height * 0.5; stream.sinceGlyph = 0; }
    }
  }

  function addHistory(entry) {
    const row = document.createElement('div');
    const command = document.createElement('div'); command.className = 'history-command';
    command.textContent = `$ ${entry.command}`;
    const output = document.createElement('div'); output.className = 'history-output';
    output.textContent = entry.output;
    row.append(command, output); history.append(row);
    while (history.children.length > 8) history.firstElementChild.remove();
  }

  function terminal(milliseconds) {
    phaseTime += milliseconds;
    const entry = commands[commandIndex];
    if (phase === 'typing') {
      while (phaseTime >= config.characterMs && characterCount < entry.command.length) {
        phaseTime -= config.characterMs; characterCount++;
      }
      typed.textContent = entry.command.slice(0, characterCount);
      if (characterCount === entry.command.length) { phase = 'hold'; phaseTime = 0; }
    } else if (phase === 'hold' && phaseTime >= config.holdMs) {
      addHistory(entry); typed.textContent = ''; phase = 'gap'; phaseTime = 0;
    } else if (phase === 'gap' && phaseTime >= config.gapMs) {
      commandIndex = (commandIndex + 1) % commands.length;
      characterCount = 0; phase = 'typing'; phaseTime = 0;
    }
  }

  function frame(time) {
    frameId = null;
    if (paused || document.hidden) return;
    const elapsed = lastTime === null ? 0 : Math.min(time - lastTime, 100);
    lastTime = time; accumulator += elapsed;
    if (accumulator >= 1000 / config.framesPerSecond) {
      rain(accumulator / 1000); terminal(accumulator); accumulator = 0;
    }
    frameId = requestAnimationFrame(frame);
  }

  function synchronize() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null; lastTime = null; accumulator = 0;
    const stopped = paused || document.hidden;
    document.body.classList.toggle('motion-paused', stopped);
    document.body.classList.toggle('motion-enabled', !stopped);
    toggle.textContent = paused ? 'Play animations' : 'Pause animations';
    toggle.setAttribute('aria-pressed', String(paused));
    document.querySelector('#motion-status').textContent = stopped ? 'PAUSED' : 'RUNNING / 30 FPS';
    if (!stopped) frameId = requestAnimationFrame(frame);
  }

  toggle.addEventListener('click', () => { paused = !paused; synchronize(); });
  speedInput.addEventListener('input', () => {
    speed = Number(speedInput.value);
    document.querySelector('#speed-value').textContent = `${speed.toFixed(2).replace(/0$/, '')}×`;
  });
  document.querySelector('#restart-terminal').addEventListener('click', () => {
    commandIndex = 0; characterCount = 0; phase = 'typing'; phaseTime = 0;
    history.replaceChildren(); typed.textContent = paused ? commands[0].command : '';
    if (paused) { characterCount = commands[0].command.length; phase = 'hold'; }
  });
  document.addEventListener('visibilitychange', synchronize);
  preference.addEventListener('change', event => { paused = event.matches; synchronize(); });
  if (paused) {
    typed.textContent = commands[0].command;
    characterCount = commands[0].command.length; phase = 'hold';
    document.querySelector('#motion-note').textContent = 'Reduced motion is enabled: this scene starts still. Choose Play animations to opt in.';
  }
  new ResizeObserver(resize).observe(stage);
  resize(); synchronize();
})();
