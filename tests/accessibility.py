"""Automated axe checks complement the launch and control tests.

Supply a local axe-core/axe.min.js in NIGHTJAR_AXE or install in the
ignored .private/tools directory. Axe runs in the test context only.
"""
from pathlib import Path
import os
import sys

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
    assert p.get_by_role('group',name='Thrust joystick').is_visible()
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
