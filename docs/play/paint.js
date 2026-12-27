// The shipyard. Small layered paintings are cached at high resolution. The
// renderer articulates the winch, claws, thrusters and lights independently.
export const PI = Math.PI, TAU = Math.PI * 2
export const steel = ['#d0e0e3', '#75808b', '#404750', '#1c242a']
const black = '#080e14', iron = '#56606a', sky = '#65f4ff', lime = '#c4ff44'
const ivory = ['#fffce6','#f8e5bd','#b5ac95','#807266']
const orange = ['#ffdf89','#ff8a28','#e94b0b','#7e3119']
const charcoal = ['#91a2b0','#414c5a','#27303a','#151a22']
const ochre = ['#ffd595','#bf8a4f','#835438','#42281c']
const red = ['#ffa687','#ff4b38','#bb202e','#5a1524']
const blue = ['#efffff','#7dd7e6','#376a8e','#123655']

export function surface(w, h = w) {
  const cv = document.createElement('canvas')
  cv.width = Math.round(w)
  cv.height = Math.round(h)
  return cv
}

export function gradient(c, x, y, xx, yy, colors) {
  const g = c.createLinearGradient(x, y, xx, yy)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}
export function line(c, x, y, u, v, color, width = 1) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.stroke()
}
export function circle(c, x, y, r, fill, edge = '', width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  if (fill) { c.fillStyle = fill; c.fill() }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke() }
}
function panel(c, x, y, w, h, color, edge = '', width = .6) {
  c.fillStyle = Array.isArray(color) ? gradient(c, x, y, x + w * .21, y + h, color) : color
  c.fillRect(x, y, w, h)
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.strokeRect(x, y, w, h) }
}
function path(c, points) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i=2; i<points.length; i+=2) c.lineTo(points[i],points[i+1])
  c.closePath()
}
export function shape(c, points, fill, edge = black, width = .86) {
  path(c, points)
  if (Array.isArray(fill)) {
    const ys = points.filter((_,i) => i%2)
    const xs = points.filter((_,i) => !(i%2))
    c.fillStyle = gradient(c, Math.min(...xs), Math.min(...ys), Math.max(...xs)*.35, Math.max(...ys), fill)
  } else c.fillStyle = fill
  c.fill()
  if (edge) { c.lineWidth = width; c.strokeStyle = edge; c.stroke() }
}
export function arc(c, x, y, r, a, b, col, width = 1) {
  c.beginPath()
  c.arc(x,y,r,a,b)
  c.lineWidth = width
  c.strokeStyle = col
  c.stroke()
}
export function light(c, x, y, r, col, opacity = 1) {
  const g = c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col)
  g.addColorStop(.32,col + '7a')
  g.addColorStop(1,col + '00')
  const old = c.globalAlpha
  c.globalAlpha *= opacity
  c.fillStyle = g
  c.fillRect(x-r,y-r,2*r,2*r)
  c.globalAlpha = old
}
function mirrored(c, paint) {
  for (const side of [-1,1]) {
    c.save()
    c.scale(1,side)
    paint(side)
    c.restore()
  }
}
function radial(c, n, paint, offset = 0) {
  for (let i=0; i<n; i++) {
    c.save()
    c.rotate(i * TAU / n + offset)
    paint(i)
    c.restore()
  }
}
function rotor(c, x, y, r, col = iron, count = 8) {
  c.save()
  c.translate(x,y)
  circle(c,0,0,r,gradient(c,-r,-r,r,r,steel),black,r*.12)
  circle(c,0,0,r*.78,'#161b22',black,.45)
  radial(c,count,() => line(c,r*.31,0,r*.67,r*.26,'#87939a',r*.09))
  circle(c,0,0,r*.42,col,black,.6)
  arc(c,0,0,r*.88,3.6,5.28,'#ffe5bc',r*.08)
  c.restore()
}
function striped(c, x, y, w, h, col = '#25201e') {
  c.save()
  c.beginPath()
  c.rect(x,y,w,h)
  c.clip()
  for (let i = -h; i<w; i+=3.3) line(c,x+i,y+h,x+i+h*.6,y,col,1.54)
  c.restore()
}
function grille(c, x, y, w, n, gap = 1.6) {
  for(let i=0;i<n;i++) panel(c,x,y+gap*i,w,.73,black)
}
function arm(c, hull) {
  const paint = hull===3 ? blue : orange
  shape(c,[-4,0,-1,-4,8,-3,15,6,27,7,29,12,10,15,1,7],charcoal,black,1.3)
  line(c,4,1,15,10,'#f3d6ad',1.7)
  line(c,11,7,25,7,iron,2)
  shape(c,[1,-3,8,-2,16,6,12,12,8,12,1,6],paint)
  line(c,2,-2,8,-1,'#fff6da',.9)
  striped(c,6,2,6,4)
  rotor(c,0,0,5.4,'#373c44')
  rotor(c,14,9,4.1,'#df6829')
  shape(c,[17,5,28,4,33,6.5,32,11,18,13,15,11],paint)
  line(c,18,6,28,5,'#ffe4a3',.94)
  panel(c,19,9,7,1.2,'#9e4224')
  rotor(c,30,7.5,3.45,iron)
  shape(c,[31,5,39,1,44,1,43,4,36,9,32,10],paint)
  shape(c,[29,5,30,-.2,34,-2,39,-3,37,0,34,1,33,6],steel)
  line(c,39,2,43,1.6,'#fffad7',.85)
  if(hull===2) {
    shape(c,[4,8,10,13,28,13,27,16,11,18,5,15],ivory)
    panel(c,13,13.8,10,1.2,black)
  }
}
function pod(c, x, y, trim = sky) {
  panel(c,x-5,y-4.7,15,9.4,charcoal,black,1)
  panel(c,x-7,y-3.9,5,7.8,steel,black)
  for(let i=0;i<4;i++) line(c,x-4+i*2,y-4,x-4+i*2,y+4,black,.96)
  line(c,x-7,y-2.9,x-7,y+2.9,trim,1.9)
  line(c,x-7.4,y-1.8,x-7.4,y+1.8,'#ecffff',.74)
}
function tug(c,hull) {
  const trim = hull===1 ? orange : hull===2 ? steel : hull===3 ? blue : ivory
  const livery = hull===3 ? blue : orange
  shape(c,[-21,-16,-6,-21,15,-15,24,-8,24,8,15,15,-6,21,-21,16,-25,6,-25,-6],charcoal,black,2)
  mirrored(c,() => {
    if(hull===1) {
      shape(c,[-12,9,-34,19,-40,31,-21,28,9,11],orange,black,1.24)
      line(c,-33,20,-23,17,'#ffe099',1)
      line(c,-36,27,-29,24,ivory[0],1.35)
      panel(c,-31,21,6,4,iron,black)
      striped(c,-31,21,6,4,black)
      line(c,-39,31,-34,21,sky,1.3)
    }
    if(hull===2) {
      shape(c,[-32,9,-32,23,-25,29,-11,31,-5,26,2,18,6,9],ivory,black,1.4)
      pod(c,-23,22,'#ffbb73')
      panel(c,-23,18,12,10,steel,black)
      grille(c,-21,20,8,4)
      line(c,-25,28,-9,29,'#ef8c46',2)
      panel(c,-21,16,9,5,orange,black)
      striped(c,-21,16,9,5)
    }
    if(hull===3) {
      shape(c,[-25,4,-34,14,-26,32,-16,34,9,10],blue,black,1.2)
      shape(c,[-27,16,-26,21,-22,30,-18,30,-9,18],charcoal)
      line(c,-23,20,-20,29,lime,1.6)
      line(c,-27,31,-17,34,'#98ffff',1.35)
      rotor(c,-16,22,5.1,sky)
    }
    pod(c,-21,9)
    shape(c,[-23,4,-19,3,0,3,13,7,19,11,15,14,-5,18,-17,16,-24,11],trim)
    shape(c,[-24,10,-15,13,2,13,13,10,15,14,-4,18,-17,16],hull===1 ? '#b04c21' : '#9b9486')
    line(c,-21,6,-18,13,'#554b44',.7)
    line(c,-6,5,-3,16,'#51493c',.6)
    line(c,6,9,8,15,'#51493c',.6)
    grille(c,-16,6,6,4,1.63)
    line(c,-20,4,-6,4,'#fff6d4',1.05)
    panel(c,-1,11.6,6,2.5,livery,black,.32)
    circle(c,-3,12,1.1,black,'#efe5bd',.44)
    shape(c,[5,8,15,6,22,9,24,13,15,15,8,14],ivory)
    line(c,15,7,20,10,'#fff9e6',1.12)
    line(c,16,14,22,13,black,1.55)
    line(c,21,10,24,10,sky,1.05)
  })
  panel(c,-22,-4,11,8,steel,black)
  grille(c,-20,-2,6,4)
  shape(c,[-15,-5,-10,-10,6,-10,18,-4,18,4,6,10,-10,10,-15,5],ivory)
  shape(c,[-9,-6,-3,-9,7,-8,15,-3,15,3,7,8,-3,9,-9,6],['#526873','#202932','#10151a','#070d15'],'#342d29',1.35)
  shape(c,[-6,-5,4,-7,11,-3,-1,-2],'#4b606d','',0)
  shape(c,[0,-2,11,-3,11,2,1,5,-5,4],'#121c29','',0)
  line(c,5,-7,5,7,'#897c68',.65)
  line(c,-8,-5,-1,-8,'#f9dfae',.78)
  line(c,7,-6,12,-3,'#97eeff',.96)
  // Hollow nose, rolling green cable spool and two ceramic cheeks.
  panel(c,16,-6,9,12,black,'#978879',.85)
  panel(c,18,-5,5.5,10,['#efffa6','#b5eb23','#598c12','#264904'])
  for(let i=0; i<7; i++) line(c,18,-4.9+1.5*i,23,-4.6+1.5*i,'#263706',.6)
  line(c,20,-3.8,20,4,'#eaff72',1.1)
  panel(c,24,-5.6,2,11.2,steel,black)
  circle(c,25,0,2.2,lime,black,.85)
  line(c,-12,-13,-22,-24,iron,.7)
  circle(c,-22,-24,1,'#ff6b19')
}
function cutter(c,kind) {
  const plate = kind===6 ? steel : charcoal
  if (kind===5) {
    radial(c,3,() => {
      shape(c,[5,-7,24,-8,30,-4,30,4,24,8,5,7],ivory)
      panel(c,20,-6,4,12,red,black)
      panel(c,26,-3,5,6,steel,black)
      line(c,29,-2,29,2,'#ff324d',2)
    })
    rotor(c,0,0,17,'#ed3d30',12)
    circle(c,0,0,10,black,'#ff6655',1.5)
    radial(c,3,()=>shape(c,[2,0,7,-3,7,3],'#ff3939',''))
    circle(c,0,0,2.8,'#fff4d3')
    return
  }
  if(kind===4) {
    radial(c,4,()=>{
      shape(c,[7,-6,23,-9,29,-5,29,5,23,9,7,6],steel)
      panel(c,18,-5,11,10,charcoal,black)
      panel(c,25,-4,4,8,red)
      grille(c,19,-4,4,5,1.7)
      line(c,29,-3,29,3,'#ffaa67',1.35)
    },PI/4)
    rotor(c,0,0,18,'#ec3e52')
    circle(c,0,0,13,black,'#fff2df',.8)
    panel(c,3,-6,24,12,charcoal,black,1.6)
    panel(c,22,-4,10,8,steel,black)
    line(c,3,0,32,0,'#ff3255',3)
    circle(c,0,0,7,red[2],black)
    circle(c,1,-1,4,'#ffece9')
    return
  }
  if(kind===2) {
    shape(c,[-14,0,-21,-14,-6,-17,26,0,-6,17,-21,14],charcoal,black,1.6)
    mirrored(c,() => {
      shape(c,[-21,17,-13,6,3,3,23,1,1,14,-11,20],red)
      shape(c,[-14,15,-10,10,4,7,-3,13],steel)
      line(c,-9,6,19,1,'#ffd5ad',1)
      line(c,-16,10,-21,15,'#ff6540',2)
    })
    shape(c,[-12,-3,6,-4,29,0,6,4,-12,3],steel)
    line(c,-8,0,22,0,'#ff3f22',2.2)
    rotor(c,-6,0,5,'#ffb35c')
    return
  }
  mirrored(c,() => {
    pod(c,-13,8,'#fd4949')
    shape(c,[-22,6,-12,20,1,23,19,18,26,10,22,7,9,12,-2,6],plate,black,1.7)
    shape(c,[-20,8,-12,19,-2,19,2,12,-9,9],steel)
    shape(c,[1,14,14,11,24,8,20,15,8,19,0,19],red)
    line(c,6,18,18,14,'#ff9980',1.1)
    rotor(c,-6,14,5.2,'#452d30')
    if (kind===3 || kind===6) {
      shape(c,[-19,9,-21,21,-11,28,6,32,17,26,18,19,2,13],plate,black,1.6)
      panel(c,-16,18,9,5,red,black)
      panel(c,-5,19,18,6,steel,black)
      grille(c,-4,20,13,3,1.5)
      panel(c,12,13,16,6,steel,black)
      panel(c,26,13,4,6,red,black)
    }
  })
  shape(c,[-20,-8,-5,-15,12,-12,19,-5,19,5,12,12,-5,15,-20,8],charcoal,black,1.6)
  shape(c,[-17,-5,-8,-10,3,-10,6,0,3,10,-8,10,-17,5],plate)
  grille(c,-13,-4,7,5,2.1)
  rotor(c,7,0,10,'#ed3032')
  circle(c,8,0,6,'#71152b','#ff5f53',1.25)
  line(c,9,-4,9,4,'#ffefb2',2.9)
  if (kind===6) {
    arc(c,0,0,31,-1.12,1.12,black,12)
    for(let i=-2;i<=2;i++) {
      c.save()
      c.rotate(i*.434)
      shape(c,[26,-5,31,-7,36,-5,36,5,31,7,26,5],ivory)
      panel(c,31,-4,4,8,red)
      c.restore()
    }
  }
}
function wreck(c,kind) {
  if(kind===1) {
    shape(c,[-22,-12,-11,-15,1,-13,12,-9,17,-10,21,-5,13,-3,22,2,17,5,20,13,6,10,-6,13,-22,11],charcoal)
    panel(c,-19,-12,26,24,ochre,black)
    for(let i=-19;i<12;i+=3) {
      panel(c,i,-12,1.9,24,charcoal,black,.34)
      panel(c,i,-8,1.9,1,ivory[0])
    }
    shape(c,[-13,-14,-6,-15,1,-13,3,-9,0,-7,4,-3,0,6,2,12,-11,14,-14,8],ivory)
    striped(c,-11,-10,11,4)
    panel(c,-21,-14,4,28,steel,black)
    panel(c,-22,-11,1,23,black)
    panel(c,6,-12,4,23,ochre,black)
    for(let i=0;i<5;i++) line(c,12,-9+i*4,19+(i%2)*4,-7+i*4,'#eaa961',.9)
  } else if (kind===2) {
    shape(c,[-23,4,-19,-12,-11,-10,-2,-20,8,-14,13,-8,22,-8,17,8,10,8,6,18,0,13,-8,17,-12,11,-21,12],ochre)
    panel(c,-17,-9,28,19,charcoal,black)
    panel(c,-16,-7,19,15,['#6996a6','#35495b','#263448'],black)
    for(let i=-15;i<4;i+=4) line(c,i,-7,i,8,'#b1b3ab',.48)
    line(c,-16,0,3,0,'#b1b3ab',.75)
    shape(c,[3,-10,9,-13,16,-6,12,-5,15,1,8,11,1,9,4,0],ivory)
    rotor(c,8,-2,5.8,'#71452a')
    line(c,-19,14,18,6,'#ffb451',1.5)
    line(c,-23,-4,-6,-17,'#ffeacc',1)
  } else {
    shape(c,[-22,5,-19,-10,-12,-14,9,-16,19,-6,20,10,12,15,-15,14],charcoal)
    for(let i=0;i<3;i++) panel(c,-18+i*12,-11,11,22,i===1?ochre:steel,black)
    panel(c,-16,-8,29,16,ochre,black)
    line(c,-15,-7,10,6,black,2.3)
    line(c,-15,7,10,-6,black,2.3)
    panel(c,-18,-12,30,4,ivory,black)
    striped(c,-15,-12,23,4)
    shape(c,[8,-14,18,-8,16,12,10,15,13,2,8,0],steel)
    rotor(c,-3,0,5.3,iron)
  }
}

function lifter(c,kind) {
  const accent = [ivory,orange,blue,steel,orange,ivory,ivory][kind]
  mirrored(c,() => {
    pod(c,-9,6)
    shape(c,[-13,3,-11,9,-4,13,10,9,15,3],accent)
    line(c,-8,9,-2,11,'#b0fbff',1)
    if(kind===1) shape(c,[7,7,19,9,22,5,17,6,9,2],orange)
    if(kind===2) panel(c,-4,7,7,4,ivory)
    if(kind===3) shape(c,[5,7,12,18,20,12,15,5],blue)
    if(kind===4) panel(c,3,7,20,3,steel,black)
  })
  shape(c,[-14,-4,-7,-8,8,-8,17,-3,17,3,8,8,-7,8,-14,4],ivory)
  panel(c,-9,-7,5,14,kind===2?blue:orange,black,.45)
  grille(c,-12,-3,3,4)
  shape(c,[5,-6,11,-5,15,-2,15,3,10,5,5,5],['#98e1fc','#224253','#091e2b'])
  if(kind===2) {
    panel(c,-1,-4,2.5,8,'#12878b')
    panel(c,-3.8,-1.25,8,2.5,'#12878b')
  } else if(kind===3) rotor(c,0,0,5,sky)
  else if(kind===4) panel(c,-2,-3,5,6,red)
  else panel(c,-2,-4,5,8,steel,black)
}

function ark(c) {
  // A protected passenger drum, with rows of lit sleeping compartments.
  radial(c,6,i=>{
    shape(c,[40,-14,75,-24,104,-14,110,0,104,14,75,24,40,14],charcoal,black,2)
    panel(c,70,-13,34,26,steel,black)
    panel(c,74,-11,27,22,charcoal,black)
    for(let n=0;n<6;n++) {
      for(let k=0;k<3;k++) panel(c,76+k*7,-9+n*3.3,4,1.2,(k+n+i)%4 ? '#ffc77e' : black)
    }
    panel(c,92,-16,6,32,ivory,black)
    panel(c,99,-12,4,24,ochre,black)
    line(c,103,-5,113,-5,steel[0],1)
  })
  rotor(c,0,0,80,'#584339',42)
  circle(c,0,0,65,black,'#c2b6a2',2)
  radial(c,36,i=>{
    panel(c,43,-3,19,6,i%3===0 ? ivory : steel,black,.45)
    panel(c,45,-1,15,2,black)
    line(c,48,-1,57,-1,i%3 ? '#cab886' : '#ffe8b9',.7)
  })
  radial(c,3,()=> {
    shape(c,[25,-8,70,-11,82,-5,82,5,70,11,25,8],ivory,black,1.2)
    panel(c,51,-7,10,14,orange,black)
    striped(c,51,-7,10,14)
    rotor(c,70,0,7,'#595756')
  },PI/6)
  rotor(c,0,0,38,ivory[2],18)
  circle(c,0,0,26,gradient(c,-20,-20,25,18,ivory),black,1.4)
  circle(c,0,0,21,gradient(c,-15,-14,13,13,blue),black,2)
  circle(c,0,0,15,'#15222e',sky,1)
  radial(c,6,()=>line(c,16,0,25,0,black,2))
  line(c,-9,0,9,0,'#c9f4ff',4)
  line(c,0,-9,0,9,'#c9f4ff',4)
}

function fixture(c,kind) {
  if(kind===5) {
    radial(c,8,()=> {
      shape(c,[14,-6,22,-8,28,-4,28,4,22,8,14,6],steel,black,1.5)
      panel(c,23,-3,3,6,orange,black)
    })
    circle(c,0,0,22,'#0a171b',sky,2)
    circle(c,0,0,18,'#161c24','#497c88',1.3)
    for(const x of [-9,0,9]) shape(c,[x-4,-8,x-1,-8,x+5,0,x-1,8,x-4,8,x,0],lime,'')
  } else if(kind===1) {
    shape(c,[-12,-6,-7,-13,8,-11,13,-5,12,7,6,12,-7,12,-12,6],ochre,black,1.5)
    panel(c,-10,-9,20,18,['#fff498','#ffcc2b','#a65915'],black,1.1)
    striped(c,-9,-8,18,5)
    striped(c,-9,3,18,5)
    circle(c,0,0,5,black,'#ffffcc',.7)
    circle(c,0,0,2.8,'#ffab00')
  } else if(kind===2) {
    shape(c,[-14,-17,14,-17,18,-13,18,13,14,17,-14,17,-18,13,-18,-13],charcoal,black,1.5)
    radial(c,4,()=>panel(c,12,-8,8,16,orange,black))
    circle(c,0,0,12,black,'#ffab41',1.6)
    line(c,-5,-5,5,5,'#ffbf69',3.7)
    line(c,-5,5,5,-5,'#ffbf69',3.7)
  } else if(kind===3) {
    radial(c,6,()=>panel(c,12,-6,9,12,ivory,black))
    circle(c,0,0,16,black,lime,2)
    shape(c,[2,-11,-8,1,-1,1,-3,11,8,-2,2,-2],lime,'')
  } else {
    panel(c,-27,-6,54,12,red,black,1.25)
    rotor(c,0,0,19,'#d62e45')
    circle(c,0,0,12,black,'#ff364f',2)
    line(c,-6,0,6,0,'#ffbcb7',3)
    line(c,0,-6,0,6,'#ffbcb7',3)
  }
}

const catalog = new Map()
function sprite(key,size,paint,quality=4) {
  const cv=surface(size*quality), c=cv.getContext('2d',{willReadFrequently:true})
  c.scale(quality,quality)
  c.translate(size/2,size/2)
  c.lineJoin='round'
  c.lineCap='round'
  paint(c)
  // A narrow worn edge catches the cold key light. This happens once per
  // sprite at atlas creation, never as a per-frame canvas readback.
  const pixels = c.getImageData(0,0,cv.width,cv.height)
  const data = pixels.data
  let seed=941
  const offset=cv.width*4
  for(let y=2;y<cv.height-2;y++) for(let x=2;x<cv.width-2;x++) {
    const k=(y*cv.width+x)*4
    if(data[k+3]<175) continue
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const grit=(seed/4294967295-.53)*16
    const rim=data[k-offset*2+3]<80 || data[k-8+3]<80
    const slope=(data[k+offset]-data[k-offset])*.10
    const shade=grit+slope
    data[k]+=shade+(rim?91:0)
    data[k+1]+=shade+(rim?112:0)
    data[k+2]+=shade+(rim?119:0)
  }
  c.putImageData(pixels,0,0)
  catalog.set(key,[cv,size])
}
export function paintShips() {
  if(catalog.size) return
  for(let i=0;i<4;i++) {
    sprite('tug'+i,84,c=>tug(c,i))
    sprite('arm'+i,94,c=>arm(c,i))
  }
  for(let i=1;i<=6;i++) {
    sprite('foe'+i,82,c=>cutter(c,i))
    sprite('boat'+i,58,c=>lifter(c,i))
  }
  for(let i=1;i<=3;i++) sprite('wreck'+i,54,c=>wreck(c,i))
  for(let i=1;i<=5;i++) sprite('fixture'+i,64,c=>fixture(c,i))
  sprite('ark',244,ark,3)
}
export function stamp(c, key, x, y, angle=0, scale=1, sy=scale) {
  const [art,size] = catalog.get(key)
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(scale,sy)
  c.drawImage(art,-size/2,-size/2,size,size)
  c.restore()
}
// The fittings use the same attachment points across printed frames.
// Each fitted rank adds a cell, plate, or winding to the visible hardware.
function fittings(c,p) {
  if(p.motor) {
    pod(c,-26,0,'#91faff')
    panel(c,-24,-4,8,8,orange,black)
    grille(c,-23,-2,5,p.motor,2)
  }
  mirrored(c,()=>{
    if(p.magnet) {
      shape(c,[21,7,31,7,35,11,31,14,19,12],steel,black,1)
      line(c,32,8,34,11,lime,2)
      for(let j=0;j<p.magnet;j++) line(c,29-3*j,8,29-3*j,12,lime,1.3)
    }
    for(let i=0;i<p.shell;i++) {
      c.save()
      c.translate(-14+8*i,15.8)
      shape(c,[-5,-4,3,-4,6,-2,4,3,-4,3,-6,1],ivory,black,.9)
      line(c,-3,2,3,2,'#ff771a',1.1)
      circle(c,-2,-1,1,iron)
      c.restore()
    }
    if(p.clutch) {
      shape(c,[11,6,18,5,20,9,11,11],charcoal,black,1)
      for(let j=0;j<p.clutch;j++) line(c,13+2*j,6,14+2*j,10,lime,1.1)
    }
  })
}
export function drawTug(c, frame, open=0, roll=0, gear=null, pennant=false) {
  for(const side of [-1,1]) stamp(c,'arm'+frame,-8,side*15,side*(.03+.16*open)+roll,1,side)
  stamp(c,'tug'+frame,0,0,0,1)
  if(gear)fittings(c,gear)
  if(pennant) {
    panel(c,-20,-12,5,24,'#165c62',black,.55)
    line(c,-16,-11,-16,11,'#7ffcff',1)
    line(c,-19,0,-19,-8,'#78feff',.9)
    circle(c,-17.5,2.5,1.6,'#fbffbe')
    line(c,-24,-24,-33,-29,'#ff8541',1.25)
    shape(c,[-22,-24,-32,-26,-29,-30],sky,black,.34)
  }
}
