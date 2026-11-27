#!/usr/bin/env python3
"""Serve um export estático com gzip (como o CDN), pra medir Lighthouse/CLS de verdade.

uso: serve-gzip.py <porta> <pasta-do-build>
- /pagina serve pagina.html mesmo quando existe uma pasta /pagina/ (sem redirecionar);
- comprime html/css/js/json/svg quando o cliente aceita gzip.
O http.server puro não comprime e infla FCP/LCP de um HTML maior.
"""
import gzip
import http.server
import io
import os
import sys

COMPRESSIBLE = ('text/html', 'text/css', 'application/javascript', 'text/javascript',
                'application/json', 'image/svg+xml')


class Handler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = self.translate_path(self.path.split('?')[0])
        if os.path.isfile(path.rstrip('/') + '.html'):
            path = path.rstrip('/') + '.html'
        elif os.path.isdir(path):
            path = os.path.join(path, 'index.html')
        if not os.path.isfile(path):
            return super().send_head()
        data = open(path, 'rb').read()
        ctype = self.guess_type(path)
        gz = 'gzip' in self.headers.get('Accept-Encoding', '') and ctype.split(';')[0] in COMPRESSIBLE
        if gz:
            data = gzip.compress(data, 6)
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        if gz:
            self.send_header('Content-Encoding', 'gzip')
        self.end_headers()
        return io.BytesIO(data)

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    os.chdir(sys.argv[2])
    http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), Handler).serve_forever()
