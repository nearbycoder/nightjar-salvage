"""Serve only the Pages directory locally, with or without the repo prefix."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys


class Pages(SimpleHTTPRequestHandler):
    def send_head(self):
        if self.path.startswith('/nightjar-salvage/'):
            self.path = self.path[len('/nightjar-salvage'):]
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()


if __name__ == '__main__':
    port=int(sys.argv[1]) if len(sys.argv)>1 else 48173
    root=Path(__file__).resolve().parents[1]/'docs'
    handler=partial(Pages,directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1',port),handler) as server:
        print(f'Nightjar at http://127.0.0.1:{port}/nightjar-salvage/',flush=True)
        server.serve_forever()
