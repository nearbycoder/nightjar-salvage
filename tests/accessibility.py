"""Automated axe checks complement the launch and control tests.

Supply a local axe-core/axe.min.js in NIGHTJAR_AXE or install in the
ignored .private/tools directory. Axe runs in the test context only.
"""
from pathlib import Path
import os
import sys

from playwright.sync_api import expect

from browser import Cockpit, chrome, ROOT, sync_playwright
from controls import Fingers

AXE = Path(os.environ.get('NIGHTJAR_AXE',ROOT/'.private/tools/node_modules/axe-core/axe.min.js'))
SCAN = """async () => (await axe.run({resultTypes:['violations']})).violations
    .map(v=>[v.id,v.impact,v.nodes.slice(0,5).map(node=>[node.target,node.failureSummary])])"""


def scan(page,name):
    if not page.evaluate("typeof window.axe !== 'undefined'"):
        page.add_script_tag(path=str(AXE))
    issues=page.evaluate(SCAN)
    print(name,len(issues),'violations')
    for code,impact,nodes in issues:
        print(' ',code,impact)
        for target,explain in nodes:
            print(' ',target,explain)
    return len(issues)


def cockpit(browser):
    c=Cockpit(browser,(390,844),touch=True)
    fingers=Fingers(c)
    p=c.page
    count=scan(p,'Title')
    for menu in ('settings','guide'):
        c.press(menu)
        count+=scan(p,menu)
        c.press('back')
    c.press('start')
    c.expect('flight')
    wheel=p.get_by_role('group',name='Thrust joystick')
    expect(wheel).to_be_visible()
    expect(wheel).to_have_accessible_description(
        'Drag to thrust. You can also tap open space, use WASD or the arrow keys, '
        'or move the left gamepad stick.'
    )
    count+=scan(p,'Touch launch')
    fingers.point(1,'wheel',14,-19)
    fingers.point(2,'winch')
    assert c.hud()['held']=='yes'
    count+=scan(p,'Touch sling')
    fingers.release(2)
    fingers.release(1)
    assert c.hud()['held']=='no'
    c.press('pause')
    count+=scan(p,'Pause')
    c.press('restart')
    count+=scan(p,'Retry')
    c.press('do-9')
    c.expect('flight')
    for _ in range(8):
        if c.hud()['phase']=='2':break
        fingers.point(1,'winch')
        p.wait_for_function("""() => {
          const h=document.getElementById('hud').dataset
          return h.hot==='yes' || h.held==='no'
        }""",timeout=5600)
        fingers.release(1)
        c.wait(980)
    assert c.hud()['phase']=='2'
    for _ in range(6):
        if c.hud()['core']:break
        c.press('recover')
        c.wait(730)
    assert c.hud()['core']
    c.press('dock')
    c.expect('part')
    count+=scan(p,'Core decision')
    c.press('do-2')
    c.expect('dock')
    count+=scan(p,'Berth')
    for base in ('yard','log'):
        c.press(base)
        for i in range(3):
            c.press(f'{base}-{i}')
            count+=scan(p,f'{base} page {i+1}')
        c.press('back')
    c.close()
    return count


def manifest(browser):
    from browser import URL
    count=0
    for size,touch in [((1280,800),False),((390,844),True)]:
        c=browser.new_context(viewport=dict(zip(('width','height'),size)),
                              has_touch=touch,is_mobile=touch,reduced_motion='reduce')
        p=c.new_page()
        p.goto(URL)
        p.wait_for_selector('#wind:enabled')
        p.evaluate('document.fonts.ready')
        count+=scan(p,'Manifest '+str(size))
        p.click('#wind')
        p.wait_for_selector('#sorting:visible')
        count+=scan(p,'Recovered part')
        p.click('#enlarge')
        count+=scan(p,'Enlarged image')
        c.close()
    return count


if __name__=='__main__':
    with sync_playwright() as automation:
        browser=chrome(automation)
        issues=cockpit(browser)
        if '--play' not in sys.argv:
            issues+=manifest(browser)
        browser.close()
        assert issues==0,issues
