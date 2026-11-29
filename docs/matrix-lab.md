# Matrix animation lab

Open `matrix-lab.html` directly, or serve the website normally. Its outer shell shares the site navigation and studio theme; the animation implementation remains independent and adds no framework or remote asset dependency. It remains unlisted pending a separate release review. Existing deployment copies its HTML, CSS and JavaScript automatically. No commands are executed. This change does not publish automatically until committed and pushed.

## Files and reuse

- `matrix-lab.html`: semantic page, demo controls, terminal markup and implementation explanations.
- `css/matrix-lab.css`: responsive layout, green palette, cursor keyframes and reduced-motion rules.
- `assets/js/matrix-lab.js`: rain state, typing state and shared animation clock.

Copy all three files with their relative paths intact. Update the element selectors if embedding the demo elsewhere. The page's source-file links expose the complete implementation without a bundler.

## Digital rain

The rain and terminal occupy separate panels, with the terminal below the rain. The shared controls pause both effects; Replay resets only the terminal. A decorative canvas covers the rain stage. `resize()` measures CSS dimensions and allocates a bitmap at up to twice that resolution for high-density displays. `setTransform()` allows drawing in CSS pixels. Resizing clears the canvas and regenerates streams, so each column fits the new width.

Each stream has x/y coordinates, speed and a distance accumulator. Motion uses speed in pixels per second multiplied by elapsed seconds and the slider multiplier. The distance accumulator prevents stamping glyphs on every tiny movement. Every frame paints translucent black over existing pixels, then draws green characters and a pale head. The opacity formula `1 - exp(-fadePerSecond * seconds)` keeps trail decay consistent across frame rates. This is a visual simulation; glyphs change as the stream advances rather than representing readable text.

Change `glyphSize` for density, `fadePerSecond` for trail duration (lower = longer), the glyph alphabet for appearance, or the speed range in `resize()` for individual streams. The slider changes motion speed, not the fade rate.

## Terminal state machine

`commands` contains safe strings with illustrative responses. JavaScript inserts them through `textContent`, never HTML or shell execution.

The state sequence is **typing → hold → gap → typing**. Typing consumes elapsed milliseconds and advances `characterCount`, showing a slice of the command. Hold leaves the completed command visible. Next, the command and response are appended to history; gap briefly leaves an empty prompt before the next command. The sequence loops. Edit `characterMs`, `holdMs` and `gapMs` to change timing. Replay clears state and history while respecting Pause.

The cursor is an inline span. A one-second `steps(1, end)` CSS animation switches opacity between visible and invisible; stepped timing avoids fading. Its height and baseline offset align it with the text. `motion-paused` freezes its CSS clock. Reduced-motion CSS disables blinking unless the user explicitly enables animation.

## Lifecycle and accessibility

One requestAnimationFrame loop supplies both effects, with drawing capped at 30 fps. Elapsed time is clamped to 100 milliseconds, deliberately avoiding a large jump after a stall. Pausing or hiding the document cancels the scheduled frame and resets the clock. Resuming starts one new loop. The terminal retains eight entries; its viewport is height-limited to keep the canvas stable.

Reduced-motion preference is checked at startup and watched for changes. The controls remain real keyboard-accessible buttons and a labelled range input. Decorative canvas and changing terminal characters are excluded from the accessibility tree, so assistive technology does not announce every character. Static explanations and the terminal's purpose remain available. A solid terminal background keeps text readable over rain. Without JavaScript, the implementation notes still work.

If converting this into a mounted component, disconnect the ResizeObserver, cancel the frame and remove document/media-query listeners on unmount. For a full-page screensaver, make the canvas stage viewport-sized, retain a reachable Pause button and preserve reduced-motion behaviour.

## Verification

Run `node --check assets/js/matrix-lab.js`. Check Pause/Play, Replay while running and paused, the speed slider, tab visibility changes, reduced-motion startup and narrow layouts. Confirm no more than one frame callback is active and history stays bounded. Canvas pixels and font appearance require visual inspection in a real browser.

## References

- [Canvas tutorial](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial)
- [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
- [devicePixelRatio](https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio)
- [prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)
