"""Local dev server that behaves like Vercel / Netlify static hosting.

  python tools/serve.py            -> http://localhost:4040

- /archive and /archive/ serve archive/index.html
- any path that doesn't exist serves 404.html WITH a real HTTP 404 status
"""

import http.server
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4040
HIDDEN = ('/tools', '/.git', '/_ds', '/export', '/.qodo')


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def resolve(self):
        path = self.path.split('?', 1)[0].split('#', 1)[0]
        if path.startswith(HIDDEN):
            return None
        fs = self.translate_path(path)
        if os.path.isdir(fs):
            index = os.path.join(fs, 'index.html')
            return index if os.path.isfile(index) else None
        return fs if os.path.isfile(fs) else None

    def send_404(self, head_only=False):
        with open(os.path.join(ROOT, '404.html'), 'rb') as f:
            body = f.read()
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def do_GET(self):
        target = self.resolve()
        if target is None:
            return self.send_404()
        if os.path.isdir(self.translate_path(self.path.split('?', 1)[0])):
            self.path = self.path.split('?', 1)[0].rstrip('/') + '/index.html'
        return super().do_GET()

    def do_HEAD(self):
        target = self.resolve()
        if target is None:
            return self.send_404(head_only=True)
        if os.path.isdir(self.translate_path(self.path.split('?', 1)[0])):
            self.path = self.path.split('?', 1)[0].rstrip('/') + '/index.html'
        return super().do_HEAD()


if __name__ == '__main__':
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    with http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler) as httpd:
        print(f'DEFRAG.404 dev server on http://localhost:{PORT}  (missing routes -> 404.html, status 404)')
        httpd.serve_forever()
