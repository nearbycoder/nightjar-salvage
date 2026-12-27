"""Playwright acceptance tests. Use normal inputs and observe the shipped HUD.

Run this against tools/serve.py, never a special test build. No writes to
local storage, access to the simulation, game clock changes or level jumps.
"""
import argparse
import os
from pathlib import Path
import time

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / '.private' / 'checks'
URL = os.environ.get('NIGHTJAR_URL', 'http://127.0.0.1:48173/nightjar-salvage/')
HUD = """() => {
    const h = document.querySelector('#hud')
    return {
        ...h.dataset,
        screen: document.body.dataset.screen,
        goal: document.querySelector('#task').innerText,
        recovery: document.querySelector('#recover:not([hidden])')?.innerText || '',
        core: document.querySelector('#core').textContent,
        focus: document.activeElement.dataset.act,
        prompt: document.querySelector('#helpLine').textContent,
        caption: document.querySelector('#words').textContent
    }
}"""


def chrome(driver):
    return driver.chromium.launch(
        executable_path=os.environ.get('NIGHTJAR_CHROME') or None,
        headless=True, args=['--disable-gpu', '--disable-background-timer-throttling']
    )


class Cockpit:
    def __init__(self, browser, size=(1280, 720), touch=False, scripts=(), scale=1, **options):
        self.context = browser.new_context(
            viewport=dict(zip(('width', 'height'), size)), has_touch=touch,
            is_mobile=touch, device_scale_factor=scale, **options
        )
        for script in scripts:
            self.context.add_init_script(script=script)
        self.page = p = self.context.new_page()
        self.errors = []
        self.resources = set()
        self.touch = touch
        p.on('pageerror', lambda error: self.errors.append(str(error)))
        p.on('response', self.response)
        p.set_default_timeout(7000)
        self.wait = p.wait_for_timeout
        self.key = p.keyboard.press
        self.down = p.keyboard.down
        self.up = p.keyboard.up
        p.goto(URL + 'play/', wait_until='domcontentloaded')
        self.ready()

    def response(self, res):
        self.resources.add(res.url.split('/')[-1])
        if res.status >= 400:
            self.errors.append(f'{res.status} {res.url}')

    def ready(self):
        self.button('start').wait_for()
        self.page.evaluate('document.fonts.ready')
        self.wait(110)
        assert not self.errors, self.errors

    def snap(self, name):
        ART.mkdir(parents=True, exist_ok=True)
        self.page.screenshot(path=str(ART / (name + '.png')))

    def button(self, action):
        return self.page.locator('[data-act="' + action + '"]:visible').first

    def press(self, action):
        el = self.button(action)
        if self.touch:
            el.tap()
        else:
            el.click()

    def select(self, action):
        # Tab traversal is also useful when a focusable element is off screen.
        self.button(action).wait_for()
        for _ in range(42):
            if self.page.evaluate('document.activeElement.dataset.act') == action:
                self.key('Enter')
                return
            self.key('Tab')
        raise AssertionError('Unreachable keyboard action ' + action)

    def hud(self):
        return self.page.evaluate(HUD)

    def expect(self, screen):
        self.page.wait_for_function('s => document.body.dataset.screen === s', arg=screen)

    def close(self):
        self.context.close()
        assert not self.errors, self.errors


def campaign(browser,after=None):
    paced = os.environ.get('NIGHTJAR_PACED') == '1'
    c = Cockpit(browser)
    # Leave time to read both choices and each mission on a paced run.
    think = 5600 if paced else 320
    reload_mark = 6.5 if paced else 2.3
    assert 'LAUNCH TUG' in c.button('start').inner_text().upper()
    start = time.monotonic()
    c.key('Enter')
    c.expect('flight')
    goal, seen, spoken, parts = '', set(), set(), set()
    pressed, last_route, last_throw = 0, 0, 0
    lost = 0
    saved = False
    snaps = set()
    current_job = ''
    finished = False
    # This pilot reads the HUD. It releases on a green cast and uses Recover
    # to approach marked pickups, ferries and the next convoy gate.
    while time.monotonic() - start < 1200:
        h = c.hud()
        assert not c.errors, c.errors
        now = time.monotonic()
        screen = h['screen']
        job, contract = int(h['job']), int(h['contract'])
        if (job, contract) != current_job:
            current_job = (job, contract)
            on_job = now
            print(f'{now-start:6.1f}s  job {job:02}  contract {contract}', flush=True)
            if not contract:
                seen.add(job)
        if h['caption']:
            spoken.add(h['caption'])
        if screen != 'flight':
            c.up('Space')
            pressed = 0
            if screen != 'ending':
                c.wait(think)
            if screen == 'part':
                if not contract:
                    parts.add(job)
                if job in (1, 7, 12) or contract:
                    c.snap(f'choice-{job:02}-{contract}')
                if job in (1, 2, 3, 5, 7, 10, 11, 14):
                    c.key('ArrowRight')
                    assert c.hud()['focus'] == 'do-2'
                c.key('Enter')
            elif screen == 'dock':
                if job in (1, 2, 4, 5, 8, 11, 14) or contract:
                    c.snap(f'berth-{job:02}-{contract}')
                if contract == 1:
                    assert finished
                    print('First endless contract complete', flush=True)
                    break
                if job == 1:
                    c.select('yard')
                    c.expect('yard')
                    c.select('do-32')
                    assert 'cancel' in c.button('do-32').inner_text().lower()
                    c.wait(300)
                    c.snap('queue')
                    c.key('Escape')
                if job in (4, 6):
                    c.select('yard')
                    if job == 4 and c.button('do-12').is_visible():
                        c.select('do-12')
                    c.select('yard-1')
                    if c.button('do-20').is_enabled():
                        c.select('do-20')
                    if c.button('do-21').is_enabled():
                        c.select('do-21')
                    c.wait(290)
                    c.snap(f'engineering-{job}')
                    c.select('yard-2')
                    c.wait(280)
                    c.snap(f'caravan-{job}')
                    c.key('Escape')
                if job == 9:
                    c.select('log')
                    c.select('log-1')
                    c.wait(260)
                    c.snap('radio-log')
                    c.key('Escape')
                c.select('do-3')
            elif screen == 'lost':
                lost += 1
                c.snap(f'lost-{job}-{lost}')
                assert lost <= 6, h
                c.key('Enter')
            elif screen == 'ending':
                assert seen == set(range(1,16)), seen
                elapsed = time.monotonic() - start
                c.wait(320)
                c.snap('all-clear')
                print('All clear at', round(elapsed,1), 'seconds', c.page.locator('.epilogue .stats').inner_text().splitlines(),
                      'modules', len(parts), 'losses', lost, flush=True)
                c.wait(14400)
                finished = True
                c.snap('all-clear-after-radio')
                for width, height in [(390,844), (844,390), (1024,768), (1440,900), (1280,720)]:
                    c.page.set_viewport_size({'width':width,'height':height})
                    c.wait(280)
                    c.snap(f'arrival-{width}x{height}')
                c.select('do-5')
            else:
                raise AssertionError(h)
            c.wait(95)
            continue
        if job == 5 and not saved and now - on_job > reload_mark:
            c.key('Escape')
            c.expect('pause')
            c.up('Space')
            pressed = 0
            c.page.reload(wait_until='domcontentloaded')
            c.ready()
            assert 'CONTINUE SHIFT' in c.button('start').inner_text().upper()
            c.key('Enter')
            c.expect('flight')
            assert c.hud()['job'] == '5'
            saved = True
            print('Resumed job 5 after reload', flush=True)
            continue
        if now - on_job > 125:
            c.snap('stuck')
            raise AssertionError(h)
        if h['goal'] != goal:
            goal = h['goal']
            if job == 15 and not contract:
                for word in ['DISABLE', 'LINK', 'TOW', 'BRIDGE', 'SENDING']:
                    if word in goal.upper() and word not in snaps:
                        c.snap('final-' + word)
                        snaps.add(word)
        if h['phase'] == '2':
            if pressed:
                c.up('Space')
                pressed = 0
            if h['core'] or job == 15 and not contract:
                if paced:
                    c.wait(1300)
                c.key('f')
            elif now - last_route > .62:
                c.key('e')
                last_route = now
        else:
            if h['recovery'] and now - last_route > (1.3 if paced else .7):
                if h['recovery'].lower() != 'alloy' or 'salvage' in goal.lower():
                    c.key('e')
                    last_route = now
            if pressed and (h['hot'] == 'yes' or now - pressed > 2.65 or h['held'] == 'no' and now - pressed > .22):
                c.up('Space')
                pressed = 0
                last_throw = now
            elif not pressed and now - last_throw > (.96 if paced else .57) and now - on_job > (.85 if paced else 0) and not (job == 15 and not contract and 'disable' not in goal.lower()):
                c.down('Space')
                pressed = now
            if now - on_job > 1 and job not in snaps:
                c.snap(f'job-{job:02}')
                snaps.add(job)
            if job not in (1, 2) and h['hot'] == 'yes' and ('hot',job) not in snaps:
                c.snap(f'hot-{job:02}')
                snaps.add(('hot',job))
        c.wait(154 if paced else 61)
    else:
        raise AssertionError('Campaign timed out')
    print('Campaign + one contract', round(time.monotonic() - start, 1), 'seconds.',
          len(spoken), 'distinct calls observed.', flush=True)
    assert finished and saved
    assert {'game.wasm', 'score.mp3', 'kit.mp3', 'radio.mp3', 'wake.mp3', 'harbor.mp3'} <= c.resources
    if after:after(c)
    c.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('suite', choices=['campaign'])
    suite = parser.parse_args().suite
    with sync_playwright() as runtime:
        browser = chrome(runtime)
        try:
            globals()[suite](browser)
        finally:
            browser.close()
