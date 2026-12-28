"""Compare a served Pages tree to the local distribution. Standard library only."""
from pathlib import Path
from urllib.parse import quote, urljoin
from urllib.request import Request, urlopen
import os
import sys

ROOT=Path(__file__).resolve().parents[1]/'docs'
BASE=os.environ.get('NIGHTJAR_URL','http://127.0.0.1:48173/nightjar-salvage/').rstrip('/')+'/'
TYPES={
    '.html':{'text/html'},
    '.css':{'text/css'},
    '.js':{'text/javascript','application/javascript'},
    '.wasm':{'application/wasm'},
    '.mp3':{'audio/mpeg','audio/mp3'},
    '.mp4':{'video/mp4'},
    '.vtt':{'text/vtt'},
    '.webp':{'image/webp'},
    '.svg':{'image/svg+xml'},
    '.png':{'image/png'},
    '.webmanifest':{'application/manifest+json'},
    '.woff2':{'font/woff2','application/font-woff2'},
}


def verify(path,relative):
    url=urljoin(BASE,quote(relative))
    request=Request(url,headers={'Accept-Encoding':'identity'})
    with urlopen(request,timeout=30) as response:
        assert response.status==200,(url,response.status)
        mime=response.headers.get_content_type()
        if path.suffix in TYPES:assert mime in TYPES[path.suffix],(url,mime)
        data=response.read()
        assert data==path.read_bytes(),f'Served content differs at {url}'
        print(response.status,mime,len(data),relative or '/')
    return len(data)


def ranges(relative):
    url=urljoin(BASE,relative)
    data=(ROOT/relative).read_bytes()
    samples=[('0-15',0,16), ('92180-93045',92180,93046),
             ('-978',len(data)-978,len(data)), (f'{len(data)-22}-',len(data)-22,len(data))]
    for header,a,b in samples:
        request=Request(url,headers={'Range':'bytes='+header,'Accept-Encoding':'identity'})
        with urlopen(request,timeout=30) as response:
            assert response.status==206,(header,response.status)
            assert response.headers['Content-Range']==f'bytes {a}-{b-1}/{len(data)}'
            assert response.read()==data[a:b]
    print('Range checks passed',relative)


if __name__=='__main__':
    assert (ROOT/'.nojekyll').exists()
    files=sorted(p for p in ROOT.rglob('*') if p.is_file() and p.name!='.nojekyll')
    total=sum(verify(f,f.relative_to(ROOT).as_posix()) for f in files)
    for directory in ['','play/']:
        verify(ROOT/directory/'index.html',directory)
    print(f'Verified {len(files)} files ({total} bytes) and both entry points under {BASE}')
    if '--ranges' in sys.argv:
        ranges('media/trailer-720.mp4')
        ranges('assets/sound/radio.mp3')
