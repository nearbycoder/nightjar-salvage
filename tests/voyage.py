"""Play an entire route by mouse, touch or simulated standard Gamepad API events.

The pilot follows the objectives shown on the real HUD and uses the same
recovery button and winch as a player. There is no direct simulation access.
"""
import argparse
from time import monotonic
from playwright.sync_api import TimeoutError as WaitExpired

from browser import Cockpit, chrome, sync_playwright
from controls import Fingers, Pad


class Touch:
    name='touch'

    def __init__(self,browser):
        self.c=Cockpit(browser,(390,844),touch=True,scale=2)
        self.fingers=Fingers(self.c)

    def start(self):
        self.c.press('start')

    def press(self,action):
        if action in ('recover','dock'):
            try:
                self.c.button(action).tap(timeout=340)
            except WaitExpired:
                # A skiff may grab the pickup while the pilot is tapping.
                if self.c.button(action).is_visible():
                    raise
        elif action=='ending':
            self.c.press('do-5')
        else:
            self.c.press(action)

    def grip(self):
        self.fingers.point(1,'winch')

    def release(self):
        self.fingers.release(1)


class Mouse:
    name='mouse'

    def __init__(self,browser):
        self.c=Cockpit(browser,(1280,720))
        self.mouse=self.c.page.mouse

    def start(self):
        self.c.press('start')

    def press(self,action):
        target=self.c.button('do-5' if action=='ending' else action)
        try:
            target.click(timeout=470)
        except WaitExpired:
            if action!='recover' or target.is_visible():
                raise

    @staticmethod
    def brackets(screen):
        """Locate the visible red or orange four-corner targeting brackets.

        On a 1280 x 720 screen the inactive sight spans about 60–80 pixels.
        Read the pixels of an ordinary screenshot. No access to the scene,
        game state, canvas context or entity coordinates is required.
        """
        from io import BytesIO
        from PIL import Image
        import numpy as np
        pixels=np.asarray(Image.open(BytesIO(screen)).convert('RGB'))
        r,g,b=pixels.transpose(2,0,1).astype(np.uint16)
        red=(r>156)&(g*100<46*r)&(g*100>29*r)&(b*100>24*r)&(b*100<38*r)
        amber=(r>171)&(g*100<74*r)&(g*100>61*r)&(b*100>31*r)&(b*100<45*r)
        warm=red|amber
        warm[:43]=False
        warm[675:]=False
        # Allow one pixel of antialiasing on either side of a line.
        m=np.pad(warm,1)
        hit=np.logical_or.reduce([m[dy:dy+720,dx:dx+1280] for dx in range(3) for dy in range(3)])
        y,x=np.nonzero(warm[:632,:1192])
        if not x.size:return None
        upper=hit[y,x+5]&hit[y+5,x]&~hit[y+5,x+5]
        y,x=y[upper],x[upper]
        if not x.size:return None
        best=None
        for span in (60,68,72,80):
            strength=np.zeros(x.shape,dtype=np.uint8)
            for dx in (0,span):
                for dy in (0,span):
                    a=x+dx
                    b=y+dy
                    strength+=hit[b,a]
                    for step in (3,5,7):
                        strength+=hit[b,a+(-step if dx else step)]
                        strength+=hit[b+(-step if dy else step),a]
            k=strength.argmax()
            if strength[k]>=19 and (not best or strength[k]>best[0]):
                best=int(strength[k]),int(x[k])+span//2,int(y[k])+span//2
        return best and best[1:]

    def grip(self):
        pos=self.brackets(self.c.page.screenshot())
        if not pos:return False
        self.mouse.move(*pos)
        self.mouse.down()
        return True

    def release(self):
        self.mouse.up()


class Controller:
    name='pad'

    def __init__(self,browser):
        self.c=Cockpit(browser,(1280,720),scripts=[Pad.script])
        self.pad=Pad(self.c)

    def start(self):
        self.pad.tap(0)

    def press(self,action):
        if action=='recover':
            self.pad.tap(2)
        elif action=='dock':
            self.pad.tap(5)
        else:
            if action=='do-2' and self.c.hud()['focus']=='do-1':
                self.pad.tap(15)
            expected='do-5' if action=='ending' else action
            assert self.c.hud()['focus']==expected,(action,self.c.hud())
            self.pad.tap(0)

    def grip(self):
        self.pad.button(7,True)

    def release(self):
        self.pad.button(7,False)


def voyage(inputs):
    c=inputs.c
    start=monotonic()
    inputs.start()
    c.expect('flight')
    current=(0,0)
    seen=set()
    snaps=set()
    parts=set()
    calls=set()
    losses=0
    last_cast=last_route=held=0
    finished=False
    name='voyage-'+inputs.name
    try:
        while monotonic()-start<1200:
            h=c.hud()
            assert not c.errors,c.errors
            now=monotonic()
            job,contract=int(h['job']),int(h['contract'])
            screen=h['screen']
            if current!=(job,contract):
                current=job,contract
                print(inputs.name,round(now-start,1),'s  Job',job,'contract',contract,flush=True)
                if not contract:seen.add(job)
                began=now
            if h['caption']:calls.add(h['caption'])
            if now-began>123:
                raise AssertionError(('stalled',h))
            if screen!='flight':
                if held:inputs.release()
                held=0
                c.wait(500)
                if screen=='part':
                    if not contract:parts.add(job)
                    if job in (6,12):c.snap(f'{name}-choice-{job}')
                    inputs.press('do-2' if job in (1,2,3,4,6,7,8,11,13) else 'do-1')
                elif screen=='dock':
                    if contract:
                        assert finished
                        print('First contract paid:',round(now-start,1),'s,',len(calls),'calls',flush=True)
                        break
                    if job in (5,9,14):c.snap(f'{name}-berth-{job}')
                    inputs.press('do-3')
                elif screen=='lost':
                    losses+=1
                    print('Loss',losses,job,h['goal'],flush=True)
                    assert losses<=8
                    inputs.press('do-4')
                    began=monotonic()
                elif screen=='ending':
                    assert seen==set(range(1,16)),seen
                    stats=c.page.locator('.epilogue .stats').inner_text().splitlines()
                    print('All clear at',round(now-start,1),'s',stats,
                          len(parts),'cores',losses,'losses',flush=True)
                    c.snap(name+'-ending')
                    c.wait(14000)
                    c.snap(name+'-epilogue')
                    finished=True
                    inputs.press('ending')
                else:
                    raise AssertionError((screen,h))
            else:
                if job in (1,4,6,7,9,11,12,13,14,15) and job not in snaps and now-began>2.6:
                    snaps.add(job)
                    c.snap(f'{name}-job-{job:02}')
                if job==15 and not contract:
                    for text in ['Tow Mara','Approach the bridge','Sending all-clear']:
                        if text.lower() in h['goal'].lower() and text not in snaps:
                            c.snap(name+'-'+text.split()[0])
                            snaps.add(text)
                combat=job!=15 or contract or 'relay' in h['goal'].lower()
                if held and (h['hot']=='yes' or now-held>2.7 or h['held']=='no' or not combat or h['phase']=='2'):
                    inputs.release()
                    held=0
                    last_cast=now
                elif h['phase']=='2' and (h['core'] or h['recovery'].lower()!='core'):
                    inputs.press('dock')
                elif not held and h['recovery'] and now-last_route>1.14 and h['recovery'].lower()!='alloy':
                    inputs.press('recover')
                    last_route=now
                elif not held and combat and h['phase']=='1' and now-last_cast>.64:
                    if inputs.grip() is not False:
                        held=monotonic()
                    else:
                        last_cast=now-.39
            c.wait(88)
        else:
            raise AssertionError('Route timed out')
    except Exception:
        c.snap(name+'-interrupt')
        print(c.hud(),flush=True)
        raise
    assert finished and not c.errors
    c.close()


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('mode',choices=['touch','pad','mouse'])
    args=ap.parse_args()
    with sync_playwright() as runner:
        b=chrome(runner)
        try:
            voyage({'touch':Touch,'pad':Controller,'mouse':Mouse}[args.mode](b))
        finally:
            b.close()
