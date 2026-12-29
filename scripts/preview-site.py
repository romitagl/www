#!/usr/bin/env python3
"""Preview www and the built Web Tools locally; never publishes or modifies sources.
Run Web Tools' `npm run build` first, then: python3 scripts/preview-site.py
"""
from functools import partial
from html import escape
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
from threading import Thread
from urllib.parse import unquote, urlsplit

WWW = Path(__file__).resolve().parents[1]
TOOLS = WWW.parent / 'web-tools' / 'dist'
WIKI = WWW.parent / 'www-wiki'
PORTS = {'site': 8766, 'tools': 8767}

# Preview-only link routing keeps cross-domain links on the local versions.
# Metadata and production source URLs remain unchanged.
PREVIEW_SCRIPT = '''<script>
(() => {
 const origins = {'romitagl.com':'http://127.0.0.1:8766','www.romitagl.com':'http://127.0.0.1:8766','web-tools.romitagl.com':'http://127.0.0.1:8767'};
 function routeLinks() {
  for (const link of document.querySelectorAll('a[href]')) {
   const url = new URL(link.getAttribute('href'), location.href);
   if (origins[url.hostname]) link.href = origins[url.hostname]+url.pathname+url.search+url.hash;
  }
 }
 document.addEventListener('DOMContentLoaded', () => {
  routeLinks();
  new MutationObserver(routeLinks).observe(document.body, {childList:true,subtree:true,attributes:true,attributeFilter:['href']});
 });
 const fetchOriginal = window.fetch.bind(window);
 window.fetch = (input, options) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.href);
  if (url.hostname === 'raw.githubusercontent.com' && url.pathname.startsWith('/wiki/romitagl/www/')) {
   return fetchOriginal('http://127.0.0.1:8766/__wiki/'+url.pathname.split('/').pop(), options);
  }
  return fetchOriginal(input, options);
 };
})();
</script>'''


def review_index():
    pages = [('Homepage', '/'), ('About & contact', '/about.html'), ('Privacy', '/privacy.html'),
             ('Wiki · Wisdom', '/wiki.html'), ('Wiki · Resources', '/wiki.html#resources'),
             ('Wiki · Motors', '/wiki.html#motors'), ('Fiat 500 L guide · EN', '/fiat500l-wiki.html'),
             ('Guida Fiat 500 L · IT', '/fiat500l-wiki-it.html'), ('Rider Fit', '/fitness.html'),
             ('Exercise library', '/fitness.html#library'), ('My progress', '/fitness.html#progress'),
             ('Programming challenge', '/programming.html'), ('Matrix animation lab', '/matrix-lab.html')]
    standalone = [('Giallo ’68 · Vespa 50 L', '/vespa50L.html'), ('FIAT experience', '/fiat500L.html')]
    homepage = (WWW / 'index.html').read_text(encoding='utf-8')
    schema = re.search(r'<script\b[^>]*\sid="homepage-schema"[^>]*>(.*?)</script>', homepage, re.DOTALL)
    if not schema:
        raise ValueError('Homepage structured data is missing from index.html')
    tools = [('All tools', '/')]
    for application in json.loads(schema[1])['hasPart']:
        if application.get('@type') == 'WebApplication':
            url = urlsplit(application['url'])
            if url.scheme == 'https' and url.netloc == 'web-tools.romitagl.com':
                tools.append((application['name'], url.path))

    def links(items, port):
        return ''.join(
            f'<div><a href="http://127.0.0.1:{port}{escape(path)}">{escape(title)} ↗</a>'
            f'<button type="button" aria-label="Phone preview of {escape(title)}">Phone</button></div>'
            for title, path in items
        )
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Studio · Local review</title>
<link rel="stylesheet" href="http://127.0.0.1:8766/css/studio.css">
<style>
main {{max-width:70rem; padding-block:var(--section)}}
h1 {{margin:1rem 0 2.5rem}}
.columns {{display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr)); gap:3rem 8%}}
h2 {{font-size:2rem; margin-bottom:1.25rem}}
section + section {{margin-top:2rem}}
section div, form {{display:flex; align-items:center; justify-content:space-between; gap:1rem; border-bottom:1px solid var(--line)}}
a {{padding-block:.75rem; flex:1}}
button {{padding:.65rem .25rem; color:var(--accent); font-size:.875rem}}
a:hover,button:hover {{text-decoration:underline}}
dialog {{border:0; background:var(--paper); color:var(--ink); padding:0; max-width:100%; max-height:100%}}
dialog::backdrop {{background:#21180fd9}}
form {{padding-inline:1rem}}
iframe {{display:block; border:0; width:min(390px,100vw); height:min(844px,100dvh - 4rem)}}
small {{display:block; margin-top:2rem; color:var(--muted)}}
</style></head>
<body><main class="wrap"><p class="label">Local review · Unpublished</p><h1>Studio <em>preview.</em></h1>
<div class="columns"><section><h2>Personal site</h2>{links(pages, PORTS['site'])}</section>
<div><section><h2>Standalone pages</h2>{links(standalone, PORTS['site'])}</section>
<section><h2>Web Tools</h2>{links(tools, PORTS['tools'])}</section></div></div>
<small>The Wiki uses local snapshots. Web Tools uses the existing local build. External links and the Website Scraper can access the internet.</small>
</main>
<dialog aria-label="Phone preview"><form method="dialog"><strong></strong><button>Close ×</button></form>
<iframe title="Phone preview"></iframe></dialog>
<script>
const dialog = document.querySelector('dialog');
const frame = dialog.querySelector('iframe');
document.querySelectorAll('section button').forEach(button => button.onclick = () => {{
  const link = button.previousElementSibling;
  dialog.querySelector('strong').textContent = link.textContent.replace(' ↗', '');
  frame.src = link.href;
  dialog.showModal();
}});
dialog.onclose = () => frame.removeAttribute('src');
</script>
</body></html>'''


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, root, **kwargs):
        self.root = root
        super().__init__(*args, directory=str(root), **kwargs)

    def translate_path(self, path):
        pathname = unquote(urlsplit(path).path)
        if pathname.startswith('/__wiki/'):
            candidate = (WIKI / pathname.rsplit('/', 1)[-1]).resolve()
            return str(candidate if candidate.parent == WIKI and candidate.suffix == '.md' else WWW / '__missing__')
        candidate = (self.root / pathname.lstrip('/')).resolve()
        if not candidate.is_relative_to(self.root) or any(part.startswith('.') for part in candidate.relative_to(self.root).parts):
            return str(self.root / '__missing__')
        # GitHub Pages copies public/ into the deployed root.
        public = (self.root / 'public' / pathname.lstrip('/')).resolve()
        if not candidate.exists() and public.is_relative_to(self.root / 'public') and public.is_file():
            candidate = public
        return str(candidate)

    def do_GET(self):
        if urlsplit(self.path).path == '/__review/':
            return self.send_html(review_index())
        candidate = Path(self.translate_path(self.path))
        if candidate.is_dir():
            candidate = candidate / 'index.html'
        if candidate.is_file() and candidate.suffix in ('.mp3', '.m4a', '.mp4'):
            return self.send_media(candidate)
        if candidate.is_file() and candidate.suffix == '.html':
            html = candidate.read_text()
            if candidate.name != 'fiat500L.html':
                html = html.replace('</head>', PREVIEW_SCRIPT + '</head>', 1)
            return self.send_html(html)
        return super().do_GET()

    def send_media(self, path):
        # Safari media seeking/playback uses byte-range requests in local previews.
        size = path.stat().st_size
        start, end = 0, size - 1
        requested = self.headers.get('Range', '')
        match = re.fullmatch(r'bytes=(\d*)-(\d*)', requested)
        partial = bool(match and any(match.groups()))
        if partial:
            first, last = match.groups()
            start = int(first) if first else max(0, size - int(last))
            end = min(int(last), size - 1) if first and last else size - 1
            if start >= size or start > end:
                self.send_response(416)
                self.send_header('Content-Range', f'bytes */{size}')
                self.end_headers()
                return
        self.send_response(206 if partial else 200)
        self.send_header('Content-Type', self.guess_type(str(path)))
        self.send_header('Accept-Ranges', 'bytes')
        if partial:
            self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        with path.open('rb') as media:
            media.seek(start)
            self.wfile.write(media.read(end - start + 1))

    def send_html(self, html):
        data = html.encode()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)


if __name__ == '__main__':
    if not (TOOLS / 'index.html').exists():
        raise SystemExit('Build Web Tools first: cd ../web-tools && npm run build')
    servers = []
    try:
        for key, root in [('site', WWW), ('tools', TOOLS)]:
            server = ThreadingHTTPServer(('127.0.0.1', PORTS[key]), partial(PreviewHandler, root=root))
            servers.append(server)
            Thread(target=server.serve_forever, daemon=True).start()
        print('Full-site local review: http://127.0.0.1:8766/__review/', flush=True)
        print('Homepage: http://127.0.0.1:8766/ | Tools: http://127.0.0.1:8767/', flush=True)
        import threading
        threading.Event().wait()
    except KeyboardInterrupt:
        pass
    finally:
        for server in servers:
            server.shutdown()
            server.server_close()
