"""Check the checked-in distribution. Requires FFmpeg, ffprobe and Pillow."""
from pathlib import Path
import subprocess
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import json
import re

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
MEDIA = DOCS / 'media'
MUSIC = DOCS / 'assets' / 'sound'


def probe(path):
    cmd = ['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(path)]
    return json.loads(subprocess.check_output(cmd))


def check_video():
    trailer = MEDIA/'trailer-720.mp4'
    metadata = probe(trailer)
    vid, audio = metadata['streams']
    assert vid['codec_name']=='h264' and vid['level']==31 and vid['pix_fmt']=='yuv420p'
    assert (vid['width'],vid['height'])==(1280,720)
    assert vid['r_frame_rate']=='30/1' and vid['nb_frames']=='1260'
    assert audio['codec_name']=='aac' and audio['channels']==2 and audio['sample_rate']=='48000'
    assert all(abs(float(stream['duration'])-42)<.01 for stream in [vid,audio])
    mp4 = trailer.read_bytes()
    assert 0<mp4.index(b'moov')<mp4.index(b'mdat')<100000
    subprocess.run(['ffmpeg','-xerror','-threads','2','-v','error','-i',str(trailer),
                    '-f','null','-'],check=True)
    print('Fast start, 1260 frames, 42 s, H.264/AAC,',len(mp4),'bytes')
    track=(MEDIA/'trailer.vtt').read_text(encoding='utf-8')
    cues=track.strip().split('\n\n')
    assert cues[0]=='WEBVTT'
    def secs(code):
        hours,mins,s=code.split(':')
        return int(hours)*3600+int(mins)*60+float(s)
    end=0
    for cue in cues[1:]:
        line,*content=cue.splitlines()
        a,b=map(secs,line.split(' --> '))
        assert end<=a<b<=42 and b-a>=.9 and content and len(content)<=2
        end=b
    assert end>39 and len(cues)==20
    assert 'Can anyone hear me?' in track and 'Nightjar Salvage' in track
    print(len(cues)-1,'timed cues')


def check_audio():
    cues=(DOCS/'play'/'cues.js').read_text(encoding='utf-8')
    for field in ['kit','radio']:
        section=cues.split('export const '+field+' = ',1)[1].split('export const')[0]
        data=json.loads(section)
        greatest=0.
        for track in data.values():
            a,duration=track[:2]
            assert duration>0 and a>=greatest
            greatest=a+duration
            if field=='radio':assert len(track)==4 and all(track[2:])
        length=float(probe(MUSIC/(field+'.mp3'))['format']['duration'])
        assert greatest<=length+.02
        print(field,len(data),'cues,',round(length,2),'s')
    for name in ['score','wake','harbor']:
        path=MUSIC/(name+'.mp3')
        info=probe(path)
        assert info['streams'][0]['codec_name']=='mp3'
        assert float(info['format']['duration'])>30
    bite=probe(MEDIA/'mara.mp3')
    assert 3.4<float(bite['format']['duration'])<3.7
    assert bite['streams'][0]['codec_name']=='mp3'


class Files(HTMLParser):
    def __init__(self,base):
        super().__init__()
        self.base=base
        self.fragments=[]
        self.ids=set()
        self.total=0

    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if k=='id':
                assert v not in self.ids,v
                self.ids.add(v)
            if k in ('poster','href','src'):
                url=urlsplit(v)
                if url.scheme:
                    assert tag=='a' and url.scheme=='https',v
                    continue
                if not url.path:
                    self.fragments.append(url.fragment)
                    continue
                assert not url.netloc and not url.path.startswith('/'),v
                found=(self.base/unquote(url.path)).resolve()
                if found.is_dir():found/='index.html'
                assert found.is_relative_to(DOCS) and found.is_file(),found
                self.total+=1


def check_assets():
    for directory in [DOCS, DOCS/'play']:
        files=Files(directory)
        files.feed((directory/'index.html').read_text(encoding='utf-8'))
        assert all(t in files.ids for t in files.fragments)
        print(directory.name,files.total,'local references')
    for file in DOCS.rglob('*.css'):
        for v in re.findall(r'url\([\'"]?([^)\'"]+)',file.read_text(encoding='utf-8')):
            assert not v.startswith('/') and (file.parent/v).is_file(),v
    for art in MEDIA.glob('*.webp'):
        with Image.open(art) as img:
            img.load()
            expected=(1672,941) if art.stem=='cover' else (1600,900)
            assert img.size==expected and not img.getexif(),art
    assert len(list(MEDIA.glob('*.webp')))==6
    assert (DOCS/'.nojekyll').is_file()
    assert (DOCS/'play/game.wasm').read_bytes().startswith(b'\0asm')
    assert not any(f.suffix.lower() in {'.dat','.wav','.env'} for f in DOCS.rglob('*'))


if __name__=='__main__':
    check_assets()
    check_audio()
    check_video()
