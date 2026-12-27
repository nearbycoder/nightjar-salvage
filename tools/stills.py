"""Select full, uncropped screenshots from the gameplay capture."""
from pathlib import Path
from PIL import Image

BASE = Path(__file__).resolve().parents[1]
OUT = BASE / 'docs' / 'media'
RUSHES = BASE / '.private' / 'rushes-hd'
STILLS = {
    'slip-dock': (2, 44),
    'black-current': (7, 49),
    'salt-garden': (9, 36),
    'caravan': (14, 67),
    'watchkeeper': (15, 70),
}

if __name__ == '__main__':
    for name, (job, frame) in STILLS.items():
        img = Image.open(RUSHES / f'job-{job:02}' / f'{frame:05}.jpg')
        assert img.size == (1920, 1080)
        img = img.resize((1600, 900), Image.Resampling.LANCZOS)
        img.save(OUT / f'{name}.webp', quality=91, method=6)
