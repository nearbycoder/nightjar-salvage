"""Master the supplied Sound takes into self-hosted, gapless game assets.

The published site already contains the encodes. This optional production
script expects the privately retained dry WAV masters in .private/sound.
"""
import json
import subprocess
from pathlib import Path
import numpy as np

BASE = Path(__file__).resolve().parents[1]
RAW = BASE / '.private' / 'sound'
OUT = BASE / 'docs' / 'assets' / 'sound'
OUT.mkdir(exist_ok=True, parents=True)
RATE = 48000

# The cuts include the entire final consonant and room for the next call.
SPEECH = {
    'fenn': ('Fenn', [
        ('break', .18, 4.95, 'Nightjar, you’re clear to break. Hook a wreck. Swing it through those cutters.'),
        ('box', 5.75, 9.83, 'See the green box? Pick it up before we lose it.'),
        ('send', 10.73, 14.25, 'Send me a part, I’ll build you a ship.'),
        ('pilot', 15.65, 19.22, 'That’s a pilot beacon. Get them on the line.'),
        ('escort', 20.64, 24.63, 'Those machines are flying escort. What are they guarding?'),
        ('gates', 25.58, 28.98, 'Convoy’s on your tail. Thread the gates.'),
        ('relays', 30.01, 34.62, 'Easy, now. Take out the relays. Leave the hull alone.'),
        ('sunrise', 35.83, 39.23, 'I’m reading sunrise on every deck.')
    ]),
    'dispatch': ('Fenn', [
        ('fuse', .18, 4.78, 'See those yellow cans? Crack one and the whole line goes.'),
        ('tow', 5.67, 10.45, 'Ease up to that ferry. Let the tow line take the weight.'),
        ('surge', 11.10, 16.39, 'Keep a wreck on the line when that wave hits. It’ll charge right up.'),
        ('hubs', 17.19, 21.79, 'Those red arms will cut you clean in half. Hit the hubs.'),
        ('armor', 22.62, 27.08, 'Thick plating up front. Put some swing into it.'),
        ('corners', 27.50, 32.26, 'We’ve got a whole town back here. Mind the corners.'),
        ('stars', 33.36, 37.43, 'Fresh contracts are in. Pick any star you like.')
    ]),
    'mara': ('Mara', [
        ('distress', .07, 4.55, 'This is Mara, lifeboat nine. Can anyone hear me?'),
        ('seat', 5.37, 8.91, 'I can still fly. Give me a seat.'),
        ('protect', 10.09, 14.99, 'They’re protecting us. Nobody sent the all clear.'),
        ('son', 15.74, 21.30, 'My son was asleep when the doors closed. He’s still in there.'),
        ('code', 22.21, 25.81, 'Take my code. I’ll get you inside.'),
        ('awake', 27.25, 32.25, 'He’s awake. He wants to see the tug.')
    ]),
    'relay': ('Mara', [
        ('freight', .07, 4.45, 'Your little boat pulls like a freight train.'),
        ('lights', 5.60, 10.87, 'Look at the lights. They’re spelling out a name.'),
        ('decks', 11.64, 17.03, 'Those are sleeping quarters. Deck after deck of them.'),
        ('channel', 18.00, 22.98, 'I know this channel. That’s the old evacuation order.'),
        ('override', 24.01, 25.91, 'I’ve got the override.')
    ]),
    'beacon': ('Watchkeeper', [
        ('hold', .15, 4.24, 'Hold position. Evacuation in progress.'),
        ('sleepers', 5.30, 9.70, 'No clearance received. Defend the sleepers.'),
        ('bridge', 10.56, 15.20, 'Civilian override available. Approach the bridge.'),
        ('morning', 16.03, 20.34, 'All clear received. Good morning, passengers.')
    ])
}

EFFECTS = {
    'foley': [
        ('hook', .405, 1.05), ('catch', 1.584, 2.23), ('winch', 3.03, 5.75),
        ('fling', 5.984, 6.91), ('hit', 8.98, 10.41), ('burst', 11.98, 13.78),
        ('fire', 14.98, 15.70), ('collect', 17.983, 19.6), ('hurt', 20.98, 22.04),
        ('squelch', 24.51, 25.72)
    ],
    'jets': [('engine', 1.20, 4.64), ('lock', 7.01,9.12), ('tap',12.29,12.58), ('back',13.39,13.84)]
}


def decode(path, channels=1, filters=None):
    cmd=['ffmpeg','-loglevel','error','-nostdin','-i',str(path)]
    if filters: cmd+=['-af',filters]
    cmd+=['-ar',str(RATE),'-ac',str(channels),'-f','f32le','pipe:1']
    return np.frombuffer(subprocess.check_output(cmd),dtype='<f4').reshape((-1,channels)).copy()


def encode(path, data, rate):
    cmd=['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(RATE),'-ac',str(data.shape[1]),
         '-i','pipe:0','-map_metadata','-1','-c:a','libmp3lame','-b:a',str(rate)+'k',str(path)]
    subprocess.run(cmd,input=data.astype('<f4').tobytes(),check=True)


def fade(data, head=.004, tail=.04):
    for part, secs in ((data,head), (data[::-1],tail)):
        n = min(int(secs*RATE),len(data)//2)
        part[:n] *= np.linspace(0,1,n)[:,None]
    return data


def wrap(x, seconds):
    n = int(seconds*RATE)
    t = np.linspace(0,np.pi*.5,n)[:,None]
    blend = x[-n:]*np.cos(t)+x[:n]*np.sin(t)
    return np.concatenate([x[n:-n],blend])


def gain(data, rms_db=-20, peak=.86):
    # Use the active RMS so a gap between two phrases doesn't raise the gain.
    x=data[:len(data)//960*960].reshape((-1,960*data.shape[1]))
    energy=(x*x).mean(axis=1)
    active=energy[energy>energy.max()*.005]
    rms = np.sqrt(active.mean())
    boost = 10**(rms_db/20) / max(.00001,rms)
    audio = data*boost
    # Soft knee above -6 dB with a preserved linear region.
    above=np.maximum(np.abs(audio)-.5, 0)
    audio=np.where(above>0,np.sign(audio)*(.5+(peak-.5)*np.tanh(above/(peak-.5))),audio)
    return audio.astype('f')


def bank(speech):
    entries = SPEECH if speech else EFFECTS
    name = 'radio' if speech else 'kit'
    listing={}
    chunks=[]
    spacer=np.zeros((5760,1),dtype='f')
    cursor=0
    for raw,table in entries.items():
        filters='highpass=f=105,lowpass=f=9600' if speech else 'highpass=f=35'
        wav=decode(RAW/(raw+'.wav'),1,filters)
        speaker,tracks=table if speech else ('',table)
        for key,start,end,*line in tracks:
            data=wav[round(start*RATE):round(end*RATE)].copy()
            if key=='engine': data=wrap(data,.27)
            else: fade(data,.006 if speech else .002,.053 if speech else .022)
            data=gain(data,-18 if speech else -16)
            listing[key]=[round(cursor/RATE,5),round(len(data)/RATE,5),speaker,*line] if speech else [round(cursor/RATE,5),round(len(data)/RATE,5)]
            if key=='seat':
                clean=decode(RAW/'mara.wav')[round(start*RATE):round(end*RATE)]
                encode(BASE/'docs/media/mara.mp3',gain(fade(clean),-18),128)
            cursor+=len(data)+len(spacer)
            chunks.extend([data,spacer])
    encode(OUT/(name+'.mp3'),np.concatenate(chunks),96 if speech else 112)
    return listing


if __name__=='__main__':
    radio=bank(True)
    kit=bank(False)
    (BASE/'docs/play/cues.js').write_text('// Generated by tools/mix.py. Offsets and lengths in seconds.\n'+
        'export const radio = '+json.dumps(radio,ensure_ascii=False,indent=2)+'\n'+
        'export const kit = '+json.dumps(kit,indent=2)+'\n',encoding='utf-8',newline='\n')
    for name in ('harbor','score','wake'):
        data=wrap(decode(RAW/(name+'.wav'),2),1.35)
        encode(OUT/(name+'.mp3'),gain(data,-19),160)
    for file in sorted(OUT.glob('*.mp3')):
        music=decode(file,2)
        print(file.name,len(music)/RATE,'s',round(abs(music).max(),3),'peak',file.stat().st_size,'bytes')
