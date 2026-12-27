"""Start fresh and play through the optional speed governor and story replay."""
from time import monotonic

from browser import campaign, chrome, sync_playwright


def drive_cast(c,attempt):
    # Create a runway by flying toward the left boundary. The governor
    # is ahead of the launch berth. Charge, then make a thrusting pass.
    c.down('a')
    c.wait(2700)
    c.down('Space')
    c.wait(1500)
    c.up('a')
    c.down('d')
    start=monotonic()
    released=False
    while monotonic()-start<3.6:
        h=c.hud()
        if h['screen']!='flight' or h['held']!='yes':break
        if h['boost']=='yes':
            c.up('Space')
            released=True
            break
        c.wait(30)
    c.up('Space')
    c.up('d')
    c.snap('governor-approach-'+str(attempt))
    c.wait(1200)
    print('Drive pass',attempt,'released on DRIVE',released,c.hud()['goal'],flush=True)
    return released


def fly(c,red):
    live=monotonic()
    held=route=thrown=passes=powered=0
    seen=paid=False
    while monotonic()-live<155:
        h=c.hud()
        assert not c.errors,c.errors
        now=monotonic()
        if h['screen']!='flight':
            c.up('Space')
            if h['screen']=='part':
                c.snap('governor-payout' if red else 'replay-core')
                if red:
                    assert 'doubled' in c.page.locator('.logline').inner_text().lower()
                    paid=True
                c.select('do-1')
            c.expect('dock')
            if red:
                # A drive cast can also happen on a recovery course or orbit.
                # The receipt requires a shattered governor even in that case.
                assert seen and paid
                print('Redline paid. Observed DRIVE releases',powered,'dedicated runs',passes,flush=True)
            return
        if red and not seen:
            assert 'redline' in c.page.locator('#taskName').inner_text().lower()
            c.wait(235)
            c.snap('governor-contract')
            seen=True
        if held and (h['hot']=='yes' or h['held']=='no' or now-held>2.7 or h['phase']=='2'):
            if h['boost']=='yes':
                powered+=1
                print('Releasing on DRIVE while following a plotted course',h['goal'],flush=True)
            c.up('Space')
            held=0
            thrown=now
        elif h['phase']=='2' and h['core']:
            c.key('f')
        elif not held and h['recovery'].lower() in ('core','gate','tow','pilot') and now-route>1.0:
            c.key('e')
            route=now
        elif red and not held and 'governor' in h['goal'].lower() and 'governor' in h['prompt'].lower():
            passes+=1
            powered+=drive_cast(c,passes)
        elif not held and h['phase']=='1' and now-thrown>.68:
            c.down('Space')
            held=now
        c.wait(65)
    c.snap('governor-timeout')
    raise AssertionError(c.hud())


def after(c):
    assert c.hud()['contract']=='1'
    c.select('yard')
    c.select('do-13')
    c.select('yard-1')
    for upgrade in ('do-22','do-20','do-21','do-23'):
        if c.button(upgrade).is_enabled():c.select(upgrade)
    c.key('Escape')
    c.select('do-7')
    c.expect('flight')
    assert c.hud()['contract']=='2'
    c.key('Escape')
    c.expect('pause')
    assert c.button('do-8').is_visible()
    c.select('resume')
    fly(c,True)
    c.select('log')
    c.select('log-2')
    c.snap('record-after-redline')
    c.select('log-1')
    c.select('say-break')
    c.page.wait_for_selector('#transmission:visible')
    assert 'Fenn' in c.page.locator('#voice').text_content()
    c.select('log-0')
    c.select('do-101')
    c.expect('flight')
    assert c.hud()['job']=='1' and c.hud()['contract']=='0'
    assert c.page.locator('#shipName').text_content()=='Daybreak'
    fly(c,False)
    c.select('log')
    c.select('do-5')
    c.expect('flight')
    assert c.hud()['contract']=='1'
    c.snap('return-to-contracts')
    print('Passed Redline payout, radio replay, story replay with Daybreak and return to contracts.',flush=True)


if __name__=='__main__':
    with sync_playwright() as p:
        b=chrome(p)
        try:
            campaign(b,after=after)
        finally:
            b.close()
