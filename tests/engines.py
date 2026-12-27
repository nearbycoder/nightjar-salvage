"""Extra browser engines. Run after playwright install firefox webkit."""
import sys

from browser import Cockpit, URL, sync_playwright


def check(browser,name):
    c=Cockpit(browser,(1280,800))
    p=c.page
    c.snap(name+'-title')
    p.goto(URL)
    p.wait_for_selector('#wind:enabled')
    p.evaluate('document.fonts.ready')
    c.snap(name+'-manifest')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.check('#assist')
    p.click('#wind')
    p.wait_for_selector('#sorting:visible')
    p.click('#bolt')
    assert p.inner_text('#winchCount').startswith('01')
    p.click('#next')
    p.click('#enlarge')
    p.wait_for_selector('#photo:visible')
    p.click('#photo [data-close]')
    p.click('#listen')
    c.wait(1250)
    print(name,'radio',p.inner_text('#listen'),p.inner_text('#transcript'),flush=True)
    assert p.inner_text('#listen').lower()=='stop'
    assert 'unavailable' not in p.inner_text('#transcript').lower()
    p.click('#watch')
    p.wait_for_selector('#cinema:visible')
    c.wait(1600)
    video=p.evaluate("""() => {
      const v=document.getElementById('trailer')
      return {codec:v.canPlayType('video/mp4; codecs="avc1.64001F, mp4a.40.2"'),
        time:v.currentTime,width:v.videoWidth,captions:v.textTracks[0]?.cues?.length,
        error:v.error?.message}
    }""")
    print(name,'video',video,flush=True)
    if video['codec']:
        assert video['time']>0 and video['width']>0 and video['captions']==19,video
    c.snap(name+'-trailer')
    p.click('#cinema [data-close]')
    p.locator('a[href="play/"]').first.click()
    c.ready()
    c.press('guide')
    c.press('guide-2')
    c.press('back')
    c.press('start')
    c.expect('flight')
    c.wait(650)
    for attempt in range(9):
        if c.hud()['phase']=='2':break
        c.down('Space')
        c.wait(180)
        if attempt==0:
            assert c.hud()['held']=='yes'
            c.snap(name+'-tether')
        if c.hud()['held']=='yes':
            p.wait_for_function("""() => {
              const h = document.getElementById('hud').dataset
              return h.hot==='yes' || h.held==='no'
            }""",timeout=6000)
        c.up('Space')
        c.wait(840)
        if c.hud()['recovery']:
            c.key('e')
    assert c.hud()['phase']=='2',c.hud()
    for _ in range(12):
        if c.hud()['core']:break
        c.key('e')
        c.wait(565)
    assert c.hud()['core'],c.hud()
    c.key('f')
    c.expect('part')
    c.snap(name+'-core')
    c.press('do-2')
    c.expect('dock')
    c.press('do-3')
    c.expect('flight')
    c.key('Escape')
    c.expect('pause')
    p.reload()
    c.ready()
    assert 'continue' in c.button('start').inner_text().lower()
    c.press('start')
    c.expect('flight')
    assert c.hud()['job']=='2'
    c.close()
    print(name,'passed manifest, guide, sling, recovery, upgrade, job 2, pause and reload',flush=True)


if __name__=='__main__':
    failures=[]
    with sync_playwright() as runners:
        for name in sys.argv[1:] or ('firefox','webkit'):
            browser=getattr(runners,name).launch(headless=True)
            try:
                print(name,browser.version,flush=True)
                check(browser,name)
            except Exception:
                import traceback
                traceback.print_exc()
                failures.append(name)
            finally:
                browser.close()
    assert not failures,failures
