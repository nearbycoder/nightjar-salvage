"""Acceptance and layout coverage for the public salvage manifest."""
import argparse

from browser import ART, URL, chrome, sync_playwright

KEY = 'nearbycoder.nightjar-salvage.manifest.v1'
BLOCK = """Object.defineProperty(window,'localStorage',{
    get(){throw new DOMException('Storage blocked','SecurityError')}
})"""
SIZES = [
    (320, 568), (375, 667), (390, 844), (412, 915), (568, 320),
    (680, 975), (740, 360), (768, 1024), (820, 1180), (915, 412),
    (980, 830), (1024, 768), (1152, 810), (1280, 720), (1440, 900),
    (1536, 864), (1920, 1080), (2560, 1080),
]


def create(browser, size, touch=False, blocked=False):
    c = browser.new_context(
        viewport={'width':size[0], 'height':size[1]},
        has_touch=touch, is_mobile=touch, device_scale_factor=1,
        reduced_motion='reduce' if touch else 'no-preference'
    )
    if blocked:
        c.add_init_script(script=BLOCK)
    p = c.new_page()
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.on('response', lambda r: errors.append((r.url,r.status)) if r.status>=400 else None)
    p.set_default_timeout(8000)
    p.goto(URL)
    p.wait_for_function('!document.querySelector("#wind").disabled')
    p.evaluate('document.fonts.ready')
    return c,p,errors


def snap(p,name):
    ART.mkdir(parents=True,exist_ok=True)
    p.screenshot(path=str(ART/('site-'+name+'.png')))


def layouts(browser):
    for w,h in SIZES:
        c,p,errors = create(browser,(w,h),w<1000)
        p.locator('#still').evaluate('(el)=>el.decode()')
        p.wait_for_timeout(110)
        geo = p.evaluate("""() => {
          const result = []
          for (const el of document.querySelectorAll(
              'a,button,.scope,table,.deck,.station,.headline,.monitor,.devices,.wrap,.transceiver')) {
            if (!el.getClientRects().length)continue
            const {left, right} = el.getBoundingClientRect()
            if(left<-.5 || right>innerWidth+.5 || el.scrollWidth>el.clientWidth+3 && el.clientWidth) {
              result.push([el.id||el.className||el.innerText, left,right,el.scrollWidth-el.clientWidth])
            }
          }
          return [document.documentElement.scrollWidth, innerWidth, result,
            document.querySelector('#watch').getBoundingClientRect().bottom]
        }""")
        assert geo[0]==geo[1]==w and not geo[2] and geo[3]<=h,(w,h,geo)
        if w in (320,375,390,568,680,740,768,820,980,1024,1152,1280,1440,1920,2560):
            snap(p,'hero-'+str(w))
        if w in (320,390,768,980,1280,1440):
            for section in ['manifest','log','controls','radio','top']:
                p.locator('#'+section).evaluate("""el=>el.scrollIntoView(
                    {block:'start',behavior:'instant'})""")
                p.wait_for_timeout(110)
                if section!='top':snap(p,section+'-'+str(w))
        assert not errors, errors
        c.close()
    print('PASS',len(SIZES),'layouts')


def yard(browser,touch=False):
    c,p,errors = create(browser,(375,760) if touch else (1280,810),touch)
    act = p.tap if touch else p.click
    if touch:
        act('#menu')
        assert p.is_visible('#links')
        act('#links a[href="#manifest"]')
        assert not p.is_visible('#links')
    p.locator('#bench').evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
    p.wait_for_timeout(120)
    if not touch:
        p.focus('#wind')
        p.keyboard.down('Space')
        p.wait_for_selector('#wind.ready')
        p.keyboard.up('Space')
    else:
        assert p.is_checked('#assist')
        act('#wind')
    for i,choice in enumerate(['bolt','send','send','bolt']):
        if i==1 and not touch:
            p.check('#assist')
        if i:
            act('#wind')
        p.wait_for_selector('#sorting:not([hidden])')
        assert p.locator('.cargo .next td').last.inner_text().lower()=='recovered'
        if not i:snap(p,'choice-'+str(touch))
        act('#'+choice)
        assert p.inner_text('#winchCount').startswith(f'0{i+1}')
    assert '9.17' in p.inner_text('#instruction')
    assert p.locator('.sent').count()==2 and p.locator('.fitted').count()==2
    snap(p,'signed-'+str(touch))
    act('#signed a')
    p.locator('#radio').evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
    assert p.is_hidden('#life')
    p.focus('#dial')
    for _ in range(24):
        p.keyboard.press('ArrowLeft')
    assert p.is_disabled('#listen')
    assert 'strong' in p.inner_text('#strength').lower()
    act('#lower')
    assert p.is_visible('#life')
    assert 'lifeboat nine' in p.inner_text('#transcript')
    assert p.evaluate('k=>localStorage.getItem(k)',KEY)=='lifeboat-9'
    snap(p,'found-'+str(touch))
    for preset in [917,886,942]:
        act(f'[data-frequency="{preset}"]')
        act('#listen')
        p.wait_for_timeout(450)
        assert p.inner_text('#listen').lower()=='stop'
        assert 'unavailable' not in p.inner_text('#transcript')
        act('#listen')
    act('#again')
    assert p.inner_text('#winchCount').startswith('00')
    if not touch:
        p.uncheck('#assist')
        act('#wind')
        assert p.inner_text('#meters').lower()=='winding'
        act('#wind')
        p.wait_for_function("document.querySelector('#instruction').textContent.includes('widened')")
    act('#reset')
    for i,term in enumerate(['W A S D','open space','left pad','Left stick']):
        entry=p.locator('.devices button').nth(i)
        entry.tap() if touch else entry.click()
        assert term in p.inner_text('#actions'),term
    for i in range(4):
        act('#next')
        assert p.inner_text('#shotIndex').startswith(f'0{i+2}')
        p.locator('#still').evaluate('image=>image.decode()')
    act('#enlarge')
    assert 'watchkeeper' in p.inner_text('#photo-title').lower()
    p.keyboard.press('ArrowRight')
    p.locator('#fullStill').evaluate('image=>image.decode()')
    assert 'slip dock' in p.inner_text('#photo-title').lower()
    act('#photoPrev')
    assert 'watchkeeper' in p.inner_text('#photo-title').lower()
    p.keyboard.press('Escape')
    assert not p.is_visible('#photo')
    p.reload()
    p.wait_for_selector('#life')
    act('.launchers a')
    p.wait_for_selector('[data-act="start"]')
    assert p.url==URL+'play/'
    act('[data-act="start"]')
    p.wait_for_selector('body[data-screen="flight"]')
    p.wait_for_timeout(310)
    snap(p,'flag-'+str(touch))
    assert not errors,errors
    c.close()
    print('PASS', 'touch' if touch else 'mouse/keyboard','manifest, assignment, shortwave, crossover, handbook, gallery')


def blocked_storage(browser):
    c,p,errors = create(browser,(390,844),True,True)
    p.focus('#dial')
    for _ in range(25): p.keyboard.press('ArrowLeft')
    assert 'cannot be saved' in p.inner_text('#radioHint')
    p.tap('#listen')
    p.wait_for_timeout(600)
    assert p.inner_text('#listen').lower()=='stop'
    p.tap('#higher')
    assert p.is_disabled('#listen')
    assert not errors,errors
    c.close()
    print('PASS blocked storage')


def native_sound(browser):
    # Simulate a browser without AudioContext and observe the public
    # HTMLMediaElement events. Verify it seeks to Fenn's station rather
    # than playing the start of the shared radio MP3.
    context=browser.new_context()
    context.add_init_script(script="""{
      window.AudioContext=window.webkitAudioContext=undefined
      const Native=window.Audio
      window.mediaStops=[]
      window.Audio=function() {
        const audio=new Native()
        audio.addEventListener('pause',()=>window.mediaStops.push(audio.currentTime))
        return audio
      }
    }""")
    p=context.new_page()
    p.goto(URL)
    p.click('#listen')
    p.wait_for_function("document.querySelector('#listen').getAttribute('aria-pressed')==='true'")
    p.wait_for_function("document.querySelector('#listen').getAttribute('aria-pressed')==='false'",timeout=8000)
    stops=p.evaluate('window.mediaStops')
    assert stops and 20.26<stops[-1]<20.65,stops
    assert 'unavailable' not in p.inner_text('#transcript').lower()
    print('PASS native audio, station stopped at',round(stops[-1],2),'s')
    context.close()


def watch(browser,touch):
    c,p,errors = create(browser,(375,740) if touch else (1280,810),touch)
    assert not p.evaluate("document.querySelector('#trailer').currentTime")
    p.evaluate("""() => {
      const t = document.getElementById('trailer').textTracks[0]
      window.shownCues = new Set()
      t.addEventListener('cuechange', () => {
        for(const c of t.activeCues)window.shownCues.add(c.startTime)
      })
    }""")
    (p.tap if touch else p.click)('#watch')
    p.wait_for_function("document.querySelector('#trailer').currentTime>1.0")
    p.wait_for_function("document.querySelector('track').readyState===2")
    info = p.evaluate("""() => {
        const t = document.getElementById('trailer')
        const caption = t.textTracks[0]
        return [t.videoWidth,t.videoHeight,t.duration,caption.language,caption.mode,
            caption.cues.length,caption.activeCues[0]?.text||'']
    }""")
    print('Trailer',info)
    assert info[:2]==[1280,720] and 41.9<info[2]<42.1
    assert info[3:5]==['en','showing'] and info[5]>=9 and info[6]
    snap(p,'trailer-'+str(touch))
    if touch:
        p.tap('#cinema [data-close]')
    else:
        for second in (7,12,15,21,27,31,35,39):
            p.wait_for_function('s=>document.querySelector("#trailer").currentTime>=s',arg=second,timeout=12000)
            snap(p,'trailer-%02d'%second)
        p.wait_for_function('document.querySelector("#trailer").ended')
        result=p.evaluate("""() => {
           const q = document.getElementById('trailer').getVideoPlaybackQuality()
           return [shownCues.size,q.totalVideoFrames,q.droppedVideoFrames]
        }""")
        print('Cues, frames, dropped',result)
        assert result[0]==info[5] and result[1]>=1258,result
        p.keyboard.press('Escape')
    p.wait_for_function("document.querySelector('#trailer').paused")
    assert not p.is_visible('#cinema')
    assert not errors,errors
    c.close()


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('case',nargs='?',choices=['all','layouts','yard','watch'],default='all')
    args=ap.parse_args()
    with sync_playwright() as d:
        b=chrome(d)
        if args.case in ('all','layouts'):layouts(b)
        if args.case in ('all','yard'):
            yard(b)
            yard(b,True)
            blocked_storage(b)
            native_sound(b)
        if args.case in ('all','watch'):
            watch(b,False)
            watch(b,True)
        b.close()
