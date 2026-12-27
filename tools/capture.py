"""Record a fresh, input-driven run of the static game for editing.

Use the same local server and Playwright setup as tests/browser.py.
Only the screen recorder advances presentation frames. Simulation speeds,
save data and the production Wasm are untouched. This is separate from the
real-time browser tests. Allow about 4 GiB for the 1080p rushes.
"""
import base64
import csv
import os
from pathlib import Path
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tests'))
from browser import chrome, URL

OUT = ROOT / '.private' / 'rushes'
FPS = 30

# Supply one animation callback for each photograph. All normal 120 Hz
# simulation ticks run, including winch dilation, collisions and hit stops.
CAMERA = """(() => {
  let clock=0, serial=0
  const frames=new Map()
  performance.now=()=>clock
  window.requestAnimationFrame=cb=>{frames.set(++serial,cb);return serial}
  window.cancelAnimationFrame=id=>frames.delete(id)
  window.exposeFrame = () => {
    clock+=1000/30
    const batch=[...frames.values()]
    frames.clear()
    for(const callback of batch)callback(clock)
    const get=id=>document.getElementById(id)
    const h=get('hud').dataset
    return [document.body.dataset.screen,h.job,h.phase,h.held,h.hot,h.boost,
            get('score').textContent,get('task').textContent,get('core').textContent,
            !get('recover').hidden?get('recover').textContent:'',get('hpNum').textContent,
            document.activeElement.dataset.act]
  }
})()"""


class Reel:
    def __init__(self, browser):
        OUT.mkdir(exist_ok=True,parents=True)
        self.context=browser.new_context(viewport={'width':1536,'height':864},device_scale_factor=1.25)
        self.context.add_init_script(script=CAMERA)
        self.p=p=self.context.new_page()
        self.session=self.context.new_cdp_session(p)
        self.errors=[]
        p.on('pageerror',lambda err:self.errors.append(str(err)))
        p.goto(URL+'play/',wait_until='networkidle')
        p.evaluate('document.fonts.ready')
        assert p.evaluate("document.body.dataset.screen")=='title'
        assert 'LAUNCH' in p.locator('[data-act=start]').inner_text().upper()
        self.press=p.keyboard.press
        self.down=p.keyboard.down
        self.up=p.keyboard.up
        self.select('settings')
        self.select('toggle-captions')
        p.keyboard.press('Escape')
        p.keyboard.press('m')
        p.keyboard.press('m')
        # Keep the normal unmuted indicator. The trailer has its own mix.
        self.select('settings')
        for i in range(20):
            if p.evaluate('document.activeElement.dataset.range')=='volume':
                self.press('Home')
                break
            self.press('Tab')
        self.press('Escape')
        self.select('start')
        self.frame=0
        self.job=0
        self.total=0
        self.log=open(OUT/'timecode.csv','w',encoding='utf-8',newline='')
        self.rows=csv.writer(self.log)
        self.rows.writerow(['job','frame','screen','phase','held','hot','boost','score','goal','core','recover','hp','focus'])
        self.started=time.monotonic()
        self.path=None

    def select(self,action,optional=False):
        exists=self.p.locator('[data-act="'+action+'"]:not(:disabled)').count()
        if not exists and optional:
            return False
        for _ in range(36):
            if self.p.evaluate('document.activeElement.dataset.act')==action:
                self.press('Enter')
                return True
            self.press('Tab')
        raise ValueError(f'Action {action} not found')

    def expose(self):
        screen,job,phase,held,hot,boost,score,goal,core,recover,hp,focus=self.p.evaluate('exposeFrame()')
        assert not self.errors,self.errors
        job=int(job)
        if self.job!=job:
            self.job=job
            self.frame=0
            self.path=OUT/f'job-{job:02}'
            self.path.mkdir(exist_ok=True)
            self.log.flush()
            print(f'{time.monotonic()-self.started:.1f}s  {self.total} frames  job {job}',flush=True)
        shot=self.session.send('Page.captureScreenshot',{'format':'jpeg','quality':97,'fromSurface':True,'optimizeForSpeed':True})
        (self.path/f'{self.frame:05}.jpg').write_bytes(base64.b64decode(shot['data']))
        self.rows.writerow([job,self.frame,screen,phase,held,hot,boost,score,goal,core,recover,hp,focus])
        self.frame+=1
        self.total+=1
        if self.frame%300==0:
            self.log.flush()
            print(f'   {self.frame//FPS}s  {screen}  {hp}  {goal}',flush=True)
        return screen,job,phase,held=='yes',hot=='yes',boost=='yes',bool(core),recover

    def linger(self,seconds):
        for _ in range(round(seconds*FPS)):
            self.expose()

    def record(self):
        last_job,pressed,last_throw,last_route=0,0,-99,-99
        won=False
        retry_count=0
        while self.total<FPS*850:
            screen,job,phase,held,hot,boost,core,recover=self.expose()
            if self.frame>FPS*120:
                raise TimeoutError('Long assignment',job)
            if last_job!=job:
                last_job=job
                last_throw=last_route=-99
            n=self.frame
            if screen!='flight':
                self.up('Space')
                self.up('d')
                self.up('w')
                pressed=0
                if screen=='part':
                    self.linger(.65)
                    if job in (1,2,3,4,7,9,11):
                        self.press('ArrowRight')
                    self.linger(1.7 if job==1 else .48)
                    self.press('Enter')
                elif screen=='dock':
                    self.linger(.6)
                    if job==1:
                        self.select('yard')
                        self.linger(.52)
                        self.select('do-32',True)
                        self.linger(.54)
                        self.press('Escape')
                    if job in (4,8):
                        self.select('yard')
                        self.linger(.82)
                        self.select('do-12' if job==4 else 'do-13',True)
                        self.linger(.78)
                        self.select('yard-1')
                        self.linger(.8)
                        self.select('do-20',True)
                        self.select('do-21',True)
                        self.linger(.4)
                        self.select('yard-2')
                        self.linger(1.2)
                        self.press('Escape')
                    self.select('do-3')
                elif screen=='lost':
                    retry_count+=1
                    assert retry_count<5
                    self.linger(.65)
                    self.select('do-4')
                elif screen=='ending':
                    self.linger(14)
                    won=True
                    break
                else:
                    raise RuntimeError(screen)
                continue

            if phase=='2':
                if pressed:
                    self.up('Space')
                    pressed=0
                if core:
                    self.linger(.54)
                    if self.p.evaluate("document.body.dataset.screen=='flight'"):
                        self.press('f')
                elif n-last_route>21:
                    self.press('e')
                    last_route=n
                continue
            if job==1:
                if n==14: self.down('w')
                if n==23: self.up('w')
                if n==78: self.down('d')
                if n==97: self.up('d')
            if job in (2,7,12):
                if n==8: self.down('d')
                if n==22: self.up('d')
            if n-last_route>23 and recover and recover!='Alloy':
                self.press('e')
                last_route=n
            if pressed:
                minimum=63 if job==1 and pressed<45 else 11
                if (hot and n-pressed>minimum) or (n-pressed>max(minimum+40,70)) or (not held and n-pressed>10):
                    self.up('Space')
                    last_throw=n
                    pressed=0
            elif n-last_throw>17 and n>(30 if job==1 else 9) and not (job==15 and 'relay' not in self.p.locator('#task').text_content().lower()):
                self.down('Space')
                pressed=n
        self.log.close()
        assert won
        print(f'{self.total} frames across {self.job} jobs. {retry_count} losses.',flush=True)


if __name__=='__main__':
    with sync_playwright() as p:
        browser=chrome(p)
        try:
            Reel(browser).record()
        finally:
            browser.close()
