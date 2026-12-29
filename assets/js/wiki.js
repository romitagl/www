// Tab initialization
        document.addEventListener("DOMContentLoaded", function () {
            // Preserve published bookmarks while Fitness has its own destination.
            if (window.location.hash === "#fitness") { window.location.replace("fitness.html"); return; }
            // Global storage for tags and categories
            window.wikiData = {
                currentTab: 'wisdom',
                tags: new Set(),
                categories: new Set(),
                activeFilters: {
                    wisdom: new Set(),
                    resources: new Set(),
                    motors: new Set()
                },
                tagCounts: {
                    wisdom: {},
                    resources: {},
                    motors: {}
                }
            };

            // Initialize tab functionality
            initTabs();

            // Initialize tag filter
            initTagFilter();

            // Load the active tab
            loadActiveTab();
        });

        // Shared tab activation handles direct links, keyboard input and browser history.
        function initTabs() {
            // The fragment identifies the selected collection. Skipping navigation
            // must leave it intact, including the current search and filters.
            document.querySelector('.studio-skip').addEventListener('click', event => {
                event.preventDefault();
                document.getElementById('main-content').focus();
            });
            const tabs = [...document.querySelectorAll('.tab-item')];
            for (const [index, tab] of tabs.entries()) {
                tab.addEventListener('click', () => {
                    const hash = '#' + tab.dataset.tab;
                    if (window.location.hash === hash) loadActiveTab();
                    else window.location.hash = hash;
                });
                tab.addEventListener('keydown', event => {
                    let next;
                    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
                    else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
                    else if (event.key === 'Home') next = 0;
                    else if (event.key === 'End') next = tabs.length - 1;
                    else return;
                    event.preventDefault();
                    tabs[next].focus();
                    tabs[next].click();
                });
            }
            window.addEventListener('hashchange', loadActiveTab);
        }

        function loadActiveTab() {
            const requested = window.location.hash.slice(1);
            if (requested === 'fitness') { window.location.replace('fitness.html'); return; }
            const validTabs = ['wisdom', 'resources', 'motors'];
            const tabId = validTabs.includes(requested) ? requested : 'wisdom';
            document.querySelectorAll('.tab-item').forEach(tab => {
                const active = tab.dataset.tab === tabId;
                tab.classList.toggle('active', active);
                tab.setAttribute('aria-selected', String(active));
                tab.tabIndex = active ? 0 : -1;
            });
            document.querySelectorAll('.tab-content').forEach(panel => {
                panel.classList.toggle('active', panel.id === tabId);
            });
            const search = document.getElementById('wiki-search');
            if (window.wikiData.currentTab !== tabId) search.value = '';
            const label = 'Search ' + document.getElementById('tab-' + tabId).textContent;
            search.placeholder = label;
            search.setAttribute('aria-label', label);
            document.querySelector('.wiki-result').hidden = true;
            document.getElementById('tag-filter-header').hidden = true;
            setTagPanelOpen(false);
            window.wikiData.currentTab = tabId;
            window.wikiData.tags = new Set();
            window.wikiData.categories = new Set();
            loadWikiContent(tabId);
        }

        // Function to load wiki content
        function loadWikiContent(contentType) {
            const contentElement = document.getElementById(`${contentType}-content`);
            const updatedElement = document.getElementById(`${contentType}-updated`);
            contentElement.classList.add('content-loading');
            contentElement.textContent = 'Loading ' + contentType + '…';
            updatedElement.replaceChildren();

            function showStatus(timestamp, offline = false) {
                const refresh = document.createElement('button');
                refresh.id = 'refresh-' + contentType;
                refresh.className = 'refresh-button';
                refresh.textContent = offline ? 'Retry' : 'Refresh';
                refresh.addEventListener('click', () => fetchMarkdown(contentType));
                const date = timestamp ? 'Updated ' + formatDate(timestamp) : '';
                updatedElement.replaceChildren(date + (offline && date ? ' · Offline' : ''), refresh);
            }

            // Storage key names
            const storageKeyContent = `wiki-v2-${contentType}Content`;
            const storageKeyTimestamp = `wiki-v2-${contentType}Timestamp`;

            // Function to format date
            function formatDate(timestamp) {
                const date = new Date(parseInt(timestamp));
                return date.toLocaleString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });
            }

            // Check cache first
            let cachedContent, cachedTimestamp;
            try {
                cachedContent = localStorage.getItem(storageKeyContent);
                cachedTimestamp = localStorage.getItem(storageKeyTimestamp);
            } catch { /* Rendering remains available when browser storage is disabled. */ }

            if (cachedContent && cachedTimestamp && (Date.now() - cachedTimestamp < 24 * 60 * 60 * 1000)) {
                // Use cached content
                try {
                    // Process the cached markdown content
                    processMarkdownContent(cachedContent, contentType, contentElement);

                    showStatus(cachedTimestamp);
                } catch (error) {
                    console.error(`Error parsing cached content: ${error}`);
                    // Fetch fresh content on error
                    fetchMarkdown(contentType);
                }
            } else {
                // Fetch fresh content
                fetchMarkdown(contentType);
            }

            // Function to fetch markdown from GitHub
            function fetchMarkdown(contentType) {
                // GitHub wiki URL - capitalize first letter of content type for correct file name
                const githubWikiUrl = `https://raw.githubusercontent.com/wiki/romitagl/www/${contentType.charAt(0).toUpperCase() + contentType.slice(1)}.md`;

                fetch(githubWikiUrl, {cache: 'no-cache'})
                    .then(response => {
                        if (!response.ok) {
                            throw new Error(`HTTP error! Status: ${response.status}`);
                        }
                        return response.text();
                    })
                    .then(markdown => {
                        try {
                            // Process the markdown content
                            processMarkdownContent(markdown, contentType, contentElement);

                            // Cache the content
                            const now = Date.now();
                            try {
                                localStorage.setItem(storageKeyContent, markdown);
                                localStorage.setItem(storageKeyTimestamp, now);
                            } catch { /* Storage is optional. */ }

                            showStatus(now);
                        } catch (error) {
                            console.error(`Error processing markdown: ${error}`);
                            contentElement.innerHTML = `<p>Error parsing content. Please try again later.</p>`;
                        }
                    })
                    .catch(error => {
                        console.error(`Error fetching markdown: ${error}`);

                        // Try to use cached content as fallback
                        if (cachedContent) {
                            processMarkdownContent(cachedContent, contentType, contentElement);
                            showStatus(cachedTimestamp, true);
                        } else {
                            contentElement.textContent = 'Could not load this collection. Check your connection and try again.';
                            showStatus(null, true);
                        }
                    });
            }
        }

        // Process markdown content
        function processMarkdownContent(markdown, contentType, contentElement) {
            // A slow response from a previous tab must not replace the active tab's filters.
            if (window.wikiData.currentTab !== contentType) return;
            // Parse the markdown into sections
            const sections = parseMarkdownToSections(markdown);

            // Reset tags and categories for this content type
            window.wikiData.tags = new Set();
            window.wikiData.categories = new Set();

            const articles = sections.map((section, index) => {
                if (section.title) window.wikiData.categories.add(section.title);
                const first = index === 0;
                const id = `section-${contentType}-${index}`;
                return `
                    <section class="content-section">
                        <h2 class="section-header" data-section="${index}">
                            <button type="button" class="toggle-section" aria-expanded="${first}" aria-controls="${id}">${escapeWikiText(section.title || 'Uncategorized')}</button>
                        </h2>
                        <div class="section-content ${first ? 'expanded' : ''}" id="${id}">
                            <div class="content-block">${formatContentWithImagesAndTags(section.content)}</div>
                        </div>
                    </section>`;
            });

            contentElement.classList.remove('content-loading');
            if (!articles.length) {
                contentElement.textContent = 'No entries in this collection.';
                return;
            }
            contentElement.innerHTML = `
                <nav class="wiki-topics" aria-label="Topics in ${contentType}">
                    <strong>In this collection</strong>
                    <button class="index-toggle" type="button" aria-expanded="false" aria-controls="topics-${contentType}">Topics</button>
                    <div class="topic-list" id="topics-${contentType}"></div>
                    <div class="index-actions">
                        <button type="button" data-expand-all>Expand all</button>
                        <button type="button" data-collapse-all>Collapse all</button>
                    </div>
                </nav>
                <div class="articles">${articles.join('')}</div>`;

            initSectionToggles(contentElement);
            countTagOccurrences();
            renderTagFilter();
            applyTagFilters();
        }

        // Split only real level-two Markdown headings, preserving the introduction.
        function parseMarkdownToSections(markdown) {
            const sections = [];
            let title = 'Introduction';
            let content = '';
            for (const token of marked.lexer(markdown)) {
                if (token.type === 'heading' && token.depth === 2) {
                    if (content.trim()) sections.push({ title, content: content.trim() });
                    title = token.text;
                    content = '';
                } else content += token.raw;
            }
            if (content.trim()) sections.push({ title, content: content.trim() });
            return sections;
        }

        function escapeWikiText(text) {
            return text.replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
        }

        function formatContentWithImagesAndTags(content) {
            content = content.replace(/\[\[([^\]]+)\]\]/g, (_, target) => {
                const anchors = {'Maintenance':'maintenance', 'Workshop-Manual':'manual', 'Diagnostics':'diagnostics', 'Preservation':'preservation', 'Carburetion':'carburetion', 'Ignition':'ignition', 'Originality-Checks':'originality', 'Buying-Inspection':'buying', 'Parts-and-Tooling':'tooling'};
                const suffix = target.replace(/^FIAT-500-L-?/, '');
                const href = target === 'FIAT-500-L' ? 'fiat500l-wiki.html' : anchors[suffix] ? `fiat500l-wiki.html#${anchors[suffix]}` : `https://github.com/romitagl/www/wiki/${encodeURIComponent(target)}`;
                return `[${target.replace(/-/g, ' ')}](${href})`;
            });
            const template = document.createElement('template');
            template.innerHTML = marked.parse(content, { gfm: true });
            const allowed = new Set('P BR HR H1 H2 H3 H4 H5 H6 UL OL LI BLOCKQUOTE PRE CODE STRONG EM DEL A IMG TABLE THEAD TBODY TR TH TD INPUT'.split(' '));
            for (const element of [...template.content.querySelectorAll('*')]) {
                if (!allowed.has(element.tagName)) { element.remove(); continue; }
                for (const attribute of [...element.attributes]) {
                    if (!['href','src','alt','title','start','colspan','rowspan','align','type','checked','disabled'].includes(attribute.name)) element.removeAttribute(attribute.name);
                }
                for (const name of ['href', 'src']) {
                    if (!element.hasAttribute(name)) continue;
                    try {
                        const url = new URL(element.getAttribute(name), 'https://romitagl.com/wiki.html');
                        if (!['https:', 'http:', 'mailto:'].includes(url.protocol)) element.removeAttribute(name);
                    } catch { element.removeAttribute(name); }
                }
                if (element.tagName === 'INPUT') { element.type = 'checkbox'; element.disabled = true; }
                if (element.tagName === 'IMG') { element.className = 'wiki-image'; element.loading = 'lazy'; }
                if (element.tagName === 'A' && element.href.startsWith('http')) { element.target = '_blank'; element.rel = 'noopener noreferrer'; }
            }
            // Work only on text nodes so #anchors, image URLs and code remain untouched.
            const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
            const nodes = [];
            while (walker.nextNode()) nodes.push(walker.currentNode);
            for (const node of nodes) {
                if (node.parentElement?.closest('a,code,pre')) continue;
                const text = node.textContent;
                const pattern = /(^|\s)#([a-zA-Z0-9_-]+)/g;
                let match, offset = 0;
                const fragment = document.createDocumentFragment();
                while ((match = pattern.exec(text))) {
                    fragment.append(text.slice(offset, match.index) + match[1]);
                    const tag = match[2].toLowerCase();
                    const link = document.createElement('a');
                    link.className = 'content-tag'; link.href = '#'; link.dataset.tag = tag; link.textContent = '#' + match[2];
                    window.wikiData.tags.add(tag); fragment.append(link); offset = pattern.lastIndex;
                }
                if (offset) { fragment.append(text.slice(offset)); node.replaceWith(fragment); }
            }
            for (const link of [...template.content.querySelectorAll('a[href]')]) {
                const url = new URL(link.getAttribute('href'), 'https://romitagl.com');
                if (url.hostname !== 'calendar.google.com' || url.pathname !== '/calendar/embed') continue;
                const calendar = document.createElement('div'); calendar.className = 'calendar-container';
                const frame = document.createElement('iframe'); frame.src = url.href; frame.title = link.textContent; frame.loading = 'lazy'; frame.className = 'google-calendar';
                const header = document.createElement('div'); header.className = 'calendar-header'; header.append(link.cloneNode(true));
                calendar.append(header, frame); link.replaceWith(calendar);
            }
            return template.innerHTML;
        }

        // Build the topic index from rendered headings so labels, links and repeated titles agree.
        function initSectionToggles(root) {
            const index = root.querySelector('.topic-list');
            const disclosure = root.querySelector('.index-toggle');
            disclosure.addEventListener('click', () => {
                disclosure.setAttribute('aria-expanded', disclosure.getAttribute('aria-expanded') !== 'true');
            });
            root.querySelector('.wiki-topics').addEventListener('keydown', event => {
                if (event.key === 'Escape' && disclosure.getAttribute('aria-expanded') === 'true') {
                    disclosure.setAttribute('aria-expanded', 'false');
                    disclosure.focus();
                }
            });
            root.querySelectorAll('.content-section').forEach((section, position) => {
                const toggle = section.querySelector('.toggle-section');
                const panel = section.querySelector('.section-content');
                toggle.addEventListener('click', () => setSectionExpanded(panel, !panel.classList.contains('expanded')));
                const headings = panel.querySelectorAll('.content-block > :is(h1,h2,h3,h4,h5,h6)');
                [toggle, ...headings].forEach((heading, level) => {
                    const item = document.createElement('button');
                    item.type = 'button';
                    item.dataset.topicSection = position;
                    if (level) {
                        heading.tabIndex = -1;
                        item.dataset.depth = heading.tagName;
                    }
                    item.textContent = heading.textContent;
                    item.addEventListener('click', () => {
                        setSectionExpanded(panel, true);
                        disclosure.setAttribute('aria-expanded', 'false');
                        heading.focus({preventScroll: true});
                        heading.scrollIntoView({block: 'start'});
                    });
                    index.append(item);
                });
            });
            for (const [selector, expanded] of [['[data-expand-all]', true], ['[data-collapse-all]', false]]) {
                root.querySelector(selector).addEventListener('click', () => {
                    root.querySelectorAll('.section-content').forEach(panel => setSectionExpanded(panel, expanded));
                });
            }
            root.querySelectorAll('.content-tag').forEach(link => {
                link.addEventListener('click', event => {
                    event.preventDefault();
                    toggleTagFilter(link.dataset.tag);
                });
            });
        }

        function setSectionExpanded(panel, expanded) {
            panel.classList.toggle('expanded', expanded);
            panel.previousElementSibling.querySelector('.toggle-section').setAttribute('aria-expanded', expanded);
        }

        function initTagFilter() {
            const tags = document.getElementById('tag-filter-header');
            const search = document.getElementById('wiki-search');
            tags.addEventListener('click', () => setTagPanelOpen(tags.getAttribute('aria-expanded') !== 'true'));
            document.getElementById('tag-filter-container').addEventListener('keydown', event => {
                if (event.key === 'Escape') {
                    setTagPanelOpen(false);
                    tags.focus();
                }
            });
            document.getElementById('clear-tag-filters').addEventListener('click', clearTagFilters);
            document.getElementById('clear-wiki').addEventListener('click', () => {
                search.value = '';
                clearTagFilters();
                search.focus();
            });
            search.addEventListener('input', applyTagFilters);
        }

        function setTagPanelOpen(open) {
            document.getElementById('tag-filter-header').setAttribute('aria-expanded', open);
            document.getElementById('tag-filter-container').hidden = !open;
        }

        function countTagOccurrences() {
            const data = window.wikiData;
            const counts = Object.create(null);
            document.querySelectorAll('#' + data.currentTab + ' a.content-tag').forEach(link => {
                const tag = link.dataset.tag;
                counts[tag] = (counts[tag] || 0) + 1;
            });
            data.tagCounts[data.currentTab] = counts;
        }

        function renderTagFilter() {
            const data = window.wikiData;
            const counts = data.tagCounts[data.currentTab];
            const list = document.getElementById('tag-list');
            list.replaceChildren();
            document.getElementById('tag-filter-header').hidden = !data.tags.size;
            if (!data.tags.size) setTagPanelOpen(false);
            for (const tag of [...data.tags].sort()) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'tag-pill';
                button.dataset.tag = tag;
                button.textContent = '#' + tag + ' (' + counts[tag] + ')';
                button.addEventListener('click', () => toggleTagFilter(tag));
                list.append(button);
            }
        }

        function toggleTagFilter(tag) {
            const data = window.wikiData;
            const active = data.activeFilters[data.currentTab];
            if (active.has(tag)) active.delete(tag);
            else active.add(tag);
            applyTagFilters();
        }

        function clearTagFilters() {
            const data = window.wikiData;
            data.activeFilters[data.currentTab].clear();
            applyTagFilters();
        }

        // Preserve the Markdown tree. Quotes and resource list items can be searched individually.
        // Matching a heading includes its whole subsection, including images and tables.
        function filterArticle(section, query, tags) {
            const matches = el => el.textContent.toLowerCase().includes(query);
            const titleMatches = matches(section.querySelector('.toggle-section'));
            const hierarchy = [];
            let visible = false;
            for (const block of section.querySelector('.content-block').children) {
                if (/^H[1-6]$/.test(block.tagName)) {
                    while (hierarchy.length && hierarchy.at(-1).tagName >= block.tagName) hierarchy.pop();
                    hierarchy.push(block);
                }
                const contextMatches = titleMatches || hierarchy.some(matches);
                const entries = block.matches('ul,ol') ? [...block.children] : [block];
                let keep = false;
                for (const entry of entries) {
                    const tagged = !tags.size || [...entry.querySelectorAll('.content-tag')].some(a => tags.has(a.dataset.tag));
                    entry.hidden = !tagged || !(contextMatches || matches(entry));
                    if (!entry.hidden) keep = true;
                }
                block.hidden = !keep;
                if (keep) {
                    visible = true;
                    for (const heading of hierarchy) heading.hidden = false;
                }
            }
            return visible;
        }

        function applyTagFilters() {
            const data = window.wikiData;
            const current = data.currentTab;
            const root = document.getElementById(current + '-content');
            const sections = root.querySelectorAll('.content-section');
            if (!sections.length) return;
            const tags = data.activeFilters[current];
            const query = document.getElementById('wiki-search').value.trim().toLowerCase();
            const filtering = Boolean(tags.size || query);
            document.getElementById('filter-tag-count').textContent = tags.size ? '(' + tags.size + ')' : '';
            document.querySelectorAll('.tag-pill').forEach(button => button.setAttribute('aria-pressed', tags.has(button.dataset.tag)));
            root.querySelectorAll('.content-tag').forEach(tag => tag.classList.toggle('tag-highlighted', tags.has(tag.dataset.tag)));

            let count = 0;
            sections.forEach((section, position) => {
                const panel = section.querySelector('.section-content');
                if (filtering) {
                    if (!('expanded' in panel.dataset)) panel.dataset.expanded = panel.classList.contains('expanded');
                    section.hidden = !filterArticle(section, query, tags);
                    if (!section.hidden) setSectionExpanded(panel, true);
                } else if ('expanded' in panel.dataset) {
                    section.hidden = false;
                    panel.querySelectorAll('[hidden]').forEach(node => node.hidden = false);
                    setSectionExpanded(panel, panel.dataset.expanded === 'true');
                    delete panel.dataset.expanded;
                }
                if (!section.hidden) count++;
                const headings = panel.querySelectorAll('.content-block > :is(h1,h2,h3,h4,h5,h6)');
                root.querySelectorAll(`[data-topic-section="${position}"]`).forEach((item, index) => {
                    item.hidden = section.hidden || (index > 0 && headings[index - 1].hidden);
                });
            });
            root.querySelector('.wiki-topics').hidden = count === 0;
            document.querySelector('.wiki-result').hidden = !filtering;
            const chosen = Array.from(tags, tag => '#' + tag).join(', ');
            document.getElementById('filter-info').textContent =
                count + ' of ' + sections.length + ' sections' + (chosen ? ' · ' + chosen : '');
            document.getElementById('no-results-' + current)?.remove();
            if (!count) {
                const empty = document.createElement('p');
                empty.id = 'no-results-' + current;
                empty.className = 'no-results';
                empty.textContent = 'No matching entries. Try a different search or clear the filters.';
                root.querySelector('.articles').append(empty);
            }
        }
