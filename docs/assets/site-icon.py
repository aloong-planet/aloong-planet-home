"""Draws the site icon, the Earth, as an SVG: the continents of Natural Earth's 110m land data (public domain) in an orthographic view
centred on a longitude and latitude, shaded as a sphere lit from the upper left. docs/assets/README.md records the data file and
the arguments the shipped icon was drawn with.
Usage: python3 -I site-icon.py <land.geojson> <out.svg> <longitude> <latitude> [clouds: 0|1] [roll in degrees]"""
import json, math, random, sys

land_file, out, lon0, lat0 = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
clouds_on = (sys.argv[5] if len(sys.argv) > 5 else '1') == '1'
roll = math.radians(float(sys.argv[6]) if len(sys.argv) > 6 else 0)
SIZE, C, R = 512, 256, 236
l0, p0 = math.radians(lon0), math.radians(lat0)

def project(lon, lat):
    l, p = math.radians(lon) - l0, math.radians(lat)
    x = math.cos(p) * math.sin(l)
    y = math.cos(p0) * math.sin(p) - math.sin(p0) * math.cos(p) * math.cos(l)
    cosc = math.sin(p0) * math.sin(p) + math.cos(p0) * math.cos(p) * math.cos(l)
    x, y = x * math.cos(roll) - y * math.sin(roll), x * math.sin(roll) + y * math.cos(roll)
    return x, y, cosc

def ring_path(ring):
    dense = []
    for (a, b) in zip(ring, ring[1:]):
        steps = max(1, int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) / 1.5))
        dense += [(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps) for i in range(steps)]
    points, seen = [], False
    for lon, lat in dense:
        x, y, cosc = project(lon, lat)
        if cosc >= 0: seen = True
        else:
            n = math.hypot(x, y)
            if n < 1e-9: continue
            x, y = x / n, y / n
        point = (round(C + R * x, 1), round(C - R * y, 1))
        if not points or math.hypot(point[0] - points[-1][0], point[1] - points[-1][1]) > 1.2: points.append(point)
    if not seen or len(points) < 3: return ''
    area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))) / 2
    if area < 40: return ''
    return 'M' + 'L'.join(f'{x:g} {y:g}' for x, y in points) + 'Z'

land, ice = [], []
for feature in json.load(open(land_file))['features']:
    geometry = feature['geometry']
    polygons = [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']
    for polygon in polygons:
        outer = polygon[0]
        lat_mean = sum(p[1] for p in outer) / len(outer)
        lon_mean = sum(p[0] for p in outer) / len(outer)
        frozen = lat_mean < -60 or (lat_mean > 68 and -75 < lon_mean < -10) or lat_mean > 77
        path = ring_path(outer)
        if path: (ice if frozen else land).append(path)

deserts = []
for lon, lat, rlon, rlat in [(10, 23, 26, 9), (45, 23, 10, 9), (58, 33, 9, 5), (88, 41, 17, 6), (134, -25, 13, 8), (-110, 33, 9, 7), (-69, -24, 3, 9), (20, -24, 6, 5), (-68, -42, 4, 8)]:
    x, y, cosc = project(lon, lat)
    if cosc < .1: continue
    edge_x, edge_y, _ = project(lon + rlon, lat)
    top_x, top_y, _ = project(lon, lat + rlat)
    rx, ry = R * math.hypot(edge_x - x, edge_y - y), R * math.hypot(top_x - x, top_y - y)
    angle = math.degrees(math.atan2(-(edge_y - y), edge_x - x))
    deserts.append(f'<ellipse cx="{C + R * x:.1f}" cy="{C - R * y:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" transform="rotate({angle:.0f} {C + R * x:.1f} {C - R * y:.1f})"/>')
cloud_shapes = []
if clouds_on:
    rng = random.Random(7)
    for _ in range(40):
        lon, lat = rng.uniform(-180, 180), rng.choice([rng.uniform(-60, -30), rng.uniform(-12, 12), rng.uniform(30, 62)])
        heading, size = rng.uniform(-35, 35), rng.uniform(1.2, 3.2)
        for i in range(rng.randint(7, 18)):
            lon += math.cos(math.radians(heading)) * size * 1.05 / max(.3, math.cos(math.radians(lat)))
            lat += math.sin(math.radians(heading)) * size * 1.05
            heading += rng.uniform(-28, 28)
            x, y, cosc = project(lon + rng.uniform(-3, 3), max(-85, min(85, lat + rng.uniform(-3, 3))))
            if cosc < .08: continue
            r = R * math.radians(size * rng.uniform(.6, 1.6))
            angle = math.degrees(math.atan2(-y, x))
            cloud_shapes.append(f'<ellipse cx="{C + R * x:.1f}" cy="{C - R * y:.1f}" rx="{r * max(.25, cosc):.1f}" ry="{r:.1f}" transform="rotate({angle:.0f} {C + R * x:.1f} {C - R * y:.1f})"/>')

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}">
<defs>
<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset=".9" stop-color="#7cc4ff" stop-opacity="0"/><stop offset=".935" stop-color="#8ecbff" stop-opacity=".75"/><stop offset="1" stop-color="#8ecbff" stop-opacity="0"/></radialGradient>
<radialGradient id="ocean" cx=".36" cy=".3" r=".82"><stop offset="0" stop-color="#55b4ff"/><stop offset=".4" stop-color="#2377e4"/><stop offset=".75" stop-color="#0f47b4"/><stop offset="1" stop-color="#082a72"/></radialGradient>
<radialGradient id="land" gradientUnits="userSpaceOnUse" cx="{C - 70}" cy="{C - 90}" r="{R * 1.5}"><stop offset="0" stop-color="#b5e67a"/><stop offset=".35" stop-color="#5fbf5a"/><stop offset=".75" stop-color="#2f8f4c"/><stop offset="1" stop-color="#1b5e3c"/></radialGradient>
<radialGradient id="shade" cx=".34" cy=".28" r=".86"><stop offset=".45" stop-color="#020a28" stop-opacity="0"/><stop offset=".8" stop-color="#020a28" stop-opacity=".35"/><stop offset="1" stop-color="#01061c" stop-opacity=".78"/></radialGradient>
<radialGradient id="rim" cx=".5" cy=".5" r=".5"><stop offset=".8" stop-color="#9fd4ff" stop-opacity="0"/><stop offset="1" stop-color="#9fd4ff" stop-opacity=".6"/></radialGradient>
<radialGradient id="gloss" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="landclip"><path d="{''.join(land)}"/></clipPath>
<clipPath id="disc"><circle cx="{C}" cy="{C}" r="{R}"/></clipPath>
<filter id="lift" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="3" dy="5" stdDeviation="3" flood-color="#031a4a" flood-opacity=".55"/></filter>
<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter>
<filter id="cloudlift" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.6" result="b"/><feDropShadow in="b" dx="4" dy="7" stdDeviation="4" flood-color="#021238" flood-opacity=".4"/></filter>
</defs>
<circle cx="{C}" cy="{C}" r="{SIZE / 2}" fill="url(#halo)"/>
<circle cx="{C}" cy="{C}" r="{R}" fill="url(#ocean)"/>
<g clip-path="url(#disc)">
<g filter="url(#lift)"><path fill="url(#land)" d="{''.join(land)}"/><path fill="#f3f8ff" d="{''.join(ice)}"/></g>
<g clip-path="url(#landclip)"><g fill="#e3cf8e" opacity=".8" filter="url(#soft)">{''.join(deserts)}</g></g>
<circle cx="{C}" cy="{C}" r="{R}" fill="url(#rim)"/>
<g fill="#fff" opacity=".8" filter="url(#cloudlift)">{''.join(cloud_shapes)}</g>
<circle cx="{C}" cy="{C}" r="{R}" fill="url(#shade)"/>
<ellipse cx="{C - 78}" cy="{C - 96}" rx="120" ry="84" fill="url(#gloss)" transform="rotate(-35 {C - 78} {C - 96})"/>
</g>
</svg>
'''
open(out, 'w').write(svg)
print(out, len(svg), 'bytes;', len(land), 'land paths,', len(ice), 'ice paths,', len(cloud_shapes), 'cloud blobs')
