"""Edit the recorded gameplay at 30 fps. See PRODUCTION.md for prerequisites."""
from argparse import ArgumentParser
from functools import lru_cache
from io import BytesIO
from math import sin, cos, pi
from pathlib import Path
import subprocess
import wave

from fontTools.ttLib.woff2 import decompress
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from resvg_py import svg_to_bytes
from scipy.interpolate import PchipInterpolator

ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'docs'
TMP=ROOT/'.private'
HD=TMP/'rushes-hd'
DETAIL=TMP/'rushes-detail'
MEDIA=SITE/'media'
SOUND=TMP/'sound'
SIZE=1280,720
FPS=30
N=42*FPS
HIGH=Image.Resampling.LANCZOS
IVORY='#fff2d8'
GREEN='#c5fa54'
ORANGE='#ff702d'
CYAN='#75edfa'

# Edit decision list. The camera coordinates refer to the 360 x 202.5
# workprint. Each keyframe is (local frame, center x, center y, width).
# With no keyframes, show the entire 1080p game including the original HUD.
SHOTS=[
    (0,1,18,[
        (0,103,87,155),(13,97,84,166),(28,94,72,142),(40,91,75,139),
        (60,107,92,151),(81,121,93,179),(96,143,99,191),
        (110,169,119,210),(126,192,136,172),(142,199,138,161)]),
    (142,7,0,[
        (0,139,89,238),(40,167,85,244),(98,186,84,234)]),
    (240,2,32,[
        (0,181,94,267),(31,187,91,251),(57,206,105,250),(82,228,80,229)]),
    (322,1,249,[(0,181,101,311),(61,188,102,299)]),
    (383,9,4,[]),
    (480,3,84,[
        (0,166,91,234),(26,172,88,232),(55,186,84,202),
        (80,212,70,157),(93,226,63,151)]),
    (573,0,0,[]),  # Radio insert
    (660,14,10,[]),
    (742,15,0,[
        (0,169,97,288),(43,175,96,279),(98,195,98,246)]),
    (840,13,34,[
        (0,177,95,260),(50,183,105,265),(83,191,111,265)]),
    (923,15,326,[
        (0,166,119,258),(37,172,107,275)]),
    (960,15,411,[
        (0,147,90,231),(37,175,117,254),(61,190,117,244),
        (102,215,102,208),(120,226,96,194)]),
    (1080,-1,0,[])  # Title and invitation
]


def ease(x):
    q=min(1,max(0,x))
    return q*q*(3-2*q)


def ink(size=SIZE, color=(0,0,0,0)):
    return Image.new('RGBA',size,color)


@lru_cache(None)
def font(key,size):
    name={'mono':'IBMPlexMono-Medium','head':'BarlowCondensed-ExtraBold',
          'body':'Barlow-Bold'}[key]
    stream=BytesIO()
    decompress(SITE/'assets/fonts'/(name+'.woff2'),stream)
    stream.seek(0)
    return ImageFont.truetype(stream,size)


@lru_cache(None)
def vector(name,width):
    b=svg_to_bytes(svg_path=str(SITE/'assets'/(name+'.svg')),width=width*2,
                   skip_system_fonts=True)
    src=Image.open(BytesIO(b)).convert('RGBA')
    return src.resize((width,round(src.height/2)),HIGH)


@lru_cache(None)
def curves(shot):
    keys=SHOTS[shot][3]
    return PchipInterpolator([k[0] for k in keys],[k[1:] for k in keys])


def gameplay(i,n):
    first,job,frame,keys=SHOTS[i]
    detail=keys and i!=3
    folder=TMP/'opening' if i==0 else DETAIL if detail else HD
    path=folder/f'job-{job:02}'/f'{frame+n:05}.jpg'
    with Image.open(path) as src:
        box=None
        if keys:
            x,y,w=curves(i)(n)
            # A large desktop window has the same logical field and the same
            # inset in CSS pixels. Translate the crop from the workprint.
            scale,dx,dy=(3072/360,26,72) if detail else (1920/360,0,0)
            left=(x-w/2)*scale-dx
            top=(y-w*9/32)*scale-dy
            if detail:
                top=max(68,min(src.height-66-w*scale*9/16,top))
                left=max(0,min(src.width-w*scale,left))
            box=(left,top,left+w*scale,top+w*scale*9/16)
        img=src.resize(SIZE,HIGH,box=box)
    # Small lift to the midtones to keep the moon relief visible on phones.
    curve=[min(255,round(255*(x/255)**.945)) for x in range(256)]
    return img.point(curve*3)


@lru_cache(None)
def scope():
    img=ink(color='#09181a')
    d=ImageDraw.Draw(img)
    for i in range(0,1280,32):
        d.line((i,0,i,720),fill='#0f2727')
    for i in range(8,720,32):
        d.line((0,i,1280,i),fill='#0f2727')
    cx,cy=328,347
    for r in (79,146,192,208):
        d.ellipse((cx-r,cy-r,cx+r,cy+r),outline='#315551',width=2)
    for n in range(120):
        a=n*pi/60
        r=227 if n%10==0 else 221 if n%5==0 else 216
        d.line((cx+212*cos(a),cy+212*sin(a),cx+r*cos(a),cy+r*sin(a)),
               fill='#82a49c' if n%5==0 else '#4e6c66',width=2)
    for n in (45,135,225,315):
        d.arc((cx-193,cy-193,cx+193,cy+193),n-18,n+18,fill=CYAN,width=4)
    d.line((85,347,570,347),fill='#3f685f')
    d.line((328,105,328,589),fill='#3f685f')
    d.text((630,157),'CARAVAN RECEIVER     /     SW',fill='#aec0b2',font=font('mono',21))
    d.line((630,194,1182,194),fill='#577576',width=2)
    d.text((630,521),'LIFEBOAT  09',fill=IVORY,font=font('head',54))
    d.line((630,505,1182,505),fill='#577576',width=2)
    return img


@lru_cache(None)
def antenna():
    icon=Image.open(TMP/'lifeboat.png').convert('RGBA')
    with wave.open(str(SOUND/'program.wav'),'rb') as stream:
        data=np.frombuffer(stream.readframes(stream.getnframes()),dtype='<i2').reshape(-1,2)
    return icon,np.mean(data,axis=1,dtype='f')/32768


def transmission(local):
    base=scope().copy()
    sprite,signal=antenna()
    t=local/FPS
    cx,cy=328,347
    d=ImageDraw.Draw(base)
    for gap in (0,62):
        rad=((gap+t*81)%122)+65
        strength=(187-rad)/122
        d.ellipse((cx-rad,cy-rad,cx+rad,cy+rad),width=2,
                  outline=tuple(int(a*strength+b) for a,b in [(42,25),(133,48),(128,45)]))
    sweep=local*3.1-148
    d.arc((120,139,536,555),sweep-31,sweep,fill=GREEN,width=4)
    rotated=sprite.rotate(9+t*6.5,resample=Image.Resampling.BICUBIC)
    base.alpha_composite(rotated,(cx-116,cy-116+round(6*sin(t*2.45))))
    locked=t>.59
    hz='9.17' if locked else f'{9.42-.25*ease(t/.59):.2f}'
    d.text((620,184),hz,fill=GREEN,font=font('mono',128))
    d.text((939,265),'MHz',fill=GREEN,font=font('mono',42))
    d.text((1182,560),'RX   /   LOCK' if locked else 'SEARCHING',fill=GREEN if locked else ORANGE,
           font=font('mono',21),anchor='rs')
    start=(local+573)*1600
    bit=signal[start:start+1600]
    # This waveform comes from the final mix, sampled at display time.
    pts=[]
    for j in range(275):
        block=bit[j*5:j*5+5]
        crest=block[np.argmax(np.abs(block))]
        y=414+np.tanh(3.5*crest)*69+sin(j*.5+t)*2
        pts.append((630+j*2,round(y)))
    trace=ink((560,157))
    ImageDraw.Draw(trace).line([(x-625,y-336) for x,y in pts],fill=GREEN,width=3)
    base.alpha_composite(trace.filter(ImageFilter.GaussianBlur(5)),(625,336))
    base.alpha_composite(trace,(625,336))
    projection=base.convert('RGB')
    d=ImageDraw.Draw(projection,'RGBA')
    for y in range(0,720,5):
        d.line((0,y,1280,y),fill='#020f0e4d')
    return projection


@lru_cache(None)
def key_art():
    painting=Image.open(ROOT/'art/cover-source.png').convert('RGB').resize(SIZE,HIGH)
    x=np.arange(1280)[None,:]/1280
    y=np.arange(720)[:,None]/720
    fade_left=np.clip(1-x/.69,0,1)
    title_vignette=np.exp(-((x-.35)/.17)**2-((y-.60)/.14)**2)
    shade=.90*fade_left**.85+.3*y**3+.26*title_vignette
    mask=Image.fromarray((255*np.clip(shade,0,1)).astype('uint8'))
    return Image.composite(Image.new('RGB',SIZE,'#040a0e'),painting,mask).convert('RGBA')


def title(local):
    base=key_art().copy()
    # The static painting frames a stencilled mark. Add fine hot fragments at
    # the broken rim and a quick hazard-orange travelling edge on the reveal.
    streaks=ink()
    pen=ImageDraw.Draw(streaks)
    for j in range(62):
        age=((local+j*13)%50)/50
        dx=190+310*(.5+.5*cos(j*115))
        dy=-45-dx*(.21+.27*sin(j*12.4))
        x=544+dx*age+(j%17)*7
        y=656+dy*age-sin(40*j)*28
        alpha=round(210*min(1,age*6)*(1-age)**1.2)
        pen.line((x,y,x+(5+j%17),y+dy/dx*(5+j%17)),fill=(255,165+j%85,67,alpha),
                 width=1 if j%3 else 2)
    base.alpha_composite(streaks)
    word=vector('nightjar',650)
    extent=round(word.width*(1-(1-ease((local+2)/19))**2))
    if extent:
        base.alpha_composite(word.crop((0,0,extent,word.height)),(80,204))
        if local<16:
            ImageDraw.Draw(base).line((82+extent,202,82+extent,340),fill=ORANGE,width=3)
    label=ink()
    d=ImageDraw.Draw(label)
    d.text((82,157),'O R B I T A L   S A L V A G E   &   R E S C U E',
           font=font('mono',17),fill=IVORY)
    base=Image.blend(base,Image.alpha_composite(base,label),ease((local-8)/13))
    panel=ink()
    d=ImageDraw.Draw(panel)
    d.polygon(((82,393),(106,407),(82,421)),fill=ORANGE)
    d.text((124,380),'PLAY FREE IN YOUR BROWSER',font=font('head',42),fill=IVORY)
    d.text((82,448),'nearbycoder.github.io/nightjar-salvage/',font=font('mono',20),fill=GREEN,stroke_width=1,stroke_fill='#101313')
    base=Image.blend(base,Image.alpha_composite(base,panel),ease((local-47)/12))
    return base.convert('RGB')


def frame(n):
    i=max(j for j,row in enumerate(SHOTS) if n>=row[0])
    at,job,_,_=SHOTS[i]
    local=n-at
    if job>0:
        img=gameplay(i,local)
    elif job==0:
        img=transmission(local)
    else:
        img=title(local)
    opacity=1
    if n<8:opacity=.32+.68*ease(n/8)
    if 567<=n<573:opacity=1-.65*ease((n-567)/6)
    if 573<=n<576:opacity=.61+.39*ease((n-573)/3)
    if 1061<=n<1080:opacity=1-ease((n-1061)/16)
    if n>=N-9:opacity=1-ease((n-N+9)/9)
    if opacity!=1:img=Image.blend(Image.new('RGB',SIZE,'#04090d'),img,opacity)
    return img


def master():
    assert (HD/'timecode.csv').read_bytes()==(DETAIL/'timecode.csv').read_bytes()
    cmd=['ffmpeg','-y','-hide_banner','-loglevel','error','-f','rawvideo','-vcodec','rawvideo',
         '-s','1280x720','-r',str(FPS),'-pix_fmt','rgb24','-i','-',
         '-i',str(SOUND/'program.wav'),'-map_metadata','-1',
         '-vf','scale=1280:720:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p',
         '-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-threads','4','-preset','slow',
         '-profile:v','high','-level:v','3.1','-colorspace','bt709',
         '-color_primaries','bt709','-color_trc','bt709','-g','60','-maxrate','5200k','-bufsize','9000k',
         '-c:a','aac','-b:a','192k','-ar','48000','-ac','2','-movflags','+faststart',
         str(TMP/'picture.mp4')]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for n in range(N):
            proc.stdin.write(frame(n).tobytes())
            if n%120==0: print(n,'/',N,flush=True)
        proc.stdin.close()
        assert proc.wait()==0
    (TMP/'picture.mp4').replace(MEDIA/'trailer-720.mp4')
    print('Printed',N,'frames',flush=True)


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('--sample',nargs='+',type=int)
    args=cli.parse_args()
    if args.sample:
        for n in args.sample:
            frame(n).save(TMP/f'film-{n:04}.jpg',quality=96,subsampling=0)
    else:
        master()
