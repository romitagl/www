# Studio on romitagl.com

The homepage and interior pages share the paper background, gold accents, Bodoni Moda headings and DM Sans text. The standalone Vespa and FIAT experiences keep their own presentation. Review locally before publishing any change.

## Styles and navigation

- Load `css/studio.css` first. It declares the fonts, palette, breakpoints, page width, headings and common links. It imports `css/site-shell.css` for the masthead, menus and footer.
- Load each page’s stylesheet next. The Wiki and FIAT guides have their own reading layouts and print rules. The two unlisted coding demos share `css/site-content.css`, with additional rules for the Matrix lab in `css/matrix-lab.css`.
- The homepage uses static navigation and tool links. `assets/js/home.js` handles search and filtering. `assets/js/home-layout.js` handles the mobile menu and list or grid controls.
- `components.js` fills the navigation and footer on interior pages. The guide language switch also updates those menus. The Wiki and Rider Fit keep their own fragment navigation.
- `assets/js/wiki.js` renders Markdown using the local Marked library, sanitizes content and builds the topic index. Search matches individual quotes and list entries. Heading matches include their subsections. Expanded articles have no height limit.
- `fiat500l-wiki.html` is the bilingual source. Run `node scripts/build-fiat500l-locales.mjs` after edits to refresh its directory and generate `fiat500l-wiki-it.html`.
- The protected `fiat500L.html` experience is independent of the owner guides. Keep it out of shared layout changes and preview rewriting. Its original SHA-256 is `9091a32fbe1acae0a4d023d6e479d14a49104318e8c0d7f708b89dc1736b2cd4`.

## Independent sites

- `../web-tools/src/toolCatalog.js` supplies tool names, URLs, descriptions, categories and search terms. Run `node scripts/sync-tool-catalog.mjs` in `www` after catalog changes. This refreshes `index.html` and the generated link block in `components.js`.
- Web Tools has an independent React build and its own imagery. Run `node scripts/sync-theme.mjs` to copy the Studio and navigation styles, Web Tools palette aliases, fonts and licenses into that repository. Use `--check` to verify the copies.
- Web Games is reached through the existing Word Association Challenge link.

## Local review

```sh
# In ../web-tools:
npm ci
npm test
npm run build

# In www:
npm ci --prefix tests/wiki
node --test tests/wiki/*.test.cjs tests/fitness/*.test.mjs
node scripts/check-fitness.mjs
node scripts/build-fiat500l-locales.mjs --check
node scripts/check-fiat500l-seo.mjs
node scripts/sync-theme.mjs --check
node scripts/sync-tool-catalog.mjs --check
python3 scripts/check-site-links.py --report /tmp/site-link-audit.json
python3 scripts/preview-site.py
```

Open [the local review directory](http://127.0.0.1:8766/__review/) in Chrome or the ChatGPT in-app browser. Select a page name for the full layout or **Phone** to load it at up to 390 pixels wide. The review directory is served only by the local preview script.

The server binds to loopback. The main site on port 8766 serves the checkout directly and Web Tools on 8767 serves its existing build. A preview-only script routes links between these two sites and loads local Markdown snapshots from `../www-wiki`. External destinations and third-party media may still access the internet. The protected FIAT experience is served unchanged.
