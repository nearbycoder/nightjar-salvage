"""Offline painted backdrops for Nightjar. Python 3.12, NumPy, SciPy, Pillow.
The game composites these light, cloud and silhouette layers independently.
"""
from pathlib import Path
import math
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import map_coordinates, gaussian_filter

OUT = Path(__file__).resolve().parents[1] / 'docs' / 'assets'
OUT.mkdir(exist_ok=True)
rng = np.random.default_rng(231177)
lattice = rng.standard_normal((1024, 1024), dtype=np.float32)


def noise(u, v, seed=0):
    return map_coordinates(lattice, [v + np.float32(seed * 8.23), u + np.float32(seed * 29.1)],
                           order=1, mode='wrap', prefilter=False)


def cloud(u, v, levels=5, rough=.5):
    result = np.zeros_like(u)
    gain = 1.
    for i in range(levels):
        result += gain * noise(u, v, 53+i)
        u, v = 1.63*u + 1.2*v, -1.2*u + 1.63*v
        gain *= rough
    return result


def colorize(t, palette):
    stops, colors = zip(*palette)
    return np.dstack([np.interp(t, stops, channel) for channel in zip(*colors)]).astype('f')


def rgb(s):
    return np.array(s, dtype=np.float32)


def save(name, img, q=90):
    if not isinstance(img, Image.Image):
        img = Image.fromarray(np.clip(img, 0, 255).astype('uint8'))
    img.save(OUT / (name+'.webp'), quality=q, method=6)
    print(name, img.size, flush=True)


def globe():
    size = 2176
    r = size * .451
    axis = (np.arange(size, dtype='f') - size/2) / r
    rows = []
    storms = [(-.30,.125,.39,.118,6.2),(.81,.123,.15,.068,-3.7),(-1.12,-.44,.26,.08,5.2),
              (.2,-.55,.43,.12,-4.4),(.7,.61,.27,.09,-5.0),(-.46,-.11,.145,.045,4.6),
              (-.77,.46,.2,.084,4.0),(-.76,.23,.12,.056,-5.1),(.34,.31,.11,.04,3.2),
              (-.30,.31,.085,.034,4.3),(-.10,.72,.25,.10,3.9),(-.65,-.72,.17,.064,-3.5)]
    for row in range(0, size, 128):
        x, y = np.meshgrid(axis, axis[row:row+128])
        rho = np.sqrt(x*x + y*y)
        z = np.sqrt(np.clip(1-rho*rho,0,1))
        u = np.arctan2(x, np.maximum(.0001,z))
        v = np.arcsin(np.clip(y,-1,1))
        # Longitude-dependent shear and cyclones deform a set of narrow
        # atmospheric bands before a second layer of turbulent cloud wisps.
        a, b = u.copy(), v.copy()
        for cx,cy,w,h,spin in storms:
            sx, sy = (a-cx)/w, (b-cy)/h
            square = sx*sx + sy*sy
            angle = spin*np.exp(-1.75 * square)
            sn, cs = np.sin(angle), np.cos(angle)
            a = cx + (cs*sx - sn*sy)*w
            b = cy + (sn*sx + cs*sy)*h
        g = cloud(a*8+3, b*28, 6)
        h = cloud(a*11 + .54*g, b*19 - .43*g+45, 6, .56)
        a += .025*g + .018*h
        b += .008*g + .012*h
        whorl = cloud(a*36 - h, b*72 + 2*g, 5, .58)
        b += .0049*whorl
        stripe = .19*np.sin(b*34+1.4) + .16*np.cos(b*18-1.75) + .11*np.cos(b*68+3)
        stripe += .05*np.sin(164*b + 1.3) + .08*np.cos(97*b + .8) + .032*np.cos(292*b+1.4)
        stripe += .16*cloud(a*2.3 + 6, b*14, 6) + .055*whorl + .069*h
        stripe += .026*cloud(a*96, b*410, 5)
        storm = np.sqrt(((u+.30)/.39)**2 + ((v-.125)/.118)**2)
        stripe += .24*np.exp(-((storm-.68)/.13)**2) - .56*np.exp(-(storm/.34)**2)
        paint = colorize(stripe, [(-1,(61,22,22)),(-.53,(107,45,31)),(-.19,(185,78,40)),
                                  (.04,(227,139,73)),(.28,(247,177,104)),(.58,(254,219,176)),(1,(247,237,221))])
        sun = -.62*x - .73*y + .06*z
        lit = np.clip(sun+.06,0,1)**.62
        shade = (.09 + .95*lit)[...,None]
        shade = shade*rgb([1.05,.96,.91]) + (1-lit[...,None])*rgb([.0,.023,.066])
        paint *= shade
        # Copper dust and cool reflected light on the night side.
        rim = np.maximum(0,1-z)
        paint += rim[...,None]**2.1 * (rgb([11,23,34]) + lit[...,None]*rgb([50,32,18]))
        paint += (rim**8 * lit)[...,None]*rgb([95,81,50])
        paint += cloud(82*u, 163*v, 3)[...,None]*1.7*lit[...,None]
        light = np.clip(sun*1.1+.15,0,1)
        air = rgb([32,64,94])+light[...,None]*rgb([223,104,6])
        paint = np.where((rho>1)[...,None],air,paint)
        edge = np.maximum(rho-1,0)
        alpha = np.where(rho<=1,1,.72*np.exp(-edge*260)+.26*np.exp(-edge*43))
        alpha *= np.where(rho<=1,1,.27+.73*light)
        rows.append(np.dstack([paint, alpha*255]))
    save('ember', np.vstack(rows), 92)


def sky():
    w,h = 2048,1280
    x,y = np.meshgrid(np.linspace(-1,1,w,dtype='f'), np.linspace(-1,1,h,dtype='f'))
    g = cloud(x*3, y*4, 6, .52)
    mist = cloud(x*5+.38*g+43, y*9+.41*g, 6, .6)
    dust = cloud(x*12+.5*mist, y*24+.7*mist, 5, .59)
    diagonal = x*.35 + y + .17*np.sin(2.4*x-.5)
    density = np.exp(-np.abs(diagonal+.10*mist-.05*g)*2.5)*np.clip(.89+.30*g+.24*mist+.12*dust,0,2)
    warmth = np.clip(-.64*x+.23*y+.22+.2*mist,0,1)
    space = rgb([4,8,14]) + density[...,None]*(rgb([8,19,24]) + warmth[...,None]*rgb([23,-4,-10]))
    space += 1.15*rng.standard_normal((h,w,1),dtype='f')
    stars = Image.new('RGB',(w,h))
    d=ImageDraw.Draw(stars)
    for i in range(18000):
        col = rng.choice([(205,234,255),(240,226,215),(153,212,238),(255,201,146)])
        value = (.12 + .84*rng.random()**5)
        sx,sy = rng.integers(w),rng.integers(h)
        if i>7000 and density[sy,sx] < rng.random(): continue
        val=tuple((col*value).astype(int))
        d.point((sx,sy),fill=val)
        if value>.82 and i%6==0:
            d.ellipse((sx-1,sy-1,sx+1,sy+1),val)
    stars = np.asarray(stars,dtype='f')
    space += stars + gaussian_filter(stars,(1.3,1.3,0))*.7 + gaussian_filter(stars,(4,4,0))*.86
    save('darkwater',space,93)


def moon():
    size = 1024
    axis = np.linspace(-1.08,1.08,size,dtype='f')
    x,y = np.meshgrid(axis,axis)
    r2 = x*x+y*y
    z = np.sqrt(np.clip(1-r2,0,1))
    ground = cloud(x*5+41, y*6 + 4, 8,.61)
    ridges = np.abs(cloud(17*x+ground*.64,17*y,7,.54))
    height = ground*1.7 + ridges*2.1
    craters = np.zeros_like(x)
    for _ in range(2700):
        rad = int(2+98*rng.random()**14)
        cx,cy = rng.integers(0,size,2)
        box = np.s_[max(cy-rad*2,0):cy+rad*2,max(cx-rad*2,0):cx+rad*2]
        ox,oy=x[box]-x[cy,cx],y[box]-y[cy,cx]
        dz = z[box]-z[cy,cx]
        radpx = np.sqrt(ox*ox+oy*oy+dz*dz)*size/(2.16*rad)
        mask = np.exp(-((radpx-1)/.13)**2)*.41 - np.clip((1-radpx)*3,0,1)*.48
        craters[box] += mask * rad**.6
    height += craters
    gy,gx = np.gradient(height)
    sun = np.clip(-x*.83-y*.52-z*.2,0,1)
    relief = np.clip((gx*.6+gy*.7)*.7+1,.22,2.6)
    rock = np.clip(1+.16*ground-.11*ridges+.03*craters,.14,1.76)
    color = (rock*(.08+.85*sun*relief))[...,None]*rgb([176,195,206])
    color += ((1-z)**2)[...,None] * rgb([6,17,29])
    save('gannet',np.dstack([color,np.clip((1-r2)*450,0,1)*255]),90)


if __name__ == '__main__':
    for name in sys.argv[1:] or ['globe','sky','moon']:
        {'globe':globe,'sky':sky,'moon':moon}[name]()
