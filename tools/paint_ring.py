"""A broken orbital wharf. Draw an orthographic cutaway of each truss bay."""
from pathlib import Path
from math import pi, cos, sin
from random import Random
from PIL import Image, ImageDraw

R = Random(4417)
W, H, S = 2500, 1260, 2
image = Image.new('RGBA', (W*S,H*S))
d = ImageDraw.Draw(image)
step = 2*pi/116
copper = (235,122,55)
bone = (200,196,176)
iron = (85,99,107)
cold = (57,71,81)
ink = (14,19,27)


def color(base, strength):
    return tuple(min(255,int(x*strength + y)) for x,y in zip(base, (3,4,7)))


def vertex(theta, radius, height):
    return (int((W*.5+radius*cos(theta))*S),int((H*.5+radius*sin(theta)*.432-height*.902)*S))


def line(a,b,col,width=1):
    d.line([vertex(*a),vertex(*b)],col,width=max(1,int(width*S)))


def plate(a,b,r,t,z,h,base):
    # Lit upper face, a dark sheer side and a single warm edge catch.
    sun = max(0,.52-.54*cos(a)-.37*sin(a))
    side = .11+.34*max(0,-cos(a)-.27*sin(a))
    pts = [(a,r,z),(a,t,z),(b,t,z),(b,r,z)]
    rim = [(p,q,k+h) for p,q,k in pts]
    if sin(a) > 0: u,v = 1,2
    else: u,v = 3,0
    if cos(a) > 0: x,y = 2,3
    else: x,y = 0,1
    d.polygon([vertex(*arr[idx]) for arr,idx in [(pts,u),(pts,v),(rim,v),(rim,u)]],color(base,side))
    d.polygon([vertex(*arr[idx]) for arr,idx in [(pts,x),(pts,y),(rim,y),(rim,x)]],color(base,.18+.25*sun))
    d.polygon([vertex(*p) for p in rim],color(base,.16+.73*sun))
    line(rim[u],rim[v],color(base,.34+sun),.85)
    line(rim[0],rim[1],color(bone,.15+sun*.7),.64)


def bay(i):
    a, b = i*step,(i+1)*step
    damage = i in (7,12,29,47,49,53,70,74,91,92,105)
    missing = i in (8,9,10,11,48,50,51,52,71,72,73,93,94,95,96)
    if missing:
        if R.random() < .43:
            for _ in range(6):
                start = (a+step*R.random(),R.uniform(990,1065),R.uniform(-75,68))
                end = (start[0]+.002,start[1]+R.uniform(-10,10),start[2]+R.uniform(-6,8))
                line(start,end,color(iron,R.uniform(.3,.7)),R.uniform(1,3))
        return
    scale = 1 if not damage else .61
    for radius in (982, 1024, 1060):
        plate(a,b,radius-3,radius+3,-46,7,iron)
        plate(a,b,radius-3,radius+3,-3,7,iron)
        line((a,radius,-44),(b,radius,6),color(iron,.72),3.6)
        line((a,radius,6),(b,radius,-44),color(iron,.5),2.1)
        line((a,radius,-48),(a,radius,8),color(bone,.48),2.8)
    if i%3==0:
        plate(a,a+.008,962,1070,-53,9,iron)
        plate(a,a+.009,965,980,-56,60,cold)
        plate(a,a+.009,1066,1079,-56,60,iron)
    for k in range(28):
        angle = R.uniform(a,b)
        r=R.uniform(989,1048)
        z=R.uniform(-40,-4)
        if R.random() < .65*scale:
            plate(angle,angle+step*R.uniform(.07,.39),r,r+R.uniform(5,22),z,R.uniform(4,16),R.choice([iron,cold,ink,bone]))
    if i%7 in (0,1):
        plate(a,b,1019,1040,-39,35,copper if i%2 else bone)
        for k in range(5):
            line((a+.008*k,1036,-35),(a+.008*k,1036,-4),ink,1.2)
    if damage:
        for k in range(18):
            r=R.uniform(976,1060)
            start=(a+step*R.random(),r,0)
            end=(start[0]+R.uniform(-.04,.04),r+R.uniform(-45,45),R.uniform(-64,49))
            line(start,end,color(R.choice([bone,iron,copper]),.47),R.uniform(.6,3))
        return
    if i % 8 == 3:
        # Transverse cargo shade and radiator panels.
        for s in (1,-1):
            for k in range(2):
                shaft=1020 + s*(65+51*k)
                plate(a+.003,b-.008,shaft-23,shaft+23,-20,4,(46,66,78))
                for j in range(5):
                    line((a+.004,shaft-19+9*j,-16),(b-.009,shaft-19+9*j,-16),(73,88,90),.9)
            line((a+.018,1020,-20),(a+.018,1020+s*148,-20),iron,3)
    plate(a,b-.001,978,1065,0,5,cold)
    for k in range(3):
        left = 979 + k*29
        col=R.choice([bone,iron,iron,cold,cold])
        if (i+2)%11<=1 and k==1: col=copper
        plate(a+.0008,b-.001,left,left+27,5,5,col)
        for _ in range(R.randint(2,6)):
            t=R.uniform(.002,.036)
            side=R.uniform(0,17)
            plate(a+t,a+t+.009,left+side,left+side+8,10,2,R.choice([col,col,cold]))
        if k==2 and i%4==1:
            for j in range(3):
                line((a+.01*j+.003,1066,-4),(a+.01*j+.008,1066,-4),(233,156,88),1.7)
    if i%13 in (2,3,4):
        plate(a,b-.002,1004,1039,8,18,iron)
        plate(a+.005,b-.013,1010,1032,26,6,bone)
        if i%13==3:
            for j in range(4):
                start=(a+.009*j,1017+j*3,26)
                line(start,(*start[:2],R.uniform(51,95)),iron,1.6)


for i in sorted(range(116),key=lambda n:sin((n+.5)*step)):
    bay(i)
image.resize((W,H),Image.Resampling.LANCZOS).save(Path(__file__).resolve().parents[1]/'docs/assets/wharf.webp', quality=91, method=6)
