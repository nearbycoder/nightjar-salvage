"""Serve only the Pages directory locally, with or without the repo prefix."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import sys


class Pages(SimpleHTTPRequestHandler):
    # The host OS may have no associations for web fonts or WebP.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.wasm':'application/wasm', '.webp':'image/webp', '.woff2':'font/woff2',
        '.vtt':'text/vtt', '.mp4':'video/mp4', '.mp3':'audio/mpeg',
        '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml',
        '.webmanifest':'application/manifest+json',
    }

    def send_head(self):
        if self.path.startswith('/nightjar-salvage/'):
            self.path = self.path[len('/nightjar-salvage'):]
        path = Path(self.translate_path(self.path)).resolve()
        if not path.is_relative_to(Path(self.directory).resolve()):
            return self.send_error(403)
        self.remaining = None
        self.media = path.suffix in ('.mp3','.mp4') and path.is_file()
        # Support single byte ranges for trailer scrubbing and MP3 cues.
        match = re.fullmatch(r'bytes=(\d*)-(\d*)',self.headers.get('Range',''))
        if not self.media or not match or not any(match.groups()):
            return super().send_head()
        size = path.stat().st_size
        a,b = match.groups()
        start = int(a) if a else max(0,size-int(b))
        end = min(int(b),size-1) if a and b else size-1
        if start>end:
            self.send_response(416)
            self.send_header('Content-Range',f'bytes */{size}')
            self.send_header('Content-Length','0')
            self.end_headers()
            return None
        f = path.open('rb')
        f.seek(start)
        self.remaining = end-start+1
        self.send_response(206)
        self.send_header('Content-Type',self.guess_type(str(path)))
        self.send_header('Content-Range',f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length',str(self.remaining))
        self.end_headers()
        return f

    def copyfile(self,source,outputfile):
        try:
            if self.remaining is None:
                return super().copyfile(source,outputfile)
            while self.remaining:
                data = source.read(min(65536,self.remaining))
                if not data:break
                outputfile.write(data)
                self.remaining -= len(data)
        except (BrokenPipeError,ConnectionResetError):
            # Browsers close a pending transfer when the playhead moves.
            return

    def end_headers(self):
        if getattr(self,'media',False):self.send_header('Accept-Ranges','bytes')
        self.send_header('Cache-Control','no-store')
        super().end_headers()


if __name__ == '__main__':
    port=int(sys.argv[1]) if len(sys.argv)>1 else 48173
    root=Path(__file__).resolve().parents[1]/'docs'
    handler=partial(Pages,directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1',port),handler) as server:
        print(f'Nightjar at http://127.0.0.1:{port}/nightjar-salvage/',flush=True)
        server.serve_forever()
