/** Share Studio styles and fonts. Each site owns its imagery. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const source = new URL('../', import.meta.url);
const target = new URL('../../web-tools/', import.meta.url);
const check = process.argv.includes('--check');
const stale = [];

async function sync(from, to, transform) {
  const data = await readFile(new URL(from, source));
  const expected = transform ? Buffer.from(transform(data.toString())) : data;
  const destination = new URL(to, target);
  if (check) {
    const actual = await readFile(destination).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (!actual?.equals(expected)) stale.push(to);
  } else {
    await mkdir(new URL('.', destination), { recursive: true });
    await writeFile(destination, expected);
  }
}

for (const name of ['theme-tokens.css', 'studio.css', 'site-shell.css']) {
  await sync(`css/${name}`, `src/css/${name}`, css =>
    `/* Generated from www/css/${name} by www/scripts/sync-theme.mjs. */\n` +
    css.replace(/^\/\* Canonical cross-site theme\..*?\*\/\n/, '')
      .replaceAll('../assets/fonts/giallo68/', '/fonts/giallo68/'));
}
for (const font of ['bodoni.woff2', 'bodoni-italic.woff2', 'dm-sans.woff2', 'bodonimoda-OFL.txt', 'dmsans-OFL.txt']) {
  await sync(`assets/fonts/giallo68/${font}`, `public/fonts/giallo68/${font}`);
}

if (stale.length) throw new Error(`Outdated Studio files: ${stale.join(', ')}. Run node scripts/sync-theme.mjs.`);
console.log(check ? 'Shared Studio styles and assets match.' : 'Updated Web Tools Studio styles and assets.');
