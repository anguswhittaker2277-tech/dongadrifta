"""John Deere 8R 410 with front and rear duals. Metres, +Z forward and +X left."""
from pathlib import Path
import sys

import numpy as np
from scipy.interpolate import CubicSpline
from matplotlib.font_manager import FontProperties
from matplotlib.textpath import TextPath
from shapely.affinity import scale, skew, translate
from shapely.geometry import Polygon

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'ute'))
import glb
import light
from lib import Kit, V3, lin, rot, unit

K = Kit()
X, Y, Z = np.eye(3)
green, deep = 0x248d37, 0x235e24
yellow, gold, amber = 0xffcf12, 0xd59106, 0xff8620
black, rubber, coal, steel = 0x212527, 0x16191b, 0x36393a, 0x555a5a
chrome, white, red = 0xcbd0cc, 0xf3f5ec, 0xba1816
pivots = {'door': (.906, 0, -.035), 'steer': (0, 2.68, 1.02)}


def box(c, centre, size, bevel=.008, mat='trim', **opts):
    K.box(mat, centre, size, bevel, c, **opts)


def pipe(c, points, r=.022, n=8, mat='trim', **opts):
    K.tube(mat, points, r, n, c, **opts)


def side(c, zy, x, depth=.02, bevel=.004, mat='trim'):
    K.plate(mat, [(y,z) for z,y in zy], (x-depth,0,0), Y, Z, depth, bevel, c, back=True)


def face(c, xy, z, depth=.015, bevel=.003, mat='trim'):
    K.plate(mat, xy, (0,0,z-depth), X, Y, depth, bevel, c, back=True)


def label(text, centre, u, v, width, height, colour):
    font = FontProperties(family='DejaVu Sans', weight='bold')
    outlines = Polygon()
    for path in TextPath((0,0), text, prop=font).to_polygons():
        outlines = outlines.symmetric_difference(Polygon(path).simplify(.034))
    l,b,r,t = outlines.bounds
    outlines = translate(outlines, -(l+r)/2, -(b+t)/2)
    outlines = scale(outlines, width/(r-l), height/(t-b), origin=(0,0))
    if text in ('8R','410'):
        outlines = skew(outlines, xs=12, origin=(0,0))
    for shape in outlines.geoms:
        K.plate('trim', shape, centre, u, v, .002, 0, colour, side=False)


def badge(centre, right, up, width):
    # Raised, shield-shaped nose medallion with a leaping deer silhouette.
    outline = Polygon([(-.49,.31),(-.44,.38),(0,.411),(.44,.38),(.49,.31),
                       (.46,-.19),(.34,-.285),(0,-.392),(-.34,-.285),(-.46,-.19)])
    def patch(c, polygon, d):
        shape = scale(polygon,width,width,origin=(0,0))
        K.plate('trim',shape,centre,right,up,d*width,0,c,side=False)
    patch(black,outline,.01)
    patch(yellow,outline.buffer(-.026),.022)
    patch(deep,outline.buffer(-.057),.034)
    patch(yellow,Polygon([(-.414,-.207),(-.291,-.089),(-.267,.025),(-.32,.082),
          (-.203,.06),(-.122,.09),(.062,.018),(.166,.11),(.13,.19),(.214,.147),
          (.256,.168),(.377,.108),(.35,.073),(.246,.079),(.178,-.038),(.325,-.063),
          (.398,-.186),(.29,-.112),(.122,-.109),(.039,-.066),(-.16,-.046),
          (-.214,-.133),(-.327,-.164)]),.048)
    patch(yellow,Polygon([(.229,.146),(.174,.235),(.228,.303),(.144,.259),
          (.018,.309),(.075,.256),(-.009,.223),(-.11,.266),(-.06,.216),
          (-.185,.207),(-.009,.184),(.105,.217),(.172,.183)]),.049)


# The front is a single wraparound surface. U follows the nose from the
# centre of the radiator to the side of the bonnet. The lamp bezel, optics
# and protective cover all follow that contour at different depths.
curve = np.array([(0,4.485),(.319,4.469),(.465,4.429),(.558,4.372),
                  (.623,4.282),(.65,4.153),(.648,3.824),(.641,3.655)])
dist = np.r_[0,np.cumsum(np.linalg.norm(np.diff(curve,axis=0),axis=1))]
nose = CubicSpline(dist,curve,bc_type=((1,[1,0]),(1,[0,-1])))


def wrap(u,y,depth=0):
    x,z=nose(u)
    dx,dz=nose(u,1)
    low=np.clip((2.052-y)/.96,0,1)
    # Radiator narrows and rakes back towards the axle and weight carrier.
    return V3(x*(1-.123*low**2)-dz*depth,y,z-.163*low**1.7+dx*depth)


def band(uv,colour,depth,mat='trim'):
    # Strip between the upper and lower cuts. No flat lamp floating on the grille.
    u,b,t=np.asarray(uv).T
    path=np.linspace(u.min(),u.max(),max(5,int(np.ptp(u)*62),len(u)))
    K.grid(mat,[[wrap(q,np.interp(q,u,edge_),depth) for edge_ in (b,t)]
                for q in path],col=colour)


def grille():
    K.two=True
    U=np.linspace(0,dist[-1],72)
    # Normals point outwards. The last ring also makes the lip under the mask.
    K.grid('trim',[[wrap(u,y) for y in np.linspace(1.062,2.26,22)] for u in U],col=0x141819)
    # Run each raised rib down the curved radiator, following the rake.
    for u in np.arange(.017,1.024,.032):
        K.grid('trim',[[wrap(q,y,d) for y in np.linspace(1.092,2.04,9)]
                       for q,d in [(u-.009,.001),(u,.008),(u+.006,.002)]],col=0x1e2222)
    for y in (1.078,2.05):
        pipe(black,[wrap(u,y) for u in U if u<1.102],.014,6,fil=0)
    # Paired smoked housings wrap the corner and narrow towards the logo.
    band([(0,2.099,2.248),(.093,2.044,2.262),(.193,2.009,2.266),
          (.78,2.037,2.273),(1.034,2.039,2.286),(1.106,2.066,2.273)],
         0x0b1013,.011)
    band([(.168,2.126,2.191),(.211,2.06,2.239),(.408,2.049,2.241),
          (.896,2.071,2.253),(1.018,2.236,2.258)],steel,.016,'alloy')
    band([(.19,2.136,2.193),(.235,2.073,2.222),(.449,2.063,2.226),
          (.887,2.086,2.242),(.996,2.231,2.244)],0x1b2021,.019)
    # Recessed high beam, paired fluted reflectors and the silver return
    # on the outboard edge. The white light guide sits below the reflectors.
    band([(.221,2.136,2.189),(.294,2.11,2.212),(.705,2.121,2.221),
          (.888,2.202,2.224)],0x444a4a,.022,'alloy')
    for u in [.334,.488,.63]:
        y=2.163+.03*(u-.48)
        # Sweep a silver bowl into the darker centre of each optic.
        for upper in [-1,1]:
            lens=[]
            for angle in np.linspace(-1.49,1.49,16):
                h=np.cos(angle)
                edges=[y+upper*h*v for v in (.009,.044)]
                lens.append((u+.075*np.sin(angle),min(edges),max(edges)))
            band(lens,0xbfc5c2 if upper<0 else 0x747978,.024,'alloy')
        band([(u-.067,y-.011,y+.012),(u-.04,y-.018,y+.022),
              (u+.025,y-.01,y+.019),(u+.068,y-.002,y+.006)],0x151b1e,.026)
        band([(u-.046,y-.026,y-.02),(u-.019,y-.033,y-.017),
              (u+.049,y-.022,y-.02)],white,.027,'alloy')
        band([(u-.024,y-.012,y+.006),(u+.022,y-.007,y+.011)],white,.029,'headlamp')
        band([(u-.05,y+.014,y+.018),(u+.016,y+.023,y+.029)],chrome,.029,'alloy')
    band([(.61,2.121,2.13),(.722,2.113,2.159),(.912,2.208,2.22)],0xb4b9bb,.025,'alloy')
    band([(.217,2.127,2.159),(.279,2.082,2.104),(.548,2.087,2.105),
          (.817,2.094,2.109),(.935,2.161,2.167)],0xecefe9,.029,'headlamp')
    for u in np.arange(.278,.668,.042):
        band([(u,2.086,2.108),(u+.012,2.086,2.108)],0x777976,.031,'alloy')
    K.alpha=.16
    band([(.178,2.126,2.191),(.216,2.061,2.24),(.464,2.053,2.24),
          (.891,2.076,2.25),(1.012,2.234,2.253)],0x899aa4,.034,'glass')
    K.alpha=1
    K.two=False
    # Shield on the grille's centre rib.
    box(black,(0,1.948,4.489),(.185,.199,.033),.016)
    badge((0,1.951,4.506),X,Y,.201)


def bonnet():
    grille()
    # Crown of the bonnet and the small overhang above the smoked lens.
    # The height follows the swept pinstripe. It stays low in the centre of
    # the driver's view so the top of the front tank remains visible.
    lip = CubicSpline([1.40,1.62,2.16,2.94,3.65,4.0,4.35,4.52],
                      [2.326,2.366,2.406,2.387,2.318,2.288,2.273,2.267])
    zlist=np.r_[np.linspace(1.404,3.865,22),np.linspace(3.91,4.5,31)]
    # Invert the rounded forward perimeter for transverse sections.
    outline=nose(np.linspace(.001,.921,128))
    rings=[]
    for z in zlist:
        w=np.interp(z-.015,outline[::-1,1],outline[::-1,0])+.018
        h=lip(z)
        roll=np.clip((4.5-z)/.482,0,1)
        rise=.022+.15*np.sin(roll*np.pi*.5)
        half=[(max(w-.071,.002),h-.008),(w-.007,h-.004),(w,h),(w-.009,h+.14*rise),
              (.915*w,h+.29*rise),(.852*w,h+.54*rise),(.785*w,h+.71*rise),
              (.618*w,h+.884*rise),(.456*w,h+.926*rise),(.423*w,h+rise)]
        rings.append([(x,y,z) for x,y in half+[(-x,y) for x,y in half[::-1]]])
    K.loft('paint',rings,col=green,soft=43)
    K.two=True
    # Painted engine panels leave a dark opening above the front suspension.
    panel=[(1.476,1.673),(1.963,1.753),(2.61,1.923),(3.189,1.973),
           (3.394,1.913),(3.744,1.174),(3.958,1.1),(3.819,2.04),
           (3.395,2.321),(2.139,2.342),(1.462,2.183)]
    side(green,panel,.651,.146,.018,'paint')
    side(0x1e2920,[(2.991,2.047),(3.174,2.018),(3.106,2.214),(2.906,2.229)],.654,.012)
    side(black,[(1.861,1.646),(2.622,1.821),(3.291,1.871),(3.549,1.31),
                (3.722,1.209),(3.394,1.913),(3.189,1.973),(2.61,1.923),
                (1.963,1.753)],.619,.117,.008)
    side(deep,[(1.521,1.474),(2.173,1.471),(3.18,1.67),(3.211,1.759),
               (2.43,1.853),(1.521,1.764)],.538,.103)
    # Bottom return from the grille to the green chassis rail.
    side(green,[(3.274,.851),(3.689,.837),(4.061,.952),(4.333,1.008),
                (4.372,1.146),(3.948,1.148),(3.719,1.278),(3.41,1.226)],.613,.218,.028,'paint')
    for y in (1.442,1.505,1.57):
        pipe(steel,[(.531,y,2.021),(.557,y+.074,2.64),(.55,y+.029,3.422)],.024)

    # Gold stripe steps down into a wider panel at the cab. The black tip
    # behind the 8R lettering meets the lens at the same height.
    z=np.linspace(1.446,3.994,46)
    def stripe(dy):
        return [(q,lip(q)-dy) for q in z]
    side(0x111616,[(1.446,2.063),(2.046,2.15),(2.16,2.288),(3.211,2.25),
                   (3.766,2.037),(3.962,2.05),(4.039,2.255)]+stripe(.014)[::-1],
         .659,.088,.003)
    bottom=[(1.469,2.104),(2.003,2.173),(2.153,lip(2.153)-.091)]
    bottom.extend(p for p in stripe(.091) if p[0]>2.153)
    side(yellow,bottom+stripe(.043)[::-1],.664,.005,0)
    K.two=False
    for s in (-1,1):
        label('8R',(s*.662,2.157,3.811),-s*Z,Y,.163,.074,yellow)
        label('410',(s*.653,2.106,2.847),-s*Z,Y,.139,.062,yellow)
        label('JOHN DEERE',(s*.666,2.256,1.852),unit(-Z-.114*Y)*s,unit(Y-.114*Z),
              .429,.069,0x17251b)


def frame():
    # Transmission, axle trumpets and engine cradle.
    box(deep,(0,1.201,.155),(1.09,1.18,1.52),.115)
    box(deep,(0,1.046,2.126),(.91,.581,4.25),.089)
    box(deep,(0,1.325,2.662),(1.04,.48,2.993),.066)
    box(black,(0,1.785,2.678),(.927,.631,2.392),.109)
    K.two=True
    for y,z in [(1,0),(.78,3.1)]:
        pipe(deep,[(0,y,z),(.431,y,z),(.683,y,z),(.95,y,z)],[.235,.237,.165,.152],12)
        pipe(steel,[(.757,y,z),(1.15,y,z)],.112,12)
    box(deep,(.467,.926,3.486),(.093,.337,1.38),.041)
    for i in range(5):
        pipe(steel,[(.505,1.02,3.451+i*.124),(.526,1.02,3.451+i*.124)],.019,6)
    box(black,(.608,1.092,1.65),(.402,1.165,1.035),.109)
    for y in [1.211,1.342,1.468]:
        pipe(rubber,[(.638,y,1.402),(.75,y,1.698),(.679,y,2.15),(.52,y,2.313)],.028)
    for x in [.574,.685]:
        box(coal,(x,.852,1.802),(.048,.69,.728),.02)
    K.two=False
    # Front ballast is lifted off when the tank cradle occupies those mounts.
    box(deep,(0,1.08,4.176),(1.008,.35,.388),.054)
    box(black,(0,.876,4.224),(.714,.08,.254),.023)
    K.node='weights'
    for x in np.linspace(-.595,.595,16):
        side(green,[(4.266,1.041),(4.521,1.041),(4.977,1.27),(4.977,1.603),
                    (4.922,1.652),(4.557,1.652),(4.474,1.338),(4.266,1.294)],x+.038,.076,.02,'paint')
    K.two=True
    box(green,(.653,1.33,4.419),(.103,.135,.319),.026)
    box(black,(.638,1.575,4.69),(.013,.049,.179),.006)
    for y in [1.137,1.383,1.449]:
        for z in (4.583,4.653):
            pipe(black,[(.631,y,z),(.642,y,z)],.018,8)
    for z in (4.332,4.533):
        pipe(deep,[(.696,1.332,z),(.717,1.332,z)],.029,6)
    K.two=False
    pipe(steel,[(-.65,1.244,4.618),(.65,1.244,4.618)],.05,8)
    K.node='body'

    # Wide perforated steps, a grab rail and the filler cap.
    for k in range(4):
        x,y=1.31-.091*k,.478+.355*k
        box(green,(x,y,1.451),(.353,.061,.572),.013)
        for z in np.linspace(1.22,1.68,8):
            box(steel,(x,y+.034,z),(.332,.021,.03),.003)
    for z in (1.159,1.746):
        pipe(black,[(1.308,.452,z),(.962,1.827,z)],.044,6)
        pipe(black,[(.962,1.827,z),(.807,1.827,z)],.04,8)
        if z>1.5:
            pipe(black,[(.95,1.732,z),(1.145,1.837,z),(1.114,2.442,z),
                        (.882,2.743,z-.089)],.024,fil=.11)
    pipe(black,[(.706,1.232,1.96),(.859,1.375,1.96)],.096,12)
    pipe(0x3471ad,[(.859,1.375,1.96),(.891,1.409,1.96)],.099,12)
    box(black,(-.778,1.57,1.723),(.464,.508,.764),.089)
    # Heat shield, dark stack and curved outlet alongside the right A-post.
    box(rubber,(-.868,2.264,1.812),(.271,1.101,.473),.094)
    box(coal,(-.987,2.285,1.782),(.077,.938,.346),.038)
    for y in np.linspace(1.912,2.63,12):
        box(rubber,(-1.027,y,1.78),(.008,.028,.196),.002)
    pipe(black,[(-.892,2.696,1.888),(-.892,3.298,1.888),(-.892,3.473,1.696)],
         .092,14,fil=.121)
    pipe(steel,[(-.892,3.468,1.702),(-.892,3.481,1.688)],.095,14)
    pipe(rubber,[(-.892,3.48,1.689),(-.892,3.484,1.684)],.079,14)
    for y in (2.847,3.166):
        pipe(steel,[(-.892,y,1.888),(-.892,y+.029,1.888)],.098,14)


def hitch():
    # Rear remote couplers and linkage. The existing implement system supplies
    # the centre drawbar. Keep an open approach down the middle to its pin.
    box(deep,(0,1.342,-.647),(1.2,.908,.422),.054)
    box(black,(0,1.246,-.875),(.414,.469,.115),.058)
    K.two=True
    box(steel,(.352,1.493,-.866),(.227,.433,.223),.029)
    for j,c in enumerate([red,0x3467ab,green,yellow]):
        for x in [.303,.41]:
            y=1.352+j*.09
            pipe(black,[(x,y,-.932),(x,y,-1.027)],.039,10)
            pipe(c,[(x,y,-1.025),(x,y,-1.045)],.029,8)
    pipe(green,[(.41,.719,-.45),(.514,.619,-1.126),(.514,.62,-1.395)],1,
         flat=(.068,.054,5),up=Y,mat='paint')
    for x,y,z in [(.516,.621,-1.364),(.498,1.475,-1.118)]:
        K.lathe('alloy',[(.042,-.08),(.095,-.054),(.095,.054),(.042,.082),
                         (.042,-.08)],(x,y,z),X,12,steel)
    pipe(green,[(.489,1.69,-.534),(.499,1.466,-1.112)],.092,8,'paint')
    pipe(chrome,[(.503,.636,-1.062),(.491,1.442,-1.103)],.034,10,'alloy')
    pipe(deep,[(.504,.912,-1.079),(.492,1.409,-1.101)],.061)
    pipe(black,[(.481,.977,-1.061),(.595,1.303,-.977),(.532,1.629,-.742)],.019)
    K.two=False
    pipe(steel,[(0,1.568,-.849),(0,1.186,-1.306)],.047,10)
    pipe(deep,[(0,1.52,-.903),(0,1.268,-1.206)],.07,10)
    pipe(black,[(0,.816,-.849),(0,.816,-1.067)],.139,16)
    pipe(yellow,[(0,.816,-1.06),(0,.816,-1.13)],.057,12)
    pipe(steel,[(0,.501,-1.45),(0,.648,-1.45)],.046,10)


def rear_lights():
    # Left fender, mirrored by guards(). Keep the lens above the curved
    # extension so the inner dual doesn't obscure the bottom of the light.
    rings=[]
    for z,base,rise,w in [(-.784,2.099,.213,1.152),(-.761,2.082,.24,1.169),
                          (-.634,2.073,.27,1.193),(-.392,2.105,.246,1.196),
                          (-.19,2.118,.188,1.185),(-.099,2.121,.109,1.143),(.15,2.104,.097,1.108)]:
        rim=[(.508,0),(.516,.64),(.563,.78),(.682,.961),(.825,1),(w-.134,.928),
             (w-.057,.766),(w-.011,.483),(w,.119),(w-.024,0)]
        rings.append([(x,base+h*rise,z) for x,h in rim])
    K.loft('paint',rings,col=green,soft=47)
    rings=[]
    for z,yt,yb,w in [(-.966,1.922,1.85,1.387),(-.944,1.951,1.831,1.418),
                      (-.784,2.114,1.842,1.463),(-.67,2.18,1.88,1.47),
                      (-.5,2.222,1.984,1.471),(-.254,2.234,2.083,1.465),
                      (-.069,2.223,2.101,1.445),(.181,2.194,2.088,1.431),(.353,2.132,2.042,1.413)]:
        high=min(yt,max(2.099,yb+.063))
        rings.append([(.506,yb+.014,z),(.506,high-.021,z),(.529,high,z),(1.05,high,z),
                      (1.15,yt-.012,z),(w-.094,yt,z),(w-.039,yt-.009,z),(w,yt-.049,z),
                      (w-.018,yb+.016,z),(w-.065,yb,z),(.537,yb,z)])
    K.loft('trim',rings,col=0x3e4244,soft=52)
    # Recessed stop/tail light guide and a separate, unlit amber insert.
    def lens(c,poly,depth,mat='trim',scale=1):
        K.plate(mat,[(-x*scale,y*scale) for x,y in poly],(.946,2.168,-.768),
                -X,Y,depth,.0015,c,back=True)
    rim=[(-.151,.039),(-.135,.059),(-.088,.058),(0,.05),(.094,.058),(.139,.059),
         (.151,.038),(.097,-.051),(.079,-.061),(-.078,-.061),(-.095,-.05)]
    lens(coal,rim,.027)
    lens(0x550810,rim,.032,scale=.932)
    lens(0xb7161d,rim,.035,scale=.87)
    lens(0xb00811,[(-.126,.033),(-.101,.027),(-.075,-.004),(.074,-.004),(.105,.028),
                   (.126,.033),(.083,-.039),(.07,-.045),(-.07,-.045),(-.083,-.039)],.038,'taillamp')
    lens(0xf22a25,[(-.119,.019),(-.112,.018),(-.076,-.026),(.076,-.026),(.112,.018),
                   (.119,.019),(.078,-.036),(-.078,-.036)],.04,'taillamp')
    lens(0x763319,[(-.12,.043),(-.069,.041),(0,.035),(.07,.041),(.12,.043),
                   (.078,.004),(-.078,.004)],.038)
    for i in range(-4,5):
        box(0xe37d24,(.946+i*.02,2.19,-.806),(.016,.023,.006),.001)

    # External hitch switches on the sloped lower panel.
    tilt=rot('x',44)
    pad=V3(.948,1.989,-.923)
    box(coal,pad,(.321,.108,.039),.012,rot=tilt)
    for i,c in enumerate([steel,steel,yellow]):
        box(c,pad+tilt@V3((i-1)*.088,0,-.024),(.062,.054,.017),.006,rot=tilt)

    # Outrigger carries the reflector tape and amber tip. The rear work
    # lamp on its short post above this arm remains on the headlamp circuit.
    arm=[(.856,2.282),(.883,2.434),(.89,2.457),(.92,2.475),(1.26,2.481),(1.674,2.461),
         (1.944,2.421),(1.935,2.339),(1.66,2.379),(1.26,2.399),(.956,2.396),(.93,2.26)]
    K.plate('trim',[(-x,y) for x,y in arm],(0,0,-.368),-X,Y,.078,.008,black,back=True)
    for x,y,c,a in [(1.402,2.433,0xffb439,-3),(1.657,2.418,red,-7)]:
        box(c,(x,y,-.449),(.236,.049,.008),.002,rot=rot('z',a))
    tip=[(-.155,.057),(.102,.039),(.15,.018),(.132,-.039),(.059,-.073),(-.128,-.035)]
    K.plate('trim',tip,(1.944,2.39,-.479),X,Y,.144,.009,coal,back=True)
    for s in (-1,1):
        K.plate('trim',[(s*x*.81,y*.72) for x,y in tip],(1.944,2.39,-.407+s*.069),
                s*X,Y,.011,.003,0xb74a0e,back=True)
        for i in range(6):
            box(amber,(1.866+i*.032,2.402-i*.005,-.407+s*.081),(.024,.035,.006),.002)


def guards():
    # Front mudguards steer with the axle. Rear extensions sit over the inner duals.
    K.node='guard'
    a=np.linspace(.997,2.684,26)
    outline=[(np.cos(t)*r,np.sin(t)*r) for r,angles in [(.91,a),(.857,a[::-1])] for t in angles]
    side(black,outline,.297,.6,.012)
    for x in (-.286,.286):
        pipe(coal,[(x,.904*np.sin(t),.904*np.cos(t)) for t in a],.019,6,fil=0)
    pipe(steel,[(-.275,0,0),(-.352,.375,-.15),(-.295,.79,-.31)],.035)
    K.node='body'
    K.two=True
    a=np.linspace(.626,1.753,21)
    outline=[(.013+np.cos(t)*r,1+np.sin(t)*r)
             for r,angles in [(1.198,a),(1.102,a[::-1])] for t in angles]
    side(green,outline,1.362,.656,.022,'paint')
    side(black,outline,1.438,.091,.015)
    rear_lights()
    K.two=False
    box(green,(0,1.941,-.566),(1.28,.484,.382),.062,'paint')
    for size,c,z in [(1,red,-.791),(.764,0xff671b,-.813)]:
        K.plate('trim',[(size*x,size*y) for x,y in [(-.254,-.146),(.254,-.146),(0,.278)]],
                (0,1.926,z),-X,Y,.022,.005,c,back=True)


def cab():
    # Wraparound cab with narrow front posts, a raised sill over each mudguard
    # and one complete moving glass door. The door origin is on its back post.
    box(deep,(0,1.723,.821),(1.78,.353,1.656),.067)
    box(black,(0,1.936,.826),(1.849,.133,1.628),.041)
    K.two=True
    side(black,[(-.026,2.269),(.575,2.258),(.856,2.13),(1.066,1.971),(-.026,1.952)],.889,.179)
    K.two=False
    box(0x574e42,(0,2.015,.708),(1.489,.226,1.518),.05)
    box(black,(0,2.147,.715),(1.4,.061,1.459),.029)
    box(black,(0,2.2,-.096),(1.602,.505,.14),.052)
    box(black,(0,2.098,1.525),(1.593,.375,.146),.055)
    K.two=True
    pipe(black,[(.888,2.012,-.032),(.904,3.46,-.082)],.071,10,flat=(1,1.26,4))
    pipe(black,[(.832,1.93,1.549),(.862,3.46,1.509)],.058,10,flat=(1,1.1,4))
    K.two=False
    K.alpha=.235
    K.quad('glass',(-.838,1.95,1.55),(.838,1.95,1.55),(.86,3.45,1.509),
           (-.86,3.45,1.509),col=0x647e8d,both=True)
    K.quad('glass',(-.881,2.279,-.057),(.881,2.279,-.057),(.89,3.442,-.079),
           (-.89,3.442,-.079),col=0x688a94,both=True)
    K.alpha=1
    pipe(black,[(-.801,3.387,1.536),(-.515,3.248,1.541),(-.364,2.968,1.551)],.014)
    pipe(rubber,[(-.649,3.128,1.564),(-.085,2.832,1.568)],.014)
    pipe(black,[(.032,3.386,-.108),(.24,3.239,-.109),(.423,2.817,-.105)],.016)
    pipe(rubber,[(.246,2.602,-.119),(.625,3.047,-.119)],.018)
    for s in [1,-1]:
        K.sg=s
        if s==1:
            K.node='door'
        outline=[(-.028,2.283),(.575,2.278),(.856,2.146),(1.066,1.992),(1.493,1.992),
                 (1.498,3.389),(.096,3.381),(-.033,3.219)]
        # Open edges stay glazed even when the door swings out.
        K.alpha=.243
        side(0x5a838d,outline,.898,.012,0,'glass')
        K.alpha=1
        pipe(black,[(.896,y,z) for z,y in outline+[outline[0]]],.035,fil=.037)
        pipe(black,[(.923,2.339,.322),(.954,2.351,.535),(.94,2.152,.768)],.032)
        if s==1:
            box(black,(.937,2.322,1.315),(.073,.193,.232),.024)
            pipe(steel,[(.951,2.402,1.326),(.996,2.38,1.332),(.994,2.247,1.332),
                        (.947,2.238,1.329)],.018,fil=.02)
            pipe(black,[(.874,2.328,.74),(.794,2.287,.86),(.794,2.258,1.196),
                        (.874,2.335,1.311)],.024)
            for y in (2.44,3.18):
                pipe(steel,[(.918,y,-.032),(.918,y+.089,-.032)],.035)
        K.node='body'
    K.sg=1

    # Low roof, black undercut and four swept corner pods with work lights.
    box(black,(0,3.406,.723),(1.961,.136,1.885),.065,seg=2)
    box(green,(0,3.496,.735),(2.039,.141,1.951),.069,'paint',seg=2)
    box(green,(0,3.549,.664),(1.805,.072,1.629),.034,'paint')
    for x in [-.635,-.343,.343,.635]:
        box(green,(x,3.585,.718),(.059,.023,1.243),.011,'paint')
    box(black,(0,3.52,1.571),(.468,.084,.326),.041)
    K.lathe('trim',[(0,0),(.172,0),(.163,.065),(.111,.104),(0,.11)],(0,3.553,1.524),Y,20,green)
    K.lathe('trim',[(0,0),(.146,0),(.143,.021),(.11,.063),(0,.076)],(0,3.593,1.524),Y,20,yellow)
    pipe(rubber,[(-.645,3.514,-.133),(-.65,3.873,-.142)],.009,5)
    K.two=True
    for z,sgn in [(1.501,1),(-.068,-1)]:
        box(green,(.898,3.467,z),(.325,.217,.499),.057,'paint')
        box(black,(.866,3.437,z+sgn*.221),(.314,.131,.108),.039)
        box(white,(.866,3.448,z+sgn*.278),(.215,.074,.027),.012,'headlamp')
        box(black,(1.053,3.441,z),(.059,.144,.329),.028)
        box(white,(1.084,3.437,z),(.021,.075,.209),.01,'headlamp')
    # Fold-out mirrors and work lamps up each windscreen pillar.
    pipe(black,[(.862,3.266,1.533),(1.032,3.28,1.576),(1.554,3.282,1.559)],.042)
    pipe(steel,[(1.144,3.276,1.561),(1.584,3.276,1.56)],.026)
    box(black,(1.567,3.111,1.565),(.237,.405,.107),.052,rot=rot('y',-16))
    box(0x8e9caa,(1.583,3.116,1.511),(.197,.353,.019),.009,'chrome',rot=rot('y',-16))
    box(green,(1.567,3.313,1.565),(.239,.069,.111),.026,'paint',rot=rot('y',-16))
    pipe(black,[(.824,2.257,1.56),(.954,2.362,1.611),(.954,2.779,1.588)],.029)
    for y in (2.39,2.655):
        box(black,(.963,y,1.668),(.189,.191,.176),.049)
        box(white,(.966,y,1.758),(.13,.127,.027),.013,'headlamp')
    # Rear work lamps mounted above the width markers.
    pipe(black,[(1.019,2.394,-.424),(1.019,2.514,-.424)],.029)
    box(black,(1.019,2.538,-.424),(.169,.154,.134),.043,rot=rot('x',-22))
    box(white,(1.019,2.514,-.49),(.121,.092,.022),.01,'headlamp',rot=rot('x',-22))
    K.two=False


def interior():
    brown, tan = 0x765944, 0x9a8063
    box(black,(0,2.244,.553),(.49,.171,.434),.049)
    box(brown,(0,2.332,.593),(.555,.132,.491),.052)
    box(brown,(0,2.722,.221),(.541,.736,.146),.071,rot=rot('x',-9))
    box(tan,(0,2.718,.296),(.35,.605,.081),.039,rot=rot('x',-9))
    box(brown,(0,3.126,.149),(.399,.191,.127),.055)
    K.two=True
    box(brown,(.214,2.704,.303),(.119,.528,.179),.054,rot=rot('x',-9))
    box(tan,(.214,2.382,.545),(.111,.092,.442),.042)
    K.two=False
    # Passenger perch, armrest and command console.
    box(black,(.502,2.218,.584),(.266,.185,.335),.037)
    box(tan,(.496,2.346,.614),(.389,.118,.556),.051)
    box(tan,(.52,2.569,.312),(.349,.401,.098),.045)
    box(black,(-.446,2.396,.753),(.302,.317,.736),.07)
    box(brown,(-.421,2.558,.567),(.237,.116,.422),.052)
    box(coal,(-.453,2.589,.976),(.343,.154,.426),.048,rot=rot('x',-9))
    for i,c in enumerate([yellow,0x275eac,green,red]):
        box(c,(-.54+i*.047,2.694,1.064),(.034,.056,.092),.014)
    pipe(black,[(-.396,2.608,.866),(-.391,2.731,.88)],.026)
    box(black,(-.397,2.753,.869),(.079,.085,.122),.035)
    box(amber,(-.399,2.767,.806),(.049,.037,.011),.005)
    pipe(black,[(-.533,2.573,1.076),(-.511,2.749,1.197),(-.49,2.828,1.19)],.028)
    # The game mounts the live display on this arm.
    box(black,(-.465,2.822,1.166),(.303,.209,.049),.021,
        rot=rot('y',-31)@rot('x',16))
    box(black,(0,2.373,1.308),(.28,.47,.217),.059,rot=rot('x',-16))
    box(coal,(0,2.579,1.224),(.275,.206,.179),.054,rot=rot('x',-16))
    axis=unit(V3(0,.497,-.868))
    centre=V3(*pivots['steer'])
    pipe(black,[centre-.272*axis,centre],.043)
    K.node='steer'
    t=np.linspace(0,2*np.pi,11)
    K.lathe('trim',np.c_[.178+.016*np.cos(t),.016*np.sin(t)],centre,axis,42,rubber)
    for a in np.radians([13,167,270]):
        pipe(black,[centre,centre+.177*(X*np.cos(a)+np.cross(X,axis)*np.sin(a))],.015)
    K.lathe('trim',[(0,-.044),(.062,-.026),(.055,.031),(0,.035)],centre,axis,18,coal)
    badge(centre+.036*axis,-X,np.cross(axis,-X),.078)
    K.node='body'


def wheel(front):
    # One mesh per size. The loader mirrors the rims and reuses the geometry
    # across both duals. All offsets here are measured from the local hub.
    K.node='front' if front else 'rear'
    radius, half, rim = (.78,.239,.449) if front else (1,.276,.562)
    centre=V3(0,0,0)
    def turn(c, profile, n=36):
        K.lathe('trim',profile,centre,X,n,c)

    tyre=0x242323
    turn(tyre,[(rim,-half+.012),(rim+.035,-half-.008),(.79*radius,-half-.015),
        (radius-.108,-half+.014),(radius-.064,-half+.043),(radius-.056,-half+.125),
        (radius-.056,half-.125),(radius-.064,half-.043),(radius-.108,half-.014),
        (.79*radius,half+.015),(rim+.035,half+.008),(rim,half-.012)],44)
    for r in (rim+.033,rim+.071):
        turn(0x302d28,[(r-.006,half+.006),(r,half+.018),(r+.006,half+.008)])
    # Each tread bar sweeps across the crown and turns down over its shoulder.
    count=36 if front else 40
    for i in range(count):
        sign=(-1)**i
        a=i*np.pi*2/count
        up=Y*np.cos(a)+Z*np.sin(a)
        along=np.cross(X,up)
        sections=[]
        for x,u,h in [(-.035,.073,.003),(.34,.045,.002),(.86,-.093,.025),
                      (1,-.133,.093),(1.036,-.134,.179)]:
            section=[sign*x*half*X+(u+dz)*along+(radius-h+dy)*up
                     for dz,dy in [(-.049,-.074),(-.036,-.006),(-.027,0),(.035,0),(.052,-.073)]]
            sections.append(section)
        K.loft('trim',sections,col=0x302d2a,soft=44)

    # Dished rims with a return lip, perimeter clips and ten hexagonal lug nuts.
    d=half-.024
    turn(yellow,[(0,-d+.023),(rim,-d+.023),(rim+.014,-d+.008),
                 (rim+.016,d),(rim+.009,d+.016),(rim-.014,d+.016),
                 (rim-.044,d-.039),(rim-.053,d-.142),(rim-.086,d-.16),
                 (.59*rim,d-.16),(.52*rim,d-.128),(0,d-.128)],40)
    turn(gold,[(rim-.042,d-.039),(rim-.033,d-.035),(rim-.034,d-.027)],40)
    if front:
        turn(yellow,[(.105,d-.123),(.218,d-.137),(.199,d-.09),(.151,d-.072),(.108,d-.068)])
        turn(0x885b0c,[(.109,d-.066),(.097,d-.127),(0,d-.128)],24)
        # Cover the dark inner hub but leave the centre recessed.
        turn(gold,[(0,d-.113),(.091,d-.118),(.089,d-.099),(0,d-.093)],24)
    else:
        turn(yellow,[(.131,.095),(.312,.096),(.34,.079),(.34,d-.013),
                     (.304,d+.032),(.161,d+.032),(.146,d+.021),(.146,.095)])
        turn(0x845918,[(.142,d+.011),(.136,.124),(0,.12)],28)
        for i in range(6):
            a=i*np.pi/3
            box(yellow,(.169,.334*np.cos(a),.334*np.sin(a)),(.159,.086,.124),
                .013,rot=rot('x',i*60))
    for i in range(10):
        a=i*np.pi/5
        for r,h,c in [(.171 if front else .24,d-.071 if front else d+.032,steel),
                      (rim-.058,d-.075,0x9d8c68)]:
            axis=Y*np.cos(a)+Z*np.sin(a)
            K.lathe('trim',[(.024,h-.034),(.024,h+.005),(.018,h+.016),(0,h+.016)],
                    r*axis,X,6,c)
            if r>.3:
                box(yellow,(h-.045,r*np.cos(a),r*np.sin(a)),(.079,.069,.066),
                    .004,rot=rot('x',i*36))
    turn(deep,[(0,-.403),(.154,-.403),(.174,-d+.055),(0,-d+.055)],18)
    K.node='body'


def material(roughness,metal=0,**opts):
    return {'pbrMetallicRoughness':{'roughnessFactor':roughness,'metallicFactor':metal},**opts}


def bake(path):
    parts={}
    for (node,mat),pieces in K.m.items():
        pivot=np.array(pivots.get(node,(0,0,0)))
        parts.setdefault(node,(pivot,{}))[1][mat]=glb.weld(pieces)
    def solids(node):
        return [(v,f) for m,(v,_,_,_,f) in parts[node][1].items() if m!='glass']
    # Shade fixed panels with all the running gear present. Exclude the weights
    # from the nose bake because they can be removed to carry the tank.
    local={'front':solids('front'),'rear':solids('rear'),'guard':solids('guard')}
    body=solids('body')+solids('door')+solids('steer')
    for s in (-1,1):
        for name,x in [('rear',1.07),('rear',1.78),('front',1.05),('front',1.65),('guard',1.05)]:
            shift=(s*x,1,0) if name=='rear' else (s*x,.78,3.1)
            body.extend((v*[s,1,1]+shift,f) for v,f in local[name])
    totals={}
    for node,(_,materials) in parts.items():
        totals[node]=sum(len(a[4]) for a in materials.values())
        for mat,(v,n,c,_,f) in materials.items():
            if mat in ('glass','headlamp','taillamp'): continue
            # Dry earth on the raised bars and the bottoms of the sidewalls.
            if node in ('front','rear'):
                x,y,z=v.T
                r=np.hypot(y,z)/(.78 if node=='front' else 1)
                noise=np.sin(115*x+39*y)*np.cos(113*z)+.68*np.sin(45*z-92*y)
                dirt=(.183+.179*noise)*np.clip((r-.735)*4,0,1)
                c[:,:3]+=dirt[:,None]*(lin(0x87775f)-c[:,:3])
            ao=light.ao(v,n,local.get(node,body),n=48,reach=.51 if node in local else 1.0,
                        ground=0 if node in local else .2)
            c[:,:3]*=(.24+.76*ao[:,None])
    print('Triangles:',totals,'total',sum(totals.values())+3*(totals['front']+totals['rear'])+totals['guard'])
    glb.save(path,parts,{'paint':material(.32),'trim':material(.61),'alloy':material(.31,.6),
                         'glass':material(.14,.12,alphaMode='BLEND'),'chrome':material(.14,1),
                         'headlamp':material(.3),'taillamp':material(.28)})


if __name__=='__main__':
    bonnet()
    frame()
    hitch()
    guards()
    cab()
    interior()
    wheel(True)
    wheel(False)
    bake(sys.argv[1])
