/** Generate www's static catalog from the sibling Web Tools repository. */
import { readFile, writeFile } from 'node:fs/promises';
import { categories, tools, toolPath } from '../../web-tools/src/toolCatalog.js';
import { buildPublicUrl } from '../../web-tools/src/seoData.js';

const homeFile = new URL('../index.html', import.meta.url);
const componentsFile = new URL('../components.js', import.meta.url);
const [home, components] = await Promise.all([readFile(homeFile, 'utf8'), readFile(componentsFile, 'utf8')]);

// Keep the parent site's existing icon style, with a default for new tools.
const icons = {
  FileText: '<path d="M14 2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V6z"/><path d="M14 2v4h4M8 10h4M8 14h5M9 22h11a2 2 0 0 0 2-2V9"/>',
  Scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.2 8.2 20 20M8.2 15.8 20 4"/>',
  FileDown: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 11l3 3 3-3M12 9v5M9 19l3-3 3 3"/>',
  Film: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m10 8 6 4-6 4zM3 7h3M3 12h3M3 17h3M18 7h3M18 12h3M18 17h3"/>',
  Video: '<path d="M4 18a9 9 0 1 1 16 0M5 8l2 2M12 3v3M19 8l-2 2M12 16l5-5"/><circle cx="12" cy="16" r="2"/>',
  QrCode: '<path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h3v3h-3zM21 15v3M18 21h3M12 3v3M3 12h3M12 12h3M12 18v3"/>',
  Code: '<path d="m8 6-6 6 6 6M16 6l6 6-6 6M14 3l-4 18"/>',
  FileCode: '<path d="M4 7h16M16 3l4 4-4 4M20 17H4M8 13l-4 4 4 4"/>',
  Network: '<rect x="8" y="2" width="8" height="6" rx="1"/><rect x="2" y="16" width="7" height="6" rx="1"/><rect x="15" y="16" width="7" height="6" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>',
  Globe: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20M4 6h16M4 18h16"/>',
};

const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));

function displayCategory(tool) {
  if (tool.experimental) return 'Experimental · Beta';
  if (tool.icon === 'Network') return 'Network';
  if (tool.category === 'developer') return 'Developer';
  return categoryNames.get(tool.category);
}

const catalog = tools.map(tool => ({
  ...tool,
  url: buildPublicUrl(toolPath(tool)),
  label: displayCategory(tool),
}));

function escapeHtml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function renderCard(tool) {
  const category = escapeHtml(tool.label);
  return `            <a class="tool" data-category="${category}" data-search="${escapeHtml(tool.tags.join(' '))}" href="${escapeHtml(tool.url)}">
              <div class="tool-top">
                <span class="tool-icon">
                  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[tool.icon] ?? icons.FileText}</svg>
                </span>
                <span class="arrow">↗</span>
              </div>
              <h3>${escapeHtml(tool.name)}</h3>
              <p>${escapeHtml(tool.description)}</p>
              <small>${category}</small>
            </a>`;
}

function updateSection(source, opening, closing, update) {
  const start = source.indexOf(opening);
  const end = source.indexOf(closing, start + opening.length);
  if (start === -1 || end === -1) throw new Error(`Missing catalog section: ${opening}`);
  const contentStart = start + opening.length;
  return source.slice(0, contentStart) + update(source.slice(contentStart, end)) + source.slice(end);
}

const labels = new Set(catalog.map(tool => tool.label));
const preferredOrder = ['Documents', 'Media', 'QR codes', 'Network', 'Experimental · Beta', 'Developer'];
const filterLabels = ['All', ...[...new Set([...preferredOrder, ...labels])].filter(label => labels.has(label))];
const filters = filterLabels.map(label => {
  const text = label === 'Experimental · Beta' ? 'Experimental' : label;
  return `              <button type="button" data-filter="${escapeHtml(label)}" aria-pressed="${label === 'All'}">${escapeHtml(text)}</button>`;
});

let updatedHome = updateSection(home, '<script id="homepage-schema" type="application/ld+json">', '</script>', content => {
  const schema = JSON.parse(content);
  schema.hasPart = catalog.map(({ name, url }) => ({ '@type': 'WebApplication', name, url }));
  const json = JSON.stringify(schema, null, 2).replaceAll('<', '\\u003c');
  return `\n${json.split('\n').map(line => `    ${line}`).join('\n')}\n  `;
});
updatedHome = updateSection(updatedHome, '<span class="pill" data-tool-count>', '</span>', () => `${catalog.length} free browser tools ↗`);
updatedHome = updateSection(updatedHome, '<!-- BEGIN GENERATED TOOL FILTERS -->', '<!-- END GENERATED TOOL FILTERS -->', () => `\n${filters.join('\n')}\n              `);
updatedHome = updateSection(updatedHome, '<!-- BEGIN GENERATED TOOL CARDS -->', '<!-- END GENERATED TOOL CARDS -->', () => `\n${catalog.map(renderCard).join('\n')}\n            `);

const navigation = catalog.map(({ name, url, experimental }) => {
  const label = experimental ? `${name} · Beta` : name;
  return `      [${JSON.stringify(label)}, ${JSON.stringify(url)}],`;
});
const updatedComponents = updateSection(components, '// BEGIN GENERATED TOOL LINKS', '// END GENERATED TOOL LINKS', () => `\n${navigation.join('\n')}\n      `);

const outputs = [[homeFile, home, updatedHome], [componentsFile, components, updatedComponents]];
const stale = outputs.filter(([, current, generated]) => current !== generated);
if (process.argv.includes('--check') && stale.length) {
  const names = stale.map(([file]) => file.pathname.split('/').pop());
  console.error(`${names.join(', ')} need a tool catalog refresh. Run node scripts/sync-tool-catalog.mjs.`);
  process.exitCode = 1;
} else if (stale.length) {
  await Promise.all(stale.map(([file, , generated]) => writeFile(file, generated)));
  console.log('Updated the homepage and shared navigation from Web Tools.');
} else {
  console.log('The parent site matches the Web Tools catalog.');
}
