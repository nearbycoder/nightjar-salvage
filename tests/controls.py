"""Play the opening job on each control scheme, using the production UI."""
from browser import Cockpit, chrome, ART, URL
from playwright.sync_api import sync_playwright
from time import monotonic


def frame(page):
    page.evaluate('() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')


def visible(c, prefix):
    c.wait(225)
    bad = c.page.evaluate("""() => [...document.querySelectorAll('button,a,input,.mission,.console,.toggle,.range,.ledger,.iconbtn')]
      .filter(e=>e.getClientRects().length)
      .filter(e=>{
        const r=e.getBoundingClientRect()
        return r.left < -1 || r.right > innerWidth+1 || r.width < 1
      }).map(e=>[e.dataset.act||e.id||e.className, e.getBoundingClientRect().toJSON()])
    """)
    if bad:
        print('overflow', prefix, bad, flush=True)
    c.snap(prefix)
    return bad


def touch_matrix(browser):
    issues = []
    for size in [(320,568),(360,780),(390,844),(568,320),(667,375),(844,390),(768,1024),(1024,768)]:
        c = Cockpit(browser, size, touch=True, scale=1)
        name = 'layout-' + 'x'.join(map(str, size)) + '-'
        print(name, flush=True)
        issues.extend(visible(c, name+'title'))
        c.press('guide')
        issues.extend(visible(c, name+'guide'))
        c.press('guide-2')
        issues.extend(visible(c, name+'handbook'))
        c.press('back')
        c.press('settings')
        issues.extend(visible(c, name+'settings'))
        c.press('back')
        c.press('start')
        c.expect('flight')
        c.wait(440)
        issues.extend(visible(c, name+'flight'))
        c.press('pause')
        c.expect('pause')
        issues.extend(visible(c, name+'pause'))
        c.close()
    assert not issues


class Pad:
    script = """
    window.pad = {
      mapping:'standard',connected:true,id:'Test standard controller',index:0,
      buttons:Array.from({length:17},()=>({value:0,pressed:false,touched:false})),
      axes:[0,0,0,0]
    }
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad,null,null,null]})
    """

    def __init__(self, game):
        self.c = game

    def axis(self, *axes):
        self.c.page.evaluate('axes=>{window.pad.axes=axes}', list(axes))
        frame(self.c.page)

    def button(self, n, active):
        self.c.page.evaluate("""([n,active]) => {
            window.pad.buttons[n] = {pressed:active, value:Number(active), touched:active}
        }""", [n, active])
        frame(self.c.page)

    def tap(self, *buttons):
        for n in buttons:
            self.button(n, True)
            self.button(n, False)


def gamepad(browser):
    c = Cockpit(browser, scripts=[Pad.script])
    pad = Pad(c)
    pad.tap(15,0)
    c.expect('guide')
    pad.tap(1,15,0)
    c.expect('settings')
    pad.tap(1,14,14,0)
    c.expect('flight')
    pad.axis(.5,-.42,.9,.23)
    c.wait(195)
    pad.axis(0,0,0,0)
    pad.tap(1,3,9)
    c.expect('pause')
    pad.tap(13,13,13,0)
    c.expect('restart')
    pad.tap(15,0)
    c.expect('flight')
    for i in range(9):
        if c.hud()['phase'] != '1':
            break
        pad.button(7, True)
        c.wait(200)
        if i == 0:
            c.snap('pad-tether')
        if c.hud()['held'] == 'yes':
            c.page.wait_for_function("document.querySelector('#hud').dataset.hot==='yes' || document.querySelector('#hud').dataset.held==='no'",timeout=5500)
        pad.button(7, False)
        c.wait(820)
        if c.hud()['recovery']:
            pad.tap(2)
    assert c.hud()['phase'] == '2', c.hud()
    for _ in range(7):
        if c.hud()['core']:
            break
        pad.tap(2)
        c.wait(670)
    pad.tap(5)
    c.expect('part')
    pad.tap(15,0)
    c.expect('dock')
    c.wait(280)
    c.snap('pad-dock')
    pad.tap(0)
    c.expect('flight')
    assert c.hud()['job'] == '2'
    pad.tap(9)
    c.expect('pause')
    pad.tap(1)
    c.expect('flight')
    c.page.evaluate('window.pad.connected=false')
    c.expect('pause')
    c.close()


class Fingers:
    def __init__(self, c):
        self.c = c
        self.cdp = c.context.new_cdp_session(c.page)
        self.points = {}

    def point(self, id, element, dx=0, dy=0):
        box = self.c.page.locator('#'+element).bounding_box()
        kind = 'touchMove' if id in self.points else 'touchStart'
        self.points[id] = {
            'id':id, 'x':box['x']+box['width']/2+dx, 'y':box['y']+box['height']/2+dy
        }
        self.send(kind)

    def release(self, id):
        self.points.pop(id)
        self.send('touchEnd')

    def send(self, kind):
        self.cdp.send('Input.dispatchTouchEvent', {'type':kind, 'touchPoints':list(self.points.values())})
        frame(self.c.page)


def touchscreen(browser):
    c = Cockpit(browser, (390,844), touch=True, scale=2)
    touch = Fingers(c)
    c.press('settings')
    c.press('aid-2')
    c.press('toggle-reduce')
    c.press('toggle-detail')
    c.press('toggle-mute')
    c.press('back')
    c.press('start')
    c.expect('flight')
    assert c.page.get_by_role('group', name='Thrust joystick').is_visible()
    touch.point(1,'wheel')
    touch.point(1,'wheel',-26,-22)
    touch.point(2,'winch')
    touch.point(2,'winch',11,-32)
    c.wait(500)
    c.snap('multi-touch')
    assert c.hud()['held'] == 'yes'
    touch.release(2)
    touch.release(1)
    assert c.hud()['held'] == 'no'
    c.press('pause')
    c.expect('pause')
    c.press('resume')
    c.expect('flight')
    c.press('pause')
    c.press('restart')
    c.press('do-9')
    c.expect('flight')
    for i in range(8):
        if c.hud()['phase'] != '1':
            break
        touch.point(1,'winch')
        c.wait(150)
        if c.hud()['held'] == 'yes':
            c.page.wait_for_function("document.querySelector('#hud').dataset.hot==='yes' || document.querySelector('#hud').dataset.held==='no'",timeout=4700)
        if i == 0:
            c.snap('touch-hot')
        touch.release(1)
        c.wait(1050)
        if c.button('recover').is_visible():
            c.press('recover')
    assert c.hud()['phase'] == '2', c.hud()
    for _ in range(10):
        if c.hud()['core']:
            break
        c.press('recover')
        c.wait(720)
    c.snap('touch-bank')
    c.press('dock')
    c.expect('part')
    c.snap('touch-choice')
    c.press('do-2')
    c.expect('dock')
    c.press('yard')
    c.press('do-32')
    c.press('yard-2')
    c.snap('touch-yard')
    c.press('back')
    c.press('do-3')
    c.expect('flight')
    c.page.set_viewport_size({'width':844,'height':390})
    c.wait(480)
    c.snap('touch-rotated')
    c.press('pause')
    c.press('title')
    c.page.reload()
    c.ready()
    c.press('start')
    c.expect('flight')
    assert c.hud()['job'] == '2'
    c.close()


def handbook_scroll(browser):
    c=Cockpit(browser,(375,660),scripts=[Pad.script])
    pad=Pad(c)
    c.press('guide')
    c.press('guide-2')
    body=c.page.locator('.console-body')
    y=lambda:body.evaluate('el=>el.scrollTop')
    assert body.evaluate('el=>el.scrollHeight>el.clientHeight+50')
    c.key('PageDown')
    assert y()>0
    c.key('PageUp')
    assert y()<2
    before=c.hud()['focus']
    pad.axis(0,0,0,.9)
    c.wait(480)
    pad.axis(0,0,0,0)
    assert y()>54 and c.hud()['focus']==before
    pad.axis(0,0,0,-1)
    c.wait(610)
    pad.axis(0,0,0,0)
    assert y()<2
    pad.tap(1)
    c.expect('title')
    c.close()


def single_finger(browser):
    c=Cockpit(browser,(390,844),touch=True,scale=2)
    touch=Fingers(c)
    c.press('start')
    c.expect('flight')
    c.wait(260)
    c.snap('first-touch')
    touch.point(1,'field',-8,65)
    assert c.hud()['held']=='yes'
    c.wait(180)
    c.snap('first-finger-wreck')
    # Pass over the near cutter, drag to the far one and re-acquire the
    # near target. A few pixels of wobble must not spoil the release.
    touch.point(1,'field',-29,-116)
    touch.point(1,'field',72,-219)
    c.wait(80)
    touch.point(1,'field',-34,-116)
    touch.point(1,'field',-38,-113)
    assert 'on target' in c.hud()['prompt'].lower(),c.hud()
    c.page.wait_for_function("document.querySelector('#hud').dataset.hot==='yes'",timeout=5300)
    touch.release(1)
    c.wait(900)
    c.snap('first-finger-result')
    assert '1 LEFT' in c.hud()['goal'].upper(),c.hud()
    touch.point(1,'winch')
    c.wait(180)
    assert c.hud()['held']=='yes'
    touch.points.clear()
    touch.send('touchCancel')
    assert c.hud()['held']=='no'
    c.close()


def pointer(browser):
    c = Cockpit(browser, (1280,720))
    mouse = c.page.mouse
    c.press('guide')
    c.press('device-1')
    c.press('back')
    c.press('start')
    c.press('pause')
    c.press('resume')
    c.press('pause')
    c.press('restart')
    c.press('do-9')
    c.expect('flight')
    mouse.click(410,375,button='right')
    c.wait(90)
    mouse.move(447,349)
    mouse.down()
    mouse.move(787,301,steps=8)
    c.wait(275)
    assert c.hud()['held'] == 'yes', c.hud()
    c.snap('pointer-drag')
    mouse.up()
    c.wait(930)
    assert '1 LEFT' in c.hud()['goal'].upper(), c.hud()
    mouse.move(990,485)
    mouse.down()
    mouse.move(975,506,steps=5)
    c.wait(280)
    mouse.up()
    c.wait(1050)
    assert c.hud()['phase'] == '2', c.hud()
    c.press('recover')
    c.page.wait_for_function("document.querySelector('#core').textContent === 'CORE'")
    c.press('dock')
    c.expect('part')
    c.press('do-1')
    c.press('yard')
    c.press('do-32')
    c.press('back')
    c.press('do-3')
    c.expect('flight')
    assert c.hud()['job'] == '2'
    c.close()


def access(browser):
    blocked = """Object.defineProperty(window,'localStorage',{
        get(){throw new DOMException('Persistence blocked','SecurityError')}
    })"""
    c = Cockpit(browser,(960,690),scripts=[blocked], reduced_motion='reduce')
    assert 'STORAGE UNAVAILABLE' in c.page.locator('.pilot-ready').inner_text().upper()
    c.select('settings')
    assert c.button('toggle-reduce').get_attribute('aria-pressed') == 'true'
    c.select('toggle-latch')
    c.select('toggle-captions')
    c.key('Escape')
    c.key('m')
    c.select('start')
    c.key('Space')
    c.wait(230)
    assert c.hud()['held'] == 'yes'
    c.key('Space')
    c.wait(120)
    assert c.hud()['held'] == 'no'
    c.page.evaluate("window.dispatchEvent(new Event('blur'))")
    c.expect('pause')
    c.page.evaluate("window.dispatchEvent(new Event('focus'))")
    c.key('p')
    c.expect('flight')
    c.key('h')
    c.expect('guide')
    c.key('Escape')
    c.expect('pause')
    c.select('restart')
    c.select('do-9')
    c.expect('flight')
    c.wait(200)
    c.snap('access')
    c.close()


def checkpoints(browser):
    # Deliberately damage data only in a disposable test profile. The
    # campaign tests never edit storage or feed a checkpoint to the game.
    key='nearbycoder.nightjar-salvage.v1'
    c=Cockpit(browser)
    p=c.page
    def damage(backup):
        p.goto(URL)
        p.evaluate("""([key,both]) => {
            if(both)localStorage.removeItem(key+'.previous')
            localStorage.setItem(key,'{"save":')
        }""",[key,backup])
        p.goto(URL+'play/')
        c.ready()
    damage(True)
    assert 'unreadable save' in p.locator('.pilot-ready').inner_text().lower()
    c.key('Enter')
    c.expect('flight')
    c.key('m')
    c.wait(280)
    c.key('Escape')
    c.expect('pause')
    damage(False)
    assert 'recovered checkpoint' in p.locator('.pilot-ready').inner_text().lower()
    c.press('start')
    c.expect('flight')
    assert p.locator('#soundToggle').get_attribute('aria-label')=='Unmute audio'
    c.key('m')
    c.key('Escape')
    p.reload()
    c.ready()
    assert 'local checkpoint' in p.locator('.pilot-ready').inner_text().lower()
    assert 'continue' in c.button('start').inner_text().lower()
    c.close()


def audio_recovery(browser):
    c=Cockpit(browser)
    attempts={}
    def drop_first(route):
        name=route.request.url.split('/')[-1]
        attempts[name]=attempts.get(name,0)+1
        if attempts[name]==1 and name in ('score.mp3','kit.mp3','radio.mp3'):
            route.abort()
        else:
            route.continue_()
    c.page.route('**/sound/*.mp3',drop_first)
    c.key('Enter')
    c.expect('flight')
    c.page.wait_for_selector('#transmission:visible')
    assert 'Fenn' in c.page.locator('#voice').text_content()
    c.page.wait_for_selector('#transmission:visible',state='hidden')
    c.wait(920)
    for name in ('score.mp3','kit.mp3'):
        assert attempts[name]==2, attempts
    c.key('Escape')
    c.press('restart')
    c.press('do-9')
    c.expect('flight')
    c.page.wait_for_selector('#transmission:visible')
    for _ in range(3):
        c.key('Escape')
        c.expect('pause')
        c.key('Escape')
        c.expect('flight')
    assert attempts=={'score.mp3':2,'kit.mp3':2,'radio.mp3':2,'harbor.mp3':1},attempts
    c.close()


def loss(browser):
    c = Cockpit(browser)
    c.key('Enter')
    c.expect('flight')
    c.page.wait_for_function("document.body.dataset.screen === 'lost'", timeout=125000)
    c.wait(380)
    c.snap('tug-lost')
    c.key('Enter')
    c.expect('flight')
    assert c.page.locator('#hpNum').inner_text() == '5/5'
    c.close()


if __name__ == '__main__':
    import sys
    with sync_playwright() as p:
        browser = chrome(p)
        failed = []
        for name in sys.argv[1:] or ['gamepad','handbook_scroll','touchscreen','single_finger','pointer','access','checkpoints','audio_recovery','touch_matrix','loss']:
            start=monotonic()
            try:
                globals()[name](browser)
                print('passed', name, round(monotonic()-start,1), flush=True)
            except Exception as error:
                import traceback
                traceback.print_exc()
                for context in browser.contexts:
                    for page in context.pages:
                        print(name, page.locator('body').inner_text()[:500],
                              page.evaluate('document.activeElement.dataset.act'), flush=True)
                        ART.mkdir(parents=True,exist_ok=True)
                        page.screenshot(path=str(ART / (name+'-error.png')))
                    context.close()
                failed.append(name)
        browser.close()
        assert not failed,failed
