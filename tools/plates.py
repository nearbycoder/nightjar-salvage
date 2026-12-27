"""Render isolated cuts of the same sprites used by the flight renderer."""
import base64
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tests'))
from browser import URL, chrome, sync_playwright

RENDER = """async () => {
  const {paintShips,stamp,surface}=await import('./paint.js')
  paintShips()
  const canvas=surface(232)
  const c=canvas.getContext('2d')
  stamp(c,'boat5',116,116,0,4)
  return canvas.toDataURL('image/png').split(',')[1]
}"""

if __name__=='__main__':
    with sync_playwright() as d:
        b=chrome(d)
        p=b.new_page()
        p.goto(URL+'play/',wait_until='networkidle')
        img=base64.b64decode(p.evaluate(RENDER))
        (ROOT/'.private').mkdir(exist_ok=True)
        (ROOT/'.private'/'lifeboat.png').write_bytes(img)
        b.close()
