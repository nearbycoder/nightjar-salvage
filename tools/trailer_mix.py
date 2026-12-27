"""Mix the Nightjar Salvage promo from its dry Sound masters.

All positions are on the final cut's 48 kHz clock. Requires the private WAV
takes, numpy and FFmpeg. The shipped MP4 includes the finished soundtrack.
"""
import subprocess
import wave

from mix import RATE, RAW, EFFECTS, decode, fade, gain, np

LENGTH = 42
PRINT = RAW/'program.wav'
SEC = np.arange(RATE*LENGTH, dtype='f')/RATE

# In, out and trim (dB). Keep breaths on the master. The quiet final words
# in the last two lines get their own gain rides.
VO = [
    (.12,2.31,-17.7), (2.37,4.17,-17.2),
    (4.95,6.83,-17.5), (6.88,8.22,-17.2), (8.27,9.72,-17.4),
    (10.71,12.48,-17.6), (12.55,14.65,-17.5),
    (16.08,18.55,-17.4), (18.64,20.38,-18.1),
    (22.54,23.87,-17.3), (23.92,25.12,-17.3),
    (25.13,26.03,-17.0), (26.045,27.63,-16.7),
    (28.91,30.94,-17.1), (31.5,33.13,-16.6),
    (36.36,37.09,-16.6), (37.51,38.25,-17.1), (38.47,39.85,-16.8),
]
# Time, effect, active level, stereo pan, playback speed.
EVENTS = [
    (.02,'engine',-28,-.25,.94), (.49,'hook',-25,-.28,1), (.74,'catch',-26,-.2,.95),
    (1.39,'winch',-28,-.15,.99), (3.73,'fling',-22,.12,1.06),
    (3.949,'hit',-18,.27,1), (4.01,'burst',-20,.27,1.14),
    (5.0,'hook',-23,-.25,1.04), (5.37,'winch',-31,-.23,1.26),
    (6.52,'fire',-25,.37,1.08), (6.73,'fling',-21,-.1,1),
    (7.75,'fling',-25,.06,1.11), (7.83,'hit',-22,.07,1.04),
    (8.0,'burst',-25,.22,1.07), (9.21,'fling',-22,-.1,.97),
    (9.61,'hit',-19,.14,1.13), (9.71,'burst',-19,.32,.90),
    (10.63,'tap',-19,-.08,1.18), (11.4,'tap',-21,.25,1.26),
    (11.7,'lock',-25,.14,1.1), (12.66,'engine',-26,-.18,.97),
    (13.42,'fire',-27,.34,.94), (13.61,'burst',-23,-.13,1.08),
    (14.52,'fling',-20,.04,.90), (14.76,'hit',-21,.22,1.17),
    (15.12,'burst',-20,.3,1.18), (15.97,'fling',-25,-.29,.95),
    (16.84,'hit',-23,.20,.9), (17.12,'burst',-26,.16,1.2),
    (18.2,'collect',-28,.19,.96), (19.63,'squelch',-27,.06,1.11),
    (21.71,'back',-23,0,1.08), (21.97,'engine',-25,-.33,1.16),
    (22.57,'fire',-24,.34,.90), (23.28,'fling',-24,-.16,1.03),
    (23.7,'burst',-21,.32,.93), (24.15,'collect',-27,-.3,1.06),
    (24.97,'hook',-24,-.31,.93), (26.37,'fling',-24,-.26,1.09),
    (26.81,'burst',-24,-.09,.94), (27.66,'hit',-19,.22,.93),
    (27.86,'burst',-20,.13,.99), (28.04,'fire',-22,.24,.91),
    (28.61,'fling',-23,-.14,1.05), (29.17,'burst',-22,.24,1.11),
    (30.41,'fling',-24,.02,1.18), (30.91,'hit',-20,.2,.86),
    (31.39,'burst',-23,.3,.96), (31.96,'engine',-24,-.15,.95),
    (33.29,'collect',-23,.03,.85), (34.1,'engine',-20,.16,1.21),
    (35.33,'lock',-25,0,1.32), (39.61,'squelch',-26,.07,.85),
]


def edit(bus, data, at, pan=0.):
    offset=round(at*RATE)
    n=min(len(data),len(bus)-offset)
    # Centered dialogue is present in both channels. Sources stay in phase.
    gains=np.sqrt([1-pan,1+pan]).astype('f')
    bus[offset:offset+n] += data[:n]*gains


def level(data, interval=.16):
    # Short-window leveling within a phrase. A floor keeps room tone quiet.
    hop=480
    chunk=data[:len(data)//hop*hop].reshape(-1,hop)
    energy=np.mean(chunk*chunk,axis=1)
    width=int(interval*RATE/hop)
    kernel=np.hanning(width+2)
    smooth=np.sqrt(np.convolve(energy,kernel/kernel.sum(),mode='same'))
    relative=smooth/(np.max(smooth)+1e-8)
    control=np.clip(relative,.12,1.)**(-.46)
    return data*np.interp(np.arange(len(data)),np.arange(len(control))*hop+hop//2,control)[:,None]


def between(src, start, end):
    return src[round(RATE*start):round(RATE*end)].copy()


def emit(path, signal):
    with wave.open(str(path),'wb') as out:
        out.setparams((2,2,RATE,0,'NONE','not compressed'))
        out.writeframes(np.clip(np.rint(signal*32767),-32768,32767).astype('<i2').tobytes())


def premix():
    full=np.zeros((RATE*LENGTH,2),dtype='f')
    voice=np.zeros_like(full)
    plain=decode(RAW/'reel.wav',1,
                 'highpass=f=80,lowpass=f=14000,equalizer=f=2400:t=q:w=0.85:g=2')
    for start,end,db in VO:
        clip=fade(level(between(plain,start,end)),.015,.028)
        # Join the compound name and shorten the tail before 'Salvage'.
        at=start-(.69 if start>38 else .55 if start>37 else 0)
        edit(voice,gain(clip,db,.75),at)
    # The same call heard in the second sector comes over a narrow radio.
    mara=decode(RAW/'mara.wav',1,'highpass=f=290,lowpass=f=5100,equalizer=f=1700:t=q:w=1.3:g=1')
    answer=between(mara,2.96,4.45)
    edit(voice,gain(fade(level(answer)), -17.2, .68),20.43)
    # These automation points preserve the silence composed into the break
    # and expose the downbeats between lines.
    music=decode(RAW/'trailer.wav',2,'highpass=f=27,equalizer=f=1800:t=q:w=.85:g=-1.6')
    points=[
        (0,-4),(.29,-9),(3.3,-9),(3.52,-11),(3.95,-6),(4.16,0),
        (4.9,0),(5.23,-4.5),(9.46,-4.2),(9.73,1),
        (10.55,1),(10.9,-5.4),(14.42,-4.4),(14.72,0),(16.04,-1.7),
        (16.28,-6.6),(17.24,-5),(17.72,1),(20.22,2),(20.6,-2),
        (21.91,-1),(22.15,.5),(22.56,-4.2),(27.55,-4.8),
        (27.95,.6),(28.8,.6),(29.05,-5.4),(30.75,-5),
        (31.06,-1),(31.5,-4.7),(33.05,-4.7),(33.43,1),(35,.5),
        (36,-2.5),(36.48,-5),(39.17,-4.6),(39.64,1),(40.2,0),(42,-8)
    ]
    envelope=10**(np.interp(SEC,*zip(*points))/20)
    music=fade(music[:len(SEC)],.018,.24)
    edit(full,music*envelope[:len(music),None],0)
    effects=np.zeros_like(full)
    cuts={}
    for stem,slices in EFFECTS.items():
        source=decode(RAW/(stem+'.wav'),1,'highpass=f=39')
        for key,a,b in slices: cuts[key]=between(source,a,b)
    for start,name,db,pan,rate in EVENTS:
        original=cuts[name][:,0]
        pitched=np.interp(np.arange(0,len(original),rate),np.arange(len(original)),original)[:,None]
        tail=.26 if name=='engine' else .09
        sound=fade(pitched,.067 if name=='engine' else .003,tail)
        edit(effects,gain(sound,db,.61),start,pan)
    # Hold one beat of space before the title.
    effects*=np.interp(SEC,[0,34.8,35.1,35.4,35.99,36.6,42],[1,1,.22,.13,.88,.5,1])[:,None]
    emit(RAW/'trailer-vo.wav',voice)
    mix=voice+full+effects
    # Soft limiter only for coincident peaks.
    mix*=1.02
    mag=np.abs(mix)
    excess=np.maximum(mag-.61,0)
    mix=np.where(mag>.61,np.sign(mix)*(.61+.235*np.tanh(excess/.235)),mix)
    print(f'Peak {20*np.log10(np.max(abs(mix))):.2f} dBFS. '
          f'Samples above threshold: {(mag>.61).sum()/mag.size:.4%}.')
    emit(PRINT,fade(mix,.01,.33))


if __name__=='__main__':
    premix()
    measure=subprocess.run(['ffmpeg','-hide_banner','-i',str(PRINT),'-filter_complex',
                            'ebur128=peak=true','-f','null','-'],capture_output=True,check=True)
    print(measure.stderr.decode().split('Summary:')[-1])
