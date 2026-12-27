"""Check menu reachability independent of a particular pointer or gamepad.

The directions in Pilot.navigate are shared by arrow keys and the D-pad.
Probe each visible control's four neighbors and walk the graph from the
initial focus. The separate voyage tests use actual input events.
"""
from browser import Cockpit, chrome, sync_playwright

DIRECTIONS = """() => {
    const items=[...document.querySelectorAll('#screens button:not(:disabled),#screens input,#screens a[href]')]
        .filter(el=>el.getClientRects().length)
    const focus=()=>items.indexOf(document.activeElement)
    const controls=items.map(el=>el.dataset.act||el.dataset.range||el.getAttribute('href'))
    const root=focus()
    const edges=items.map(el=>['Up','Down','Left','Right'].map(dir=>{
        el.focus()
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'Arrow'+dir,cancelable:true}))
        return focus()
    }))
    return {root,controls,edges}
}"""


def directions(c,where):
    c.wait(240)
    data=c.page.evaluate(DIRECTIONS)
    root=data['root']
    assert root>=0,(where,data)
    reachable={root}
    queue=[root]
    while queue:
        for neighbor in data['edges'][queue.pop()]:
            if neighbor not in reachable and neighbor>=0:
                queue.append(neighbor)
                reachable.add(neighbor)
    actions=data['controls']
    # Both the close icon and the footer's Back button can go back.
    missing=set(actions)-{actions[i] for i in reachable}
    assert not missing,(where,missing,data)


def tour(browser,size):
    c=Cockpit(browser,size)
    directions(c,'title')
    for menu in ['settings','guide']:
        c.press(menu)
        directions(c,menu)
        c.press('back')
    c.press('start')
    c.wait(350)
    c.press('pause')
    directions(c,'pause')
    c.press('restart')
    c.press('do-9')
    for _ in range(7):
        if c.hud()['phase']=='2':break
        c.down('Space')
        c.wait(200)
        c.page.wait_for_function("""() => {
            const h=document.getElementById('hud').dataset
            return h.hot==='yes' || h.held==='no'
        }""",timeout=5500)
        c.up('Space')
        c.wait(800)
        c.key('e')
    for _ in range(12):
        if c.hud()['core']:break
        c.key('e')
        c.wait(350)
    c.key('f')
    c.expect('part')
    directions(c,'core')
    c.press('do-2')
    directions(c,'dock')
    for area in ['yard','log']:
        c.press(area)
        for i in range(3):
            c.press(area+'-'+str(i))
            directions(c,area+str(i))
        c.press('back')
    c.close()
    print('Passed 12 menus at',size,flush=True)


if __name__=='__main__':
    with sync_playwright() as p:
        browser=chrome(p)
        try:
            for size in [(1280,720),(390,844),(844,390),(320,568)]:
                tour(browser,size)
        finally:
            browser.close()
