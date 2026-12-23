import re
root=__import__('os').path.join(__import__('os').path.dirname(__file__),'..','public')+'/'
p=open(root+'plottie.svg').read()
p=re.sub(r'<metadata>.*?</metadata>','',p,flags=re.S)
inner=re.search(r'<svg[^>]*>(.*)</svg>',p,re.S).group(1)

def dino(x,y,s,body='#FF8A5B',belly='#FFE3D6',flip=False):
    g=inner.replace('#A9D14B',body).replace('#F3EED8',belly)
    sx=-s if flip else s
    tx=x+ (200*s if flip else 0)
    return f'<g transform="translate({tx} {y}) scale({sx} {s})">{g}</g>'

HEAD='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 488 220" preserveAspectRatio="xMidYMax slice">'
# Date night colors, matching --rose and --rose-soft in app/globals.css.
ROSE,SOFT='#C2416B','#FFB3C7'
def heart(cx,cy,s,fill=ROSE,extra='',rot=0):
    """A heart about 2*s wide, centered on cx,cy."""
    return f'<path transform="translate({cx} {cy}) rotate({rot}) scale({s})" d="M0 .9C-1.5 -.05 -1.05 -.95 -.5 -.95C-.2 -.95 0 -.72 0 -.5C0 -.72 .2 -.95 .5 -.95C1.05 -.95 1.5 -.05 0 .9Z" fill="{fill}" {extra}/>'
def outline(s,w=2.5): return f'stroke="#173F47" stroke-width="{w/s:.3f}" stroke-linejoin="round"'
BLUSH='<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FAD9E3"/><stop offset="1" stop-color="#FFF4EC"/></linearGradient></defs>'
def flower(cx,cy,r,c):
    pet=''.join(f'<circle cx="{cx+r*dx:.1f}" cy="{cy+r*dy:.1f}" r="{r}" fill="{c}"/>' for dx,dy in [(0,-1),(0.95,-0.3),(0.6,0.8),(-0.6,0.8),(-0.95,-0.3)])
    return pet+f'<circle cx="{cx}" cy="{cy}" r="{r*0.8:.1f}" fill="#FFD84D"/>'

# 1. Garden with a friend holding a bouquet (partner: all set)
fx,fy,fs=318,88,0.5   # friend dino: 100x120 box, x 318-418, y 88-208
# bouquet held in front of the friend's chest (local ~ (100,150) -> global)
bx,by=fx+100*fs-8, fy+128*fs
bouquet=(f'<g stroke="#2E7D4F" stroke-width="2.5" stroke-linecap="round"><path d="M{bx} {by+30}L{bx-10} {by}M{bx} {by+30}L{bx} {by-4}M{bx} {by+30}L{bx+10} {by}"/></g>'
  + flower(bx-11,by-2,4.2,'#FF8A5B')+flower(bx+11,by-2,4.2,'#F7A1C4')+flower(bx,by-9,4.6,'#E9546B')
  + f'<path d="M{bx-8} {by+16}L{bx+8} {by+16}L{bx+4} {by+30}L{bx-4} {by+30}Z" fill="#C6F36A" stroke="#173F47" stroke-width="2" stroke-linejoin="round"/>'
  # little arms holding the bouquet
  + f'<g fill="#FF8A5B" stroke="#173F47" stroke-width="2.2"><ellipse cx="{bx-9}" cy="{by+20}" rx="6" ry="4.5"/><ellipse cx="{bx+9}" cy="{by+20}" rx="6" ry="4.5"/></g>')
garden=HEAD+'''
'''+BLUSH+'''
<rect width="488" height="220" fill="url(#sky)"/>
<circle cx="110" cy="52" r="22" fill="#FFE3A8"/>
<g fill="#fff" opacity=".9"><ellipse cx="300" cy="40" rx="34" ry="11"/><ellipse cx="322" cy="33" rx="20" ry="11"/><ellipse cx="176" cy="70" rx="24" ry="8"/></g>
<path d="M0 150 Q 120 110 250 140 T 488 128 V220 H0Z" fill="#BFE38A"/>
<path d="M0 178 Q 160 150 300 172 T 488 166 V220 H0Z" fill="#A9D14B"/>
<g opacity=".95">'''+''.join(flower(x,y,3.2,c) for x,y,c in [(40,190,'#F7A1C4'),(78,200,'#FF8A5B'),(120,186,'#fff'),(160,204,'#E9546B'),(440,192,'#F7A1C4'),(468,206,'#fff'),(300,204,'#FF8A5B'),(20,206,'#E9546B'),(410,210,'#FF8A5B')])+'''</g>
'''+heart(340,68,11)+heart(312,44,7,SOFT)+heart(372,42,8,'#E9546B')+heart(168,104,7,SOFT)+heart(150,82,5)+'''
'''+dino(fx,fy,fs,flip=True)+bouquet+'</svg>'
open(root+'scenes/garden.svg','w').write(garden)

# 2. Hot-air balloons over the hills (partner invitation)
def balloon(cx,cy,r,c1,c2):
    return (f'<g><path d="M{cx-0.35*r:.1f} {cy+r*1.05:.1f} Q{cx-r} {cy+0.5*r:.1f} {cx-r} {cy-0.1*r:.1f} A{r} {r} 0 1 1 {cx+r} {cy-0.1*r:.1f} Q{cx+r} {cy+0.5*r:.1f} {cx+0.35*r:.1f} {cy+r*1.05:.1f}Z" fill="{c1}" stroke="#173F47" stroke-width="2.5" stroke-linejoin="round"/>'
            f'<path d="M{cx} {cy-1.1*r:.1f} Q{cx-0.5*r:.1f} {cy:.1f} {cx} {cy+1.05*r:.1f}" fill="none" stroke="{c2}" stroke-width="{r*0.25:.1f}"/>'
            f'<g stroke="#173F47" stroke-width="1.5"><path d="M{cx-0.3*r:.1f} {cy+1.05*r:.1f}l{0.08*r:.1f} {0.45*r:.1f}M{cx+0.3*r:.1f} {cy+1.05*r:.1f}l{-0.08*r:.1f} {0.45*r:.1f}"/></g>'
            f'<rect x="{cx-0.25*r:.1f}" y="{cy+1.5*r:.1f}" width="{0.5*r:.1f}" height="{0.35*r:.1f}" rx="2" fill="#B5764A" stroke="#173F47" stroke-width="2"/></g>')
heart_balloon='<g><path d="M340 92 c-14-26-56-12-40 18 l40 34 40-34 c16-30-26-44-40-18z" fill="#C2416B" stroke="#173F47" stroke-width="2.5"/><g stroke="#173F47" stroke-width="1.5"><path d="M334 146l2 10M346 146l-2 10"/></g><rect x="331" y="156" width="18" height="12" rx="2" fill="#B5764A" stroke="#173F47" stroke-width="2"/></g>'
balloons=HEAD+'''
'''+BLUSH+'''
<rect width="488" height="220" fill="url(#sky)"/>
<g fill="#fff" opacity=".85"><ellipse cx="90" cy="34" rx="30" ry="10"/><ellipse cx="420" cy="50" rx="28" ry="9"/></g>
'''+balloon(130,64,22,'#C6F36A','#1F7A80')+balloon(250,36,12,'#F7A1C4','#fff')+heart_balloon+balloon(410,104,13,'#1F7A80','#C6F36A')+heart(130,58,9,ROSE,outline(9,2))+heart(174,96,6,SOFT)+heart(186,72,4)+heart(292,60,5)+heart(388,62,6,'#E9546B')+heart(98,112,4.5,'#E9546B')+'''
<path d="M0 168 Q 100 130 220 160 T 488 150 V220 H0Z" fill="#9CCB8A"/>
<path d="M0 190 Q 200 168 360 186 T 488 182 V220 H0Z" fill="#A9D14B"/>
</svg>'''
open(root+'scenes/balloons.svg','w').write(balloons)

# 3. Fireworks over the bay at dusk (date booked)
def burst(cx,cy,r,c):
    import math
    rays=''.join(f'M{cx+math.cos(a)*r*0.35:.1f} {cy+math.sin(a)*r*0.35:.1f}L{cx+math.cos(a)*r:.1f} {cy+math.sin(a)*r:.1f}' for a in [i*math.pi/6 for i in range(12)])
    dots=''.join(f'<circle cx="{cx+math.cos(a)*r*1.15:.1f}" cy="{cy+math.sin(a)*r*1.15:.1f}" r="1.8"/>' for a in [i*math.pi/6+0.26 for i in range(12)])
    return f'<g stroke="{c}" fill="{c}" stroke-width="2.5" stroke-linecap="round"><path d="{rays}"/>{dots}</g>'
def heart_burst(cx,cy,r,c):
    """A firework whose sparks land in the shape of a heart."""
    import math
    pts=[(16*math.sin(t)**3,-(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))) for t in [i*math.pi/10 for i in range(20)]]
    k=r/16
    rays=''.join(f'M{cx+x*k*.55:.1f} {cy+y*k*.55:.1f}L{cx+x*k*.82:.1f} {cy+y*k*.82:.1f}' for x,y in pts if abs(x)>4)
    dots=''.join(f'<circle cx="{cx+x*k:.1f}" cy="{cy+y*k:.1f}" r="2.3"/>' for x,y in pts)
    return f'<g stroke="{c}" fill="{c}" stroke-width="2.2" stroke-linecap="round"><path d="{rays}" opacity=".75"/>{dots}</g>'
fireworks=HEAD+'''
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B2552"/><stop offset=".7" stop-color="#7B4A78"/><stop offset="1" stop-color="#FF9F7A"/></linearGradient></defs>
<rect width="488" height="220" fill="url(#sky)"/>
'''+heart_burst(122,66,42,SOFT)+burst(250,34,18,'#C6F36A')+heart_burst(370,60,34,'#FF8FAE')+burst(450,26,16,'#F7A1C4')+burst(40,90,14,'#FFE3D6')+'''
<path d="M122 112 l0 28" stroke="#FFB3C7" stroke-width="1.5" stroke-dasharray="3 4" opacity=".6"/>
<g fill="#3A2F5C"><path d="M0 150V132h26v-10h16v28zM60 150V126h20v24zM392 150V118h20V108h18v42zM436 150V128h30v22zM470 150V136h18v14z"/></g>
<rect y="150" width="488" height="70" fill="#1F4E5A"/>
<g stroke="#FF8A5B" stroke-width="2.5" stroke-linecap="round" opacity=".55"><path d="M108 164h24M360 168h26M240 160h14"/></g>
<g stroke="#C6F36A" stroke-width="2" stroke-linecap="round" opacity=".45"><path d="M90 178h16M378 182h20"/></g>
<rect y="198" width="488" height="22" fill="#2F5A5F"/>
<g stroke="#173F47" stroke-width="2" opacity=".6"><path d="M40 198v22M100 198v22M160 198v22M220 198v22M280 198v22M340 198v22M400 198v22M460 198v22"/></g>
</svg>'''
open(root+'scenes/fireworks.svg','w').write(fireworks)

# 4. Surprise: confetti and a wrapped present (partner, surprise date)
import random
random.seed(4)
conf=''.join(f'<rect x="{random.randint(10,478)}" y="{random.randint(8,150)}" width="6" height="10" rx="1.5" fill="{random.choice(["#FF8A5B","#C6F36A","#1F7A80","#F7A1C4","#FFD84D"])}" transform="rotate({random.randint(0,90)} 0 0)" opacity=".9"/>' for _ in range(0))
pieces=[]
for i in range(38):
    x,y=random.randint(10,478),random.randint(8,160); c=random.choice(["#FF8A5B","#C6F36A","#1F7A80","#F7A1C4","#FFD84D"]); a=random.randint(0,170)
    if i%3==0 and 310<x<405 and y>110: continue  # keep hearts off the present
    if i%3==0:
        pieces.append(heart(x,y,5+i%4,[ROSE,SOFT,'#E9546B'][i//3%3],rot=a%50-25)); continue
    pieces.append(f'<rect x="{x}" y="{y}" width="5" height="10" rx="1.5" fill="{c}" transform="rotate({a} {x+2.5} {y+5})"/>')
gift=HEAD+'''
'''+BLUSH+'''
<rect width="488" height="220" fill="url(#sky)"/>
'''+''.join(pieces)+'''
<g fill="#F7A1C4" opacity=".6"><circle cx="70" cy="40" r="5"/><circle cx="430" cy="30" r="4"/><circle cx="200" cy="20" r="3"/></g>
<path d="M0 190 Q 244 176 488 190 V220 H0Z" fill="#F3EED8"/>
<g stroke="#173F47" stroke-width="3" stroke-linejoin="round">
  <rect x="330" y="150" width="56" height="44" rx="4" fill="#1F7A80"/>
  <rect x="324" y="138" width="68" height="16" rx="4" fill="#1F7A80"/>
  <path d="M352 138v56M364 138v56" stroke-width="0" />
  <rect x="352" y="138" width="12" height="56" fill="#FFB3C7"/>
  <path d="M358 138c-8-18-30-14-22-2 6 6 22 2 22 2zM358 138c8-18 30-14 22-2-6 6-22 2-22 2z" fill="#FFB3C7"/>
</g>
'''+heart(358,170,12,ROSE,outline(12))+'''
<text x="404" y="128" font-family="Arial, sans-serif" font-weight="700" font-size="26" fill="#FF8A5B">?</text>
<text x="306" y="118" font-family="Arial, sans-serif" font-weight="700" font-size="18" fill="#1F7A80">?</text>
</svg>'''
open(root+'scenes/gift.svg','w').write(gift)

# 5. Waiting: a mailbox by the beach path with a letter on the way
mailbox=HEAD+'''
'''+BLUSH+'''
<rect width="488" height="220" fill="url(#sky)"/>
<circle cx="80" cy="50" r="20" fill="#FFE3A8"/>
<g fill="#fff" opacity=".9"><ellipse cx="200" cy="40" rx="30" ry="9"/><ellipse cx="430" cy="34" rx="26" ry="8"/></g>
<path d="M0 160 Q 140 140 280 156 T 488 150 V220 H0Z" fill="#BFE38A"/>
<path d="M0 186 Q 200 170 488 184 V220 H0Z" fill="#A9D14B"/>
<g stroke="#173F47" stroke-width="3" stroke-linejoin="round">
  <rect x="363" y="128" width="8" height="64" fill="#B5764A"/>
  <path d="M340 104h46a16 16 0 0 1 16 16v14h-62z" fill="#1F7A80"/>
  <path d="M340 104a16 16 0 0 0-16 16v14h16z" fill="#165E63"/>
  <path d="M392 96v22h-6" fill="none"/>
  <path d="M392 96h12v8h-12z" fill="#C2416B"/>
</g>
'''+heart(352,120,7,SOFT)+'''
<path d="M92 118 C 116 66 190 34 286 44" fill="none" stroke="#C2416B" stroke-width="2" stroke-dasharray="4 6" stroke-linecap="round" opacity=".55"/>
'''+heart(96,106,5,SOFT,rot=-20)+heart(124,74,7,'#E9546B',rot=-14)+heart(166,50,9,ROSE,rot=-10)+heart(214,36,7,SOFT,rot=6)+heart(258,40,10,'#E9546B',rot=10)+'''
<g transform="translate(296 32) rotate(-10)">
  <rect width="66" height="43" rx="4" fill="#fff" stroke="#173F47" stroke-width="2.5"/>
  <path d="M1 3l32 22 32-22" fill="none" stroke="#173F47" stroke-width="2.5" stroke-linejoin="round"/>
  '''+heart(33,24,11,ROSE,outline(11,2))+'''
</g>
</svg>'''
open(root+'scenes/mailbox.svg','w').write(mailbox)

print('ok')
