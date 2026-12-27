"""Rebuild the yard's Polaris Ranger in metres, +X driver side, +Z forward."""
from pathlib import Path
import sys

import numpy as np
from matplotlib.font_manager import FontProperties
from matplotlib.textpath import TextPath
from shapely.geometry import Polygon
from shapely.affinity import scale, translate, skew

from scan import Finish

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'tools/ute'))
import glb
import light
from lib import Kit, V3, lin, rot, region, unit

K = Kit()
scan = Finish(ROOT/'buggy-v2.glb')
rubber, black, graphite, steel, silver = 0x191a19, 0x252728, 0x434444, 0x676967, 0xc4c6c0
earth, paint, orange, red = 0x876d53, 0x51554b, 0xe37324, 0xa7201c
X, Y, Z = V3(1,0,0), V3(0,1,0), V3(0,0,1)
steer = V3(.35,1.11,1.189)


def box(c, p, size, r=.004, mat='trim', **opts):
    K.box(mat, p, size, r, c, **opts)


def tube(c, pts, r=.02, n=8, mat='trim', **opts):
    K.tube(mat, pts, r, n, c, **opts)


def side(c, zy, x, thickness=.02, bevel=.003, mat='trim'):
    # The points trace the outline in a side elevation of the scan.
    K.plate(mat, [(y,z) for z,y in zy], (x-thickness,0,0), Y,Z, thickness, bevel, c, back=True)


def letters(text, origin, right, height, width, colour, italic=False):
    # Raised lettering on the grille, tailgate and guards.
    path = TextPath((0,0), text, prop=FontProperties(family='DejaVu Sans',weight='bold'))
    glyphs = Polygon()
    for contour in path.to_polygons():
        glyphs = glyphs.symmetric_difference(Polygon(contour).simplify(.012))
    if italic:
        glyphs = skew(glyphs, xs=15, origin=(0,0))
    a,b,c,d = glyphs.bounds
    glyphs = scale(translate(glyphs,-(a+c)/2,-(b+d)/2),width/(c-a),height/(d-b),origin=(0,0))
    for letter in glyphs.geoms:
        K.plate('trim',letter,origin,right,Y,.002,0,colour,side=False)


def skin(outline, position, colour, step=.024):
    """Fit a dense outer panel over its structural backing using scan colours."""
    poly = Polygon(outline)
    a,b,c,d = poly.bounds
    uv, faces = region(None, poly, np.arange(a+step,c,step),np.arange(b+step,d,step))
    pos = position(*uv.T)
    du = position(*(uv+[.0001,0]).T)-pos
    dv = position(*(uv+[0,.0001]).T)-pos
    normals = unit(np.cross(dv,du))
    source = pos.copy()
    source[:,0] *= K.sg
    colours = scan.colour(source,lin(colour))
    K.add('paint',pos,faces,normals,colours)


def doors():
    # Both doors hinge behind the occupants. Keep continuous returns around
    # each cut-out, including the diagonal step over the sill.
    outline = [(.665,1.054),(.726,.724),(1.033,.337),(1.459,.337),
               (1.553,1.074),(.954,1.077),(.823,1.209),(.642,1.216)]
    for s in (1,-1):
        K.sg = s
        K.node = 'door_F*'
        side(black, outline,.752,.089,.009)
        def door(z,y):
            bulge = .009+.014*np.sin(np.pi*(y-.32)/.95)
            crease = np.clip((y-.375-(1.49-z)*.45)*12,0,1)
            return np.c_[.749+bulge+.009*crease,y,z]
        inner = Polygon(outline).buffer(-.014,join_style=2)
        skin(list(inner.exterior.coords)[:-1],door,0x635c53)
        tube(black,[(.735,1.212,.645),(.735,1.205,.819),(.735,1.076,.953),(.735,1.074,1.548)],.018)
        tube(steel,[(.761,.376,1.438),(.775,.562,1.062),(.776,.746,.751)],.005)
        # Push button and recessed latch, inner pull, lower kick plate.
        box(rubber,(.78,1.002,1.413),(.026,.077,.162),.011)
        box(steel,(.796,1.016,1.414),(.027,.025,.115),.009)
        box(black,(.663,.775,1.114),(.038,.27,.54),.017)
        tube(graphite,[(.66,.906,1.04),(.609,.858,1.081),(.609,.858,1.269),(.66,.9,1.31)],.018)
        for z in [1.104,1.196,1.288,1.38]:
            box(earth,(.764,.378,z),(.012,.044,.053),.003,rot=rot('x',-22))
        for y,z in [(.789,.704),(1.001,.66)]:
            box(black,(.772,y,z+.023),(.032,.048,.092))
            tube(steel,[(.777,y-.039,z),(.777,y+.039,z)],.017)
        K.node='body'
        # Forward jamb, rear quarter and continuous sill. No triangles remain
        # behind the moving door when it swings open or gets torn off.
        side(graphite,[(.447,.308),(.714,.31),(1.031,.325),(.712,.716),
                       (.65,1.045),(.49,1.047),(.453,.855)],.741,.154,.008)
        side(paint,[(1.457,.325),(1.533,.329),(1.592,.711),(1.74,.86),
                    (1.745,1.069),(1.55,1.075)],.747,.131,.007)
        tube(rubber,[(.711,.315,1.462),(.711,1.06,1.555)],.014)
        box(black,(.677,.277,1.004),(.142,.102,1.018),.013)
        tube(steel,[(.72,.266,.526),(.792,.266,.65),(.792,.266,1.46),(.68,.266,1.523)],.026)
        for z in np.linspace(.743,1.391,8):
            box(graphite,(.736,.308,z),(.117,.014,.036),.004)
        if s<0:
            K.lathe('trim',[(0,0),(.075,0),(.069,.02),(0,.02)],(.741,.566,.609),X,24,black)
        K.sg=1


def cab():
    box(black,(0,.33,.995),(1.36,.176,1.04),.047)
    box(graphite,(0,.555,.795),(1.22,.362,.527),.05)
    box(black,(0,.814,.495),(1.37,.512,.07),.025)
    box(black,(0,.74,1.543),(1.403,.664,.075),.02)
    box(graphite,(0,1.002,1.466),(1.373,.198,.273),.046)
    box(rubber,(0,1.106,1.487),(1.29,.034,.253),.014)
    box(black,(0,1.017,1.32),(.294,.142,.04),.014)
    for x in np.linspace(-.083,.083,5):
        box(steel,(x,.998,1.295),(.023,.053,.018))
    # Instrument binnacle, shifter, glovebox and grab rail.
    box(black,(.35,1.1,1.404),(.322,.152,.174),.035)
    box(0x696f6b,(.35,1.105,1.314),(.194,.081,.012))
    box(0x262820,(.35,1.11,1.306),(.165,.052,.006))
    for x in np.linspace(.3,.4,8):
        box(0xca9c55,(x,1.115,1.302),(.006,.013,.003),0)
    tube(black,[(.098,1.052,1.336),(.081,1.112,1.227)],.012)
    box(graphite,(.081,1.119,1.231),(.036,.059,.042),.014)
    box(black,(-.39,.986,1.327),(.386,.131,.026),.012)
    box(graphite,(-.39,.988,1.312),(.359,.112,.014),.006)
    box(black,(-.39,1.022,1.3),(.101,.027,.022),.007)
    tube(black,[(-.596,.931,1.364),(-.596,.931,1.249),(-.196,.931,1.249),
                (-.196,.931,1.364)],.016)
    K.two=True
    # High bolsters, paired head restraints and seat belts.
    box(black,(.337,.755,.849),(.574,.149,.495),.058)
    box(0x514d43,(.337,.82,.845),(.38,.046,.422),.02)
    box(black,(.337,1.033,.632),(.55,.535,.136),.063,rot=rot('x',-11))
    box(0x494840,(.337,1.064,.697),(.357,.406,.079),.032,rot=rot('x',-11))
    for x in [.111,.566]:
        box(graphite,(x,1.03,.693),(.104,.45,.145),.046,rot=rot('x',-11))
        box(black,(x,.814,.85),(.11,.088,.412),.032)
    box(black,(.337,1.364,.565),(.29,.193,.109),.044,rot=rot('x',-8))
    box(red,(.064,.855,.793),(.034,.04,.067))
    tube(rubber,[(.68,1.345,.527),(.589,1.301,.649),(.595,.812,.777)],1,flat=(.022,.006,5),up=X)
    box(black,(.675,1.345,.528),(.091,.072,.081),.018)
    # Formed roof and tubing follow the original roof line and rear X brace.
    tube(black,[(.7,.999,.529),(.686,1.793,.526),(.64,1.793,1.274),
                (.656,1.068,1.673),(.684,.946,1.691)],.039,12,fil=.085)
    tube(black,[(.673,1.663,.52),(-.66,1.057,.52)],.024,10)
    tube(black,[(.696,1.092,1.636),(.825,1.204,1.64),(.85,1.28,1.604)],.018)
    box(black,(.863,1.304,1.604),(.137,.196,.068),.031,rot=rot('y',-14))
    box(0x87949b,(.872,1.305,1.57),(.113,.166,.008),.003,'chrome',rot=rot('y',-14))
    K.two=False
    for y,z in [(1.077,.52),(1.769,.529),(1.753,1.27)]:
        tube(black,[(-.681,y,z),(.681,y,z)],.03,10)
    box(black,(0,1.815,.915),(1.535,.066,1.062),.031)
    box(graphite,(0,1.852,.93),(1.42,.034,.895),.016)
    for x in np.linspace(-.58,.58,7):
        box(black,(x,1.874,.895),(.057,.018,.721),.009)
    # Clear screen and rubber gasket, sloping back from the dash.
    K.alpha=.22
    K.quad('glass',(-.65,1.08,1.68),(.65,1.08,1.68),(.64,1.76,1.306),(-.64,1.76,1.306),
           col=0x536673,both=True)
    K.alpha=1
    tube(black,[(-.647,1.09,1.675),(.647,1.09,1.675)],.018)
    tube(rubber,[(0,1.759,1.346),(.034,1.557,1.456),(.362,1.303,1.596)],.009)
    tube(black,[(.319,1.179,1.657),(.471,1.593,1.43)],.01)
    # Column axis is shared with the ute in the loader.
    axis = unit(V3(0,.4191,-.908))
    tube(black,[steer-.26*axis,steer],.041)
    K.node='steer'
    for angle in [0,180,270]:
        a = np.radians(angle)
        tube(black,[steer,steer+.191*(X*np.cos(a)+np.cross(X,axis)*np.sin(a))],.018)
    t = np.linspace(0,2*np.pi,11)
    K.lathe('trim',np.c_[.19+.016*np.cos(t),.016*np.sin(t)],steer,axis,40,black)
    K.lathe('trim',[(0,-.04),(.061,-.02),(.059,.027),(0,.035)],steer,axis,12,graphite)
    K.node='body'



def tray():
    # Ribbed load floor, moulded sides and stake pockets.
    box(black,(0,.856,-.024),(1.293,.054,.909),.013)
    box(graphite,(0,.966,.424),(1.436,.29,.067),.013)
    for x in np.linspace(-.589,.589,17):
        box(0x393736,(x,.887,-.028),(.039,.024,.771),.007)
    rail = [(-.514,.813),(-.256,.856),(.139,.86),(.317,.75),(.452,.75),
            (.451,1.11),(-.484,1.11),(-.52,1.056)]
    K.two=True
    side(black,rail,.736,.128,.014)
    box(graphite,(.68,1.103,-.023),(.148,.042,.967),.013)
    for z in [-.298,0,.291]:
        side(rubber,[(z-.058,1.092),(z-.043,1.053),(z+.043,1.053),(z+.058,1.092)],.756,.018)
        K.lathe('trim',[(0,0),(.028,0),(.029,.001),(0,.001)],(.674,1.124,z),Y,10,rubber)
    side(graphite,[(-.515,.85),(-.365,.996),(-.436,1.068),(-.505,1.069)],.75,.026)
    side(black,[(-.493,.862),(-.357,1.005),(.442,1.005),(.442,.892),(-.368,.89)],.751,.018)
    side(orange,[(.306,.968),(.429,.968),(.429,.984),(.319,.984)],.754,.004,0)
    side(red,[(-.49,.954),(-.466,.966),(-.466,1.04),(-.49,1.04)],.753,.013)
    # Vertical lamps on the end posts.
    box(black,(.697,.969,-.498),(.112,.282,.086),.024)
    box(0xc12618,(.697,1.005,-.54),(.084,.161,.034),.013,'taillamp')
    box(0xff6250,(.698,1.065,-.555),(.061,.012,.009))
    box(0xddd6c0,(.697,.897,-.537),(.083,.045,.034),.009)
    box(black,(.505,.844,-.522),(.159,.043,.061),.01)
    K.two=False
    box(graphite,(0,.971,-.471),(1.269,.295,.084),.018)
    box(black,(0,1.106,-.476),(1.266,.031,.101),.008)
    # Use the scanned tailgate's grain under the recessed stripe.
    skin([(-.619,.844),(.619,.844),(.619,1.084),(-.619,1.084)],
         lambda x,y:np.c_[x,y,0*y-.515],0x3a3b39,.03)
    # The profile below the handle follows the stepped recess on the scan.
    outline = [(-.608,.935),(-.412,.935),(-.344,.981),(.344,.981),
               (.412,.935),(.608,.935),(.608,1.074),(-.608,1.074)]
    K.plate('trim',outline,(0,0,-.505),-X,Y,.018,.005,black)
    box(rubber,(0,1.031,-.525),(.192,.086,.022),.01)
    box(steel,(0,1.054,-.542),(.17,.031,.026),.007)
    for s in [-1,1]:
        K.sg=s
        skin([(-.342,1.017),(.432,1.017),(.432,1.08),(-.406,1.08)],
             lambda z,y:np.c_[0*y+.744,y,z],0x67645d)
        skin([(-.346,.88),(.148,.88),(.327,.782),(.431,.782),(.431,.888),(-.343,.888)],
             lambda z,y:np.c_[0*y+.739,y,z],graphite)
        box(orange,(.346,1.022,-.526),(.454,.015,.008),.002)
        # Explicit orientation for readable lettering on both sides.
        K.sg=1
        letters('RANGER',(s*.751,.949,-.012),-s*Z,.049,.444,0xc6c0af,True)
    letters('POLARIS',(0,.9,-.518),-X,.073,.72,0xc5c2b6)


def headlamp():
    # Local coordinates on the swept front corner, measured from the grille.
    # The same three optical elements sit behind a continuous lens on each side.
    u=unit(X-.27*Z)
    normal=np.cross(u,Y)
    base=V3(.336,.93,2.294)
    def face(shape, depth, colour, mat='trim', bevel=0, thickness=.003):
        origin=base+(depth-thickness)*normal
        K.plate(mat,shape,origin,u,Y,thickness,bevel,colour,back=thickness>.02)

    surround=Polygon([(0,.077),(.358,.084),(.396,.055),(.389,-.029),
                      (.276,-.091),(.052,-.061),(.018,-.033)])
    inset=lambda n:surround.buffer(-n,join_style=2)
    face(surround,.017,0x272829,bevel=.009,thickness=.101)
    face(inset(.012),.019,0x747875,'alloy')
    face(inset(.017),.021,0x10151a)
    # Faceted low and high beam reflectors. A narrow dark gap separates them.
    for x,y,w,h in [(.095,.001,.086,.061),(.197,-.003,.094,.074),(.296,-.002,.08,.072)]:
        shell=Polygon([(x-w*.53,y+h*.48),(x+w*.55,y+h*.48),(x+w*.4,y-h*.45),
                       (x,y-h*.57),(x-w*.41,y-h*.43)])
        face(shell,.025,0xa2a6a5,'alloy',.003,.005)
        face(shell.buffer(-.006,join_style=2),.026,0x373d42)
        for j in range(3):
            dx=x+(j-1)*w*.218
            face([(dx-.007,y+.014),(dx+.007,y+.014),(dx+.005,y-.012),
                  (dx-.005,y-.012)],.028,0xe5e6d9,'headlamp')
    # Upper light guide returns around the outside edge.
    face([(.027,.055),(.351,.062),(.372,.045),(.369,-.016),(.288,-.062),
          (.302,-.041),(.352,-.009),(.353,.034),(.342,.043),(.033,.037)],
         .031,0xe9eff2,'headlamp')
    K.alpha=.16
    face(inset(.014),.036,0x9aaab4,'glass',.004,.014)
    K.alpha=1


def bonnet():
    # Main moulding narrows from the base of the windscreen to the grille.
    rings=[]
    for z,w,h in [(1.553,.749,1.087),(1.702,.75,1.116),(2.096,.747,1.059),(2.287,.681,1.017)]:
        top = [(-w,.871),(-w,h-.073),(-w+.062,h-.022),(-.38,h-.006),(-.346,h)]
        sweep=.27 if z>2.2 else 0
        rings.append([(x,y,z-sweep*max(0,abs(x)-.336))
                      for x,y in top+[(-x,y) for x,y in top[::-1]]])
    K.loft('trim',rings,col=paint,soft=28)
    def hood(x,z):
        return np.c_[x,1.126-.144*(z-1.702)+.018*(1-(x/.37)**2),z]
    skin([(-.395,1.666),(.395,1.666),(.32,2.283),(-.32,2.283)],hood,0x676656)
    # Close the four edges of the slightly crowned bonnet back into the nose.
    for s in [-1,1]:
        K.sg=s
        for edge in [hood(np.linspace(0,.32,16),np.full(16,2.283)),
                     hood(np.linspace(0,.395,16),np.full(16,1.666))[::-1],
                     hood(np.linspace(.32,.395,16),np.linspace(2.283,1.666,16))]:
            K.grid('paint',np.array([edge,edge-.054*Y]),col=paint)
    K.sg=1
    K.two=True
    tube(black,[(.398,1.127,1.655),(.324,1.034,2.289)],.008)
    tube(graphite,[(.28,1.137,1.701),(.243,1.074,2.126)],.013,flat=(.58,1.51,5))
    flare = [(1.538,.427),(1.608,.491),(1.678,.755),(1.787,.856),(2.146,.856),
             (2.188,.892),(2.185,.985),(2.06,1.039),(1.714,1.088),(1.553,1.079)]
    side(graphite,flare,.757,.255,.009)
    tube(black,[(.77,y,z) for z,y in flare[:6]],.019,flat=(.88,1.92,5),up=Y)
    side(black,[(1.551,.828),(1.661,.896),(2.109,.951),(2.158,1.003),
                (1.678,1.071),(1.564,1.062)],.766,.022)
    side(orange,[(1.93,.966),(2.1,.975),(2.131,.995),(1.952,.991)],.769,.004,0)
    side(0xffaf38,[(1.938,.872),(1.994,.872),(2.009,.921),(1.946,.922)],.763,.014)
    K.two=False
    for s in [-1,1]:
        K.sg=s
        skin([(1.574,.603),(1.692,.804),(1.806,.872),(2.152,.874),(2.18,.939),
              (2.151,.97),(2.114,.94),(1.635,.881),(1.561,.812)],
             lambda z,y:np.c_[0*y+.76,y,z],graphite)
        K.sg=1
        letters('XP',(.768*s,1.006,1.758),-s*Z,.064,.235,silver,True)

    # Recessed grille with two banks of open-looking staggered vents.
    box(black,(0,.82,2.201),(.815,.418,.194),.056)
    grille = [(-.284,.707),(.284,.707),(.371,.991),(.322,1.03),
              (-.322,1.03),(-.371,.991)]
    K.plate('trim',grille,(0,0,2.274),X,Y,.04,.012,graphite)
    K.plate('trim',Polygon(grille).buffer(-.021,join_style=2),(0,0,2.312),X,Y,.004,0,rubber)
    for j in [0,1,2,5]:
        for i in range(-5,6):
            x=(i+.5*(j%2))*.057
            if abs(x)>.256+.016*j: continue
            y=.746+.047*j
            K.plate('trim',[(-.016,.019),(.016,.019),(.025,0),(.016,-.019),
                           (-.016,-.019),(-.025,0)],(x,y,2.316),X,Y,.005,0,0x080807,side=False)
    box(black,(0,.885,2.323),(.628,.082,.026),.009)
    letters('POLARIS',(0,.888,2.337),X,.056,.485,0xd2d2c6)
    K.two=True
    headlamp()
    # Tubular guard, recovery eye and lower skid.
    tube(black,[(.211,.325,2.266),(.328,.608,2.433),(.356,.77,2.415),(.313,.78,2.267)],.036,10)
    tube(black,[(.282,.589,2.413),(.462,.747,2.382),(.645,.803,2.237)],.029)
    K.two=False
    tube(graphite,[(-.645,.803,2.237),(-.344,.754,2.427),(0,.738,2.426),
                   (.344,.754,2.427),(.645,.803,2.237)],.031,10)
    box(black,(0,.56,2.324),(.535,.189,.177),.022)
    box(steel,(0,.564,2.42),(.253,.074,.029),.013,'alloy')
    box(rubber,(0,.564,2.434),(.184,.031,.014))
    tube(red,[(0,.562,2.437),(0,.514,2.463),(-.042,.482,2.463),(-.054,.514,2.458)],.011)
    box(graphite,(0,.393,2.307),(.44,.263,.047),.013,rot=rot('x',30))
    for x in [-.15,-.09,.09,.15]:
        box(black,(x,.392,2.331),(.024,.134,.01),.004,rot=rot('x',30))


def chassis():
    box(black,(0,.308,1.01),(.671,.138,2.366),.04)
    box(graphite,(0,.628,.176),(.627,.359,.587),.05)
    box(black,(0,.63,1.867),(.583,.489,.639),.044)
    box(black,(0,.423,-.219),(.452,.246,.181),.032)
    box(graphite,(0,.466,-.312),(.375,.172,.033),.013)
    for x in [-.142,0,.142]:
        for y in [.413,.517]:
            tube(steel,[(x,y,-.327),(x,y,-.34)],.014,6)
    # Receiver and exhaust below the tailgate.
    tube(black,[(0,.315,.027),(0,.315,-.408)],.064,flat=(1,1,7))
    tube(steel,[(0,.315,-.404),(0,.315,-.513),(0,.381,-.513)],.024)
    K.lathe('alloy',[(0,0),(.033,.011),(.033,.043),(0,.059)],(0,.361,-.513),Y,10,silver)
    tube(steel,[(-.205,.673,-.053),(-.388,.656,-.188),(-.388,.656,-.406)],.058)
    tube(rubber,[(-.388,.656,-.406),(-.388,.656,-.409)],.046)
    K.two=True
    box(rubber,(.647,.439,.466),(.329,.543,.037),.017)
    tube(black,[(.299,.288,.391),(.29,.731,-.392),(.301,.796,-.421)],.034)
    tube(graphite,[(.33,.326,-.24),(.33,.551,-.31),(.171,.789,-.361)],.027)
    for z in [0,1.96]:
        box(black,(.197,.42,z),(.146,.265,.38),.023)
        tube(graphite,[(.19,.398,z),(.665,.41,z)],.034)
        for y in [.298,.491]:
            tube(steel,[(.183,y,z-.177),(.63,y+.009,z),(.183,y,z+.178)],.021,fil=.035)
        # Coil-over and CV joint end inside the wheel, leaving it free to turn.
        a,b=V3(.549,.473,z),V3(.327,.845,z)
        tube(black,[a,b],.031)
        t=np.linspace(.074,.933,49)[:,None]
        spring=a+(b-a)*t+.055*(np.cos(t*42)*unit(np.cross(b-a,Z))+np.sin(t*42)*Z)
        tube(0x988774,spring,.011,5,fil=0)
        for u in [.064,.943]:
            tube(black,[a+(b-a)*u,a+(b-a)*(u+.04)],.069,10)
        tube(graphite,[(.54,.409,z),(.665,.409,z)],.066)
    K.two=False


def wheel():
    # One right-way-round wheel. The loader mirrors it across the axle.
    K.node='wheel'
    centre=(0,0,0)
    profile=[(.201,-.121),(.248,-.146),(.316,-.147),(.365,-.115),(.378,-.074),
             (.378,.074),(.365,.115),(.318,.146),(.277,.153),(.237,.144),(.201,.121)]
    K.lathe('trim',profile,centre,X,36,rubber)
    # Alternating, swept lugs wrap the shoulders. The hubs stay at (.725,.41)
    # with the outside of the tread reaching .41 above/below the wheel axis.
    for i in range(40):
        s=1 if i%2 else -1
        a=i*np.pi/20
        up=Y*np.cos(a)+Z*np.sin(a)
        along=np.cross(X,up)
        section=[]
        for x,u,r in [(-.024,.009,.407),(.038,.018,.409),(.112,-.029,.397),(.146,-.031,.351)]:
            section.append([s*x*X+(u+edge)*along+(r+h)*up
                            for edge,h in [(-.034,-.048),(-.026,-.005),(-.018,0),(.024,0),(.033,-.048)]])
        K.loft('trim',section,col=0x282620,soft=35)
    K.lathe('alloy',[(.207,-.135),(.211,-.126),(.213,.134),(.216,.149),(.19,.149),
                     (.178,.137),(.176,-.125),(.185,-.135),(.207,-.135)],centre,X,32,0x49494a)
    K.lathe('trim',[(.18,.129),(.189,.142),(.19,.151),(.18,.151),(.166,.124)],centre,X,32,black)
    K.lathe('trim',[(0,-.13),(.089,-.124),(.094,.107),(.085,.143),(.044,.154),(0,.155)],centre,X,20,graphite)
    K.lathe('alloy',[(0,0),(.148,0),(.15,.014),(0,.014)],(.03,0,0),X,24,steel)
    for i in range(6):
        a=i*np.pi/3
        u=Y*np.cos(a)+Z*np.sin(a)
        v=np.cross(X,u)
        K.plate('trim',[(.063,-.035),(.193,-.049),(.193,.049),(.063,.035)],
                (.076,0,0),u,v,.058,.005,black,back=True)
        K.plate('alloy',[(.078,-.019),(.173,-.034),(.186,-.018),(.156,0),
                         (.186,.018),(.173,.034),(.078,.019)],
                (.134,0,0),u,v,.005,.002,0xb2afa3)
        K.lathe('alloy',[(.012,.136),(.013,.157),(0,.157)],.062*u,X,6,silver)
        for j in [-1,1]:
            K.lathe('alloy',[(.005,.145),(.005,.154),(0,.154)],.193*u+.031*j*v,X,6,silver)


def pbr(roughness,metal=0,**options):
    return {'pbrMetallicRoughness':{'roughnessFactor':roughness,'metallicFactor':metal},**options}


def bake(path):
    nodes={}
    pivots={'door_FL':(.773,0,.666),'door_FR':(-.773,0,.666),'steer':steer}
    for (part,mat), pieces in K.m.items():
        origin=np.array(pivots.get(part,(0,0,0)))
        nodes.setdefault(part,(origin,{}))[1][mat]=glb.weld(pieces)
    tyres=[(v,f) for v,_,_,_,f in nodes['wheel'][1].values()]
    solid=[(v,f) for part,(_,materials) in nodes.items() if part!='wheel'
           for mat,(v,_,_,_,f) in materials.items() if mat!='glass']
    for s in (1,-1):
        for z in (0,1.96):
            solid.extend((v*[s,1,1]+[s*.725,.41,z],f) for v,f in tyres)
    count=0
    for part,(_,materials) in nodes.items():
        for mat,(v,n,c,_,f) in materials.items():
            is_wheel=part=='wheel'
            count+=len(f)*(4 if is_wheel else 1)
            if mat=='glass': continue
            # Irregular dry dust on the lower trim and tyre shoulders.
            x,y,z=v.T
            if mat=='trim':
                amount=(.25+.1*np.cos(36*z+48*y)+.12*np.sin(79*x-69*y+13*z))
                if is_wheel:
                    amount*=np.clip((np.hypot(y,z)-.181)*6,0,1)
                else:
                    amount*=np.clip((1.09-y)*1.75,0,1)
                c[:,:3]=c[:,:3]*(1-amount[:,None])+lin(earth)*amount[:,None]
            a=light.ao(v,n,tyres if is_wheel else solid,n=48,
                       reach=.28 if is_wheel else .72,ground=0 if is_wheel else .16)
            c[:,:3]*=(.25+.75*a[:,None])
    print('Triangles including all four wheels:', count)
    glb.save(path,nodes,{'trim':pbr(.66),'alloy':pbr(.42,.6),'chrome':pbr(.14,1),
                         'headlamp':pbr(.23),'taillamp':pbr(.27),
                         'paint':pbr(.45),'glass':pbr(.05,.2,alphaMode='BLEND')})


if __name__=='__main__':
    doors()
    cab()
    tray()
    bonnet()
    chassis()
    wheel()
    bake(sys.argv[1])
