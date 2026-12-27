"""Lantern Bay guests. Run in the modelling namespace of crew.py.

Dimensions are centimetres in the room's coordinates. The face points along +Z.
Keep gestures on PawL and PawR, head ornaments on Head, and both eyes on Eyes.
"""


def _grove_surface(profile, x, y):
    """Front depth on a centred stack of elliptical cross sections."""
    for low, high in zip(profile, profile[1:]):
        if y <= high[0]:
            break
    t = max(0, min(1, (y - low[0]) / (high[0] - low[0])))
    rx, rz, z = (a + (b - a) * t for a, b in zip(low[1:], high[1:]))
    return z + rz * sqrt(max(0, 1 - (x / rx) ** 2))


def _grove_relief(c, profile, rows, side=1, loft=.54):
    """A raised, closed ribbon fitted to the cheeks or clothing.

    Each row gives height and the two edges, read from the front. The back
    tucks into the underlying surface, leaving a soft rolled edge in profile.
    """
    rings = [(y, (right - left) / 2, 1, 0, side * (left + right) / 2)
             for y, left, right in rows]
    obj = form(c, rings, 20)
    for vert in obj.data.vertices:
        x, y, relief = xyz(vert.co)
        z = _grove_surface(profile, x, y)
        vert.co = cv((x, y, z + relief * (loft if relief > 0 else .64)))
    obj.data.update()


def _grove_seam(c, profile, path, radius, rise=.12, side=1):
    stroke(c, [(side * x, y, _grove_surface(profile, x, y) + rise)
               for x, y in path], radius, 7)


def _grove_leaf(c, root, tip, width, bend=0, vein=None, depth=.41):
    """A curled blade with a tapered tip, local rib and optional midvein."""
    x, y, z = root
    dx, dy, dz = (b - a for a, b in zip(root, tip))
    length = math.hypot(dx, dy)
    profile = [(.00, .09), (.18, .65), (.39, 1), (.62, .88), (.84, .44), (1, .025)]
    rings = [(t * length, width * r, width * r * depth, dz * t, bend * sin(t * pi))
             for t, r in profile]
    blade = form(c, rings, 12)
    blade.location = cv(root)
    blade.rotation_euler.y = math.atan2(dx, dy)
    if vein:
        vein_path = [(x + dx * t + bend * sin(t * pi) * dy / length,
                      y + dy * t - bend * sin(t * pi) * dx / length,
                      z + dz * t + width * r * depth)
                     for t, r in profile[:-1]]
        stroke(vein, vein_path, [.095, .128, .121, .086, .025], 6)


def _grove_cord(c, points, widths, sides=9):
    """A continuous tapered curve through the supplied knots."""
    knots = [points[0], *points, points[-1]]
    pts, radii = [], []
    for i in range(len(points) - 1):
        for k in range(3):
            t = k / 3
            pts.append(tuple(b + .5 * t * ((d - a) + t * (
                (2 * a - 5 * b + 4 * d - e) + t * (3 * (b - d) + e - a)))
                             for a, b, d, e in zip(*knots[i:i + 4])))
            radii.append(widths[i] + t * (widths[i + 1] - widths[i]))
    stroke(c, pts + [points[-1]], radii + [widths[-1]], sides)


def _grove_wrap(c, x, y, z, rx, ry, thickness, slant=0):
    angles = [i * pi / 12 for i in range(24)]
    stroke(c, [(x + rx * cos(a), y + ry * sin(a), z + slant * cos(a))
               for a in angles], thickness, 7, True)


def _grove_coat(coat, cuff, trim, paw, kind):
    """Common seated proportions, with separate hooves, claws and wraps."""
    global grp
    grp = 'Body'
    shape = [(-21, 15, 11, 0), (-14, 16.55, 11.7, 0), (-3, 17.8, 12.4, 0),
             (4, 17.7, 12.5, 0), (9, 17, 12, 0), (13, 15, 10.7, 0),
             (16, 11.2, 8.1, 0), (18.6, 7.4, 6.8, 0)]
    form(coat, shape, 36)
    for s in (-1, 1):
        grp = 'Body'
        ball(coat, (s * 15.65, 4.45, 3.65), (5.22, 8.27, 7.25), s * .21, 22)
        ball(coat, (s * 15.1, 3.6, 9.7), (5.56, 4.42, 7.36), 0, 20)
        ball(cuff, (s * 14.2, 3.7, 14.07), (5.56, 4.04, 3.5), 0, 20)
        _grove_wrap(trim, s * 14.2, 3.7, 14.45, 5.46, 3.99, .26, s * .25)
        grp = 'PawL' if s < 0 else 'PawR'
        ball(paw, (s * 13, 3.25, 18.15), (4.92, 3.32, 5.6), 0, 20)
        if kind == 'sprig':
            for offset in (-1.81, 1.81):
                ball('51322a', (s * (13 + offset), 2.68, 21.36), (2.36, 2.61, 3.08), 0, 16)
            ball(paw, (s * 9.4, 3.38, 18.6), (1.8, 2.1, 2.8), 0, 14)
            stroke('342124', [(s * 13, 2.64, 23.51), (s * 13, 4.19, 22.41),
                              (s * 13, 4.69, 21.85)], [.17, .135, .025], 6)
        else:
            for k in (-1, 0, 1):
                x, z = s * (13 + k * 2.55), 21.68 - abs(k) * .62
                ball(paw, (x, 2.57, z), (1.76, 2.35, 2.77), 0, 14)
                if kind == 'ember':
                    ball('bone', (x, 2.23, z + 2.35), (.73, .68, .96), 0, 10)
            ball(paw, (s * 9.49, 3.42, 18.86), (1.98, 2.22, 2.93), 0, 14)
            if kind == 'sable':
                _grove_wrap('bone', s * 13, 3.29, 17.8, 4.89, 3.22, .79, s * .62)
                _grove_wrap('paper', s * 13, 3.34, 18.93, 4.73, 3.09, .77, -s * .68)
    grp = 'Body'
    return shape


def sprig():
    """A young alder spirit in a mantle of overlapping leaves."""
    global grp
    coat = _grove_coat('4c365b', '286448', 'gold', '6f4432', 'sprig')
    _grove_relief('765072', coat, [(-21, -2, 2), (-8, -2.2, 2.2), (-3, -2.2, 2.2),
                                    (4, -2.2, 2.2), (9, -2, 2), (13, -1.9, 1.9)])
    ball('124f47', (0, 16.55, -.15), (15.85, 5.55, 12.85), 0, 28)
    for s in (-1, 1):
        _grove_seam('c88d47', coat, [(3, -21), (3.1, -3), (3, 4), (2.85, 9)], .19, .08, s)
        _grove_leaf('22634a', (s * 6, 18.3, 8.2), (s * 16.85, 10.1, 7.4),
                    4.25, s * 1.1, '75ad5d', .61)
        _grove_leaf('388653', (s * 2.4, 18, 10.1), (s * 10.3, 8.15, 11.1),
                    3.92, s * .52, 'a7c55b')
        _grove_leaf('64a141', (s * .32, 16.74, 11.9), (s * 5.83, 7.16, 12.9),
                    2.44, s * .16, 'c9d963')
    # Brass acorn brooch with a dark cup and a polished amber kernel.
    ball('774527', (0, 12.68, 13.23), (2.56, 2.85, 1.3), 0, 16)
    ball('gold', (0, 12.31, 13.89), (1.91, 2.38, 1.4), 0, 18)
    ball('b06130', (0, 14.17, 14.19), (2.26, 1.06, 1.34), 0, 16)
    line('gold', (-.25, 14.38, 14.46), (.6, 15.75, 14.4), .35, 7)
    for y in (5.8, .4, -5):
        ball('gold', (0, y, 13.03), (.69, .69, .4), 0, 10)

    grp = 'Head'
    head = [(18, .35, .4, 2), (18.82, 5.45, 6.05, 2), (20.6, 9.7, 8.5, 1.6),
            (23, 13.35, 11, .6), (26.6, 15.8, 12.85, .15), (30.4, 16.1, 13.15, 0),
            (34.8, 15.55, 12.85, 0), (39, 13.8, 11.4, 0), (42, 10.7, 9.45, 0),
            (43.9, 5.1, 5.6, 0), (44.45, .18, .35, 0)]
    form('b96a38', head, 48)
    for s in (-1, 1):
        # Ears and the inner velvet follow the same folded blade.
        _grove_leaf('8b482b', (s * 11.8, 33.3, 1.25), (s * 20.65, 42.1, .2),
                    4.24, s * .28, depth=.79)
        _grove_leaf('f7cb87', (s * 12.5, 33.93, 2.56), (s * 19.85, 41.13, 1.13),
                    3.31, s * .23, depth=.68)
        _grove_leaf('cb6b4f', (s * 13.45, 34.45, 3.97), (s * 18.78, 40.05, 2.2),
                    2.17, s * .22, depth=.58)

        # Forked branches, pale cut ends and unfurling shoots.
        _grove_cord('76422b', [(s * 7.7, 40, .05), (s * 8.84, 43.5, .08),
                              (s * 8.7, 46.95, -.34), (s * 6.45, 50.07, -.91)],
                    [2.5, 2.08, 1.49, 1.02], 12)
        _grove_cord('8c4c2a', [(s * 8.33, 43.77, .21), (s * 11.4, 45.25, .46),
                              (s * 13.68, 47.02, .14), (s * 14.3, 49.8, .22)],
                    [1.67, 1.47, 1.24, .84], 11)
        stroke('c9793c', [(s * 8.35, 42.14, 2.15), (s * 9.25, 44.1, 2.1),
                          (s * 11.23, 45.26, 1.89), (s * 13.57, 47.13, 1.35),
                          (s * 14.26, 49.57, 1.07)], [.08, .21, .23, .18, .04], 7)
        ball('d99654', (s * 6.47, 50.11, -.89), (1.05, .89, 1.02), 0, 12)
        ball('e8b467', (s * 14.3, 49.79, .21), (.84, .68, .85), 0, 12)
        _grove_leaf('8bc441', (s * 6.54, 50, -.81), (s * 1.57, 54.52, .24),
                    1.81, -s * .62, 'f2e680')
        _grove_leaf('339f4e', (s * 13.95, 48.76, .38), (s * 18.92, 51.94, .62),
                    1.56, s * .61, 'b1d358')
        _grove_leaf('afcf42', (s * 14.23, 49.65, .37), (s * 13.21, 54.12, .48),
                    1.2, -s * .34, 'ede588')

        # Long grain ridges around the brow, with a lighter carved edge.
        _grove_seam('844325', head, [(4.23, 34.3), (4.05, 37.4), (5.6, 39.66),
                                   (7.45, 41.12), (7.68, 42.52)],
                    [.03, .26, .35, .27, .04], .075, s)
        _grove_seam('e9a354', head, [(4.82, 37.95), (6.09, 39.53), (7.97, 40.95)],
                    [.04, .21, .05], .09, s)
        _grove_seam('844325', head, [(11.28, 29.4), (12.43, 31.84), (12.52, 34.03),
                                    (11.04, 36.86), (10.97, 39.17), (10.16, 41.14)],
                    [.04, .28, .34, .31, .21, .025], .085, s)
        _grove_seam('e6a15c', head, [(12.14, 29.5), (13.17, 32.58), (12.64, 35.36)],
                    [.02, .25, .035], .09, s)
        ball('dda15c', (s * 7.7, 24.3, 8.7), (6.25, 3.88, 4.1), -s * .29, 20)
        eye(s, 7.37, 31.07, 11.85, 2.99, 1)
        _grove_seam('coffee', head, [(5.2, 36.15), (6.39, 36.85), (8.1, 36.93),
                                    (9.62, 36.37), (10.28, 35.68)],
                    [.25, .64, .69, .43, .06], .2, s)
        for x, y, size in [(10.77, 28.03, .6), (12.29, 28.9, .73), (13.91, 27.82, .49)]:
            ball('cream', (s * x, y, _grove_surface(head, x, y) + .27),
                 (size, size * 1.15, size * .92), 0, 12)

    # Heartwood leaf inlay and a small polished sap drop.
    _grove_relief('ffda89', head, [(33.1, -.04, .04), (36.8, -1.7, 1.7),
                                   (39, -2.14, 2.14), (41.48, -.04, .04)], loft=.56)
    _grove_relief('296e4f', head, [(35.23, -.02, .02), (37.6, -1, 1),
                                   (38.93, -1.25, 1.25), (40.55, -.03, .03)], loft=1.01)
    ball('cream', (0, 23.65, 12.75), (7.29, 5.14, 5.82), 0, 30)
    ball('df9450', (0, 28.09, 13.15), (4.75, 4.42, 3.76), 0, 22)
    smile(0, 22.3, 18.53, 2.72)
    ball('3d2222', (0, 26.57, 17.47), (2.81, 1.81, 1.84), 0, 22)
    ball('ffd8a2', (-.88, 27.15, 19.11), (.72, .27, .19), 0, 12)
    for s in (-1, 1):
        for x, y, z in [(3.68, 25, 17.52), (4.57, 24.28, 17.21), (4.92, 25.5, 16.61)]:
            ball('b77242', (x * s, y, z), (.225, .225, .21), 0, 9)
    # A single amber earring and a cluster of rowan berries on the opposite fork.
    stroke('gold', [(17.28 + 1.18 * cos(a * pi / 9), 34.8 + 1.58 * sin(a * pi / 9), 2.7)
                    for a in range(18)], .31, 7, True)
    _grove_leaf('gold', (17.28, 33.4, 2.7), (17.7, 29.5, 3.34), 1.25, -.09, depth=.82)
    for x, y, z in [(-12.62, 46.04, 1.33), (-13.89, 46.79, 1.35), (-13.92, 45.46, 1.68)]:
        ball('d74428', (x, y, z), (.81, .86, .82), 0, 12)


def ember():
    """A cloud dragon who runs a little dumpling kitchen on the quay."""
    global grp
    coat = _grove_coat('fff1d4', '176365', 'gold', '168e84', 'ember')
    _grove_seam('176365', coat, [(-6, -21), (-6.15, -14), (-6.2, -3), (-6.2, 4),
                                 (-6, 9), (-5.4, 13), (-2.1, 16.35)], .34)
    for s in (-1, 1):
        for y in (7.52, 2.1, -3.49, -9.2):
            x = 4.27 * s
            ball('884333', (x, y, _grove_surface(coat, x, y) + .19),
                 (.87, .87, .49), 0, 12)
    # Knotted neckerchief above the double row of buttons.
    ball('ad262d', (0, 16.7, .5), (14.21, 4.72, 12.1), .05, 24)
    ball('e3432a', (0, 15.16, .76), (13.56, 3.19, 12.21), -.1, 22)
    _grove_leaf('ce3222', (.6, 14.12, 13.05), (-2.59, 5.9, 13.38),
                2, 1.47, 'ff8e49', .66)
    _grove_leaf('ef4b28', (1.1, 14.34, 13.1), (5.64, 8.18, 13.35),
                1.98, -.65, 'fbb358', .6)
    ball('ee5026', (.8, 13.59, 13.29), (2.91, 2.84, 1.91), -.29, 18)

    grp = 'Head'
    head = [(17.85, .4, .5, 1.5), (19, 7.4, 7.8, 2.2), (21, 12.7, 10.6, 1.8),
            (24.2, 15.6, 12.24, 1), (29, 16.6, 13.65, 0), (33, 16.25, 13.5, 0),
            (37, 15.4, 12.7, 0), (40.3, 12.8, 10.8, 0), (42.2, 9, 8.5, 0),
            (43.3, 3.4, 3.7, 0), (43.5, .12, .12, 0)]
    form('108b91', head, 48)
    for s in (-1, 1):
        # Swept single horns with honey-coloured ridges.
        form('d78326', [(36, 3.03, 2.83, -1.62, s * 11.71),
                        (40.74, 2.49, 2.4, -2.27, s * 14.26),
                        (44.27, 1.82, 1.86, -2.84, s * 16.76),
                        (46.94, 1.28, 1.41, -3.53, s * 17.79),
                        (49.97, .15, .15, -4.1, s * 17.05)], 16)
        _grove_cord('ffcb63', [(s * 13.7, 40.4, .04), (s * 16.02, 44.37, -1.19),
                              (s * 17.12, 47.05, -2.39), (s * 17.06, 49.99, -4.09)],
                    [.62, .71, .46, .04], 7)
        # Flame-shaped fins frame the pale clouds at the jaw.
        _grove_leaf('af3023', (s * 12.15, 31.6, .22), (s * 20.57, 40.76, -1.47),
                    4.05, s * .62, depth=.84)
        _grove_leaf('f76b28', (s * 12.22, 32.42, 2.3), (s * 19.6, 39.69, -.41),
                    2.65, s * .43, 'ffc05b', .74)
        _grove_leaf('cf3827', (s * 12.3, 28.18, 2.6), (s * 21.24, 33.41, 2.24),
                    4.17, -s * 1.08, 'ff8a37', .8)
        _grove_leaf('f66b2a', (s * 12.13, 25.32, 3.4), (s * 20.91, 27.49, 5.21),
                    3.4, s * 1.08, 'ffd069', .81)
        _grove_relief('45beb0', head, [(23.14, 6, 7), (24.2, 6.2, 12),
                                      (27.5, 6.84, 14.75), (29, 9.06, 14.39),
                                      (31.82, 11.63, 14.08), (35.57, 12.89, 13.1)], s)
        ball('ffd991', (s * 10.64, 22.68, 9.54), (5.46, 3.81, 3.41), -s * .22, 18)
        ball('ffeabd', (s * 13.16, 24.93, 8.24), (3.55, 2.82, 3.46), 0, 16)
        eye(s, 7.49, 31.12, 12.39, 3.07, 1)
        # Lifted, flame-red eyebrows and a pair of temple scales.
        _grove_seam('ab2f24', head, [(4.22, 34.95), (5.96, 36.27), (8.71, 37.18),
                                    (11.63, 37.05), (13.77, 38.46)],
                    [.24, .98, 1.23, .91, .08], .42, s)
        _grove_seam('ff8730', head, [(4.9, 35.63), (6.67, 36.93), (8.87, 37.72),
                                    (11.59, 37.54)], [.03, .36, .5, .035], 1.18, s)
        for x, y in [(11.7, 28.03), (13.14, 29.29)]:
            ball('ffe590', (s * x, y, _grove_surface(head, x, y) + .56),
                 (.52, .76, .51), s * .5, 10)
    for x in (-2.55, 0, 2.55):
        y = 34.39 if x else 32.81
        _grove_relief('6bd3be', head, [(y, x - .055, x + .055), (y + 1.92, x - 1.09, x + 1.09),
                                      (y + 3.5, x - .05, x + .05)], loft=.62)
    ball('ffe5ac', (0, 22.1, 13.65), (8.9, 4.24, 5.39), 0, 26)
    ball('75cfa5', (0, 25.7, 14.46), (8.53, 4.58, 5.13), 0, 28)
    smile(0, 21.14, 18.99, 3.82)
    for s in (-1, 1):
        ball('0b4d58', (s * 3.88, 27, 18.78), (1.1, .72, .48), -s * .34, 14)
        form('milk', [(21.12, .07, .07, 18.21, s * 4.61), (21.47, .38, .28, 18.23, s * 4.78),
                      (22.54, .79, .54, 18, s * 5.01), (22.88, .72, .45, 17.75, s * 5.15)], 12)
        # The warm thread curves up like steam without crossing the eyes.
        _grove_cord('gold', [(s * 4.36, 25.1, 18.72), (s * 9.93, 23.67, 17.42),
                            (s * 15.44, 23.16, 15.84), (s * 19.37, 25.5, 13.81),
                            (s * 19.94, 28.31, 12.35), (s * 18.47, 29.36, 11.54),
                            (s * 17.41, 28.15, 11.47), (s * 18.05, 27.27, 12.5)],
                    [.54, .63, .52, .46, .35, .31, .26, .17])
        ball('ffdc82', (s * 18.05, 27.27, 12.5), (.56, .56, .56), 0, 10)

    # A pleated pastry toque, puffed like three clouds over a steamer basket.
    form('fff2d1', [(39.21, 14.2, 11.97), (39.8, 14.43, 12.09),
                    (43.85, 13.13, 11.23), (46, 10.7, 9.5)], 32)
    hoop('22766e', (0, 39.84, 0), 14.36, 12.05, .39, 32)
    for s in (-1, 1):
        ball('fff8da', (s * 7.14, 46.92, -.17), (7.08, 5.83, 9.94), s * .21, 22)
        for a in (.29, .59, .89, 1.19):
            line('e8ce9e', (s * 14.21 * sin(a), 40.31, 12.03 * cos(a)),
                 (s * 13.09 * sin(a), 44.16, 11.21 * cos(a)), .24, 7)
    ball('milk', (0, 48.48, .33), (8.25, 6.84, 11.57), -.09, 24)
    ball('c93224', (0, 42.19, 11.64), (2.06, 1.91, .78), 0, 16)
    _grove_cord('gold', [(-.85, 41.38, 12.27), (.57, 41.51, 12.4),
                        (.72, 42.07, 12.45), (-.52, 42.43, 12.38),
                        (-.66, 42.95, 12.33), (.81, 43.13, 12.25)],
                [.08, .22, .2, .22, .2, .07], 6)


def sable():
    """A badger who teaches the staff forms at the lantern school."""
    global grp
    coat = _grove_coat('42294c', '6c3c62', 'c6975b', '282635', 'sable')
    ball('603765', (0, 16.33, -.21), (15.67, 5.18, 12.29), -.04, 22)
    # The jacket closes under the sash. The outer lapel stands proud of the inner.
    lapel = [(-5, -8.64, -4.14), (-3, -7.27, -2.87), (0, -4.38, -.04),
             (4, -.69, 3.66), (9, 3.8, 8.12), (13, 7.37, 11.77), (15.5, 9.1, 11.27)]
    for s in (-1, 1):
        height = 1.67 if s > 0 else .92
        _grove_relief('754268' if s < 0 else '8f5279', coat, lapel, s, height)
        _grove_seam('ecc590', coat, [(-4.03, -3), (-1.34, 0), (2.24, 4),
                                    (6.79, 9), (10.42, 13), (10.71, 15.42)],
                    .26, height * .93, s)
        _grove_cord('edd9b7', [(s * 11.84, 16.94, 6.6), (s * 9.4, 14.3, 9.92),
                               (s * 5.34, 10.12, 11.32), (s * 1.2, 6.49, 12.18)],
                    [1.31, 1.07, .76, .11])
    form('b9312e', [(-4.12, 17.85, 12.64), (-3.65, 18.09, 13.38),
                    (.16, 18.17, 13.74), (.61, 17.89, 13.37)], 32)
    hoop('eb6034', (0, -.52, 0), 18.07, 13.67, .36, 32)
    _grove_leaf('c3322a', (5.85, -.8, 13), (3.22, -11.29, 13.44),
                1.97, -.71, 'ef9f55', .47)
    _grove_leaf('e44b30', (6, -.67, 13.67), (10.81, -8.47, 11.65),
                2.32, -.48, 'ffd385', .47)
    ball('d73d29', (5.73, -.98, 13.51), (2.19, 2.84, 1.45), .38, 16)

    grp = 'Head'
    head = [(17.08, .19, .33, 1), (17.92, 7.31, 7.25, 1.45),
            (19.7, 12, 10.9, 1.4), (22.9, 16.1, 13, 1), (26.9, 18.5, 14.5, .45),
            (31.1, 18.8, 14.87, .15), (35, 17.8, 14.2, 0), (39, 15.7, 13.1, 0),
            (42.8, 13.3, 11.5, 0), (45.2, 9.2, 8.2, 0), (46.48, 3.8, 4.2, 0),
            (46.8, .12, .12, 0)]
    form('282633', head, 48)
    # Continuous muzzle-to-crown blaze. Ivory outer cheeks leave the badger's
    # two dark bands running from the bridge of the nose to the bases of the ears.
    _grove_relief('fff0cf', head, [(21.31, -5, 5), (22.9, -5.9, 5.9),
                                   (26.9, -4.78, 4.78), (29.35, -3.08, 3.08),
                                   (31.1, -3.32, 3.32), (35, -4.23, 4.23),
                                   (37, -5.17, 5.17), (39, -5.93, 5.93),
                                   (40.42, -6.04, 6.04)], loft=.66)
    for s in (-1, 1):
        # Small rounded ears have a pale fur rim and an inset dusky peach fold.
        ball('242330', (s * 15.34, 36.82, .97), (5.07, 4.92, 3.53), s * .44, 20)
        ball('ead7b6', (s * 15.66, 37.09, 2.45), (4.38, 4.29, 2.91), s * .44, 18)
        ball('503746', (s * 15.62, 36.72, 3.87), (3.27, 3.49, 2.32), s * .48, 16)
        ball('cf896f', (s * 15.7, 36.66, 4.82), (2.36, 2.31, 1.61), s * .46, 14)
        _grove_relief('ffeccb', head, [(20.31, 4.04, 10.89), (22.9, 4.99, 15.12),
                                      (25.46, 7.83, 16.67), (26.9, 9.32, 17.94),
                                      (29.04, 11.37, 18.17), (31.1, 12.28, 18.11),
                                      (33.55, 12.84, 17.62), (35, 13.11, 16.86),
                                      (37.44, 13.58, 15.86), (39.37, 13.89, 14.72)],
                      s, .89)
        ball('f2d3ac', (s * 9.95, 23.19, 9), (7.76, 4.01, 4.37), -s * .28, 20)
        eye(s, 7.47, 31.33, 14.01, 2.84, 1)
        # A single raised eyebrow gives the schoolmaster a quizzical expression.
        lift = .75 if s < 0 else 0
        _grove_seam('efbf78', head, [(5.2, 35.12), (6.69, 35.34 + lift),
                                   (8.87, 36.03 + lift), (10.76, 36.48 + lift * .3),
                                   (11.91, 36.35)], [.07, .61, .75, .46, .06], .27, s)
        _grove_seam('51465a', head, [(5.18, 28.36), (7.31, 27.6), (9.41, 27.9)],
                    [.055, .32, .035], .15, s)

    ball('fff0cf', (0, 24.17, 13.89), (7.78, 5.62, 5.51), 0, 30)
    ball('fae6c1', (0, 28.86, 14.05), (4.45, 5.15, 3.78), 0, 24)
    smile(0, 22.71, 19.24, 3.19)
    ball('black', (0, 26.41, 18.03), (3.28, 2.04, 2.02), 0, 22)
    ball('c9b7a2', (-1.01, 27.19, 19.79), (.82, .32, .2), 0, 12)
    for s in (-1, 1):
        for x, y, z in [(4.18, 24.93, 18.47), (5, 23.71, 18.11), (5.62, 25.08, 17.62)]:
            ball('9f745c', (s * x, y, z), (.286, .274, .23), 0, 10)

    # Cinnabar silk crosses the temples. A brass pin holds the side knot.
    form('55283f', [(38.42, 16.08, 13.8), (38.76, 16.77, 14.31),
                    (42.13, 14.82, 12.65), (42.59, 13.68, 12.05)], 36)
    form('c7382e', [(38.87, 16.76, 14.32), (39.25, 16.94, 14.52),
                    (41.46, 15.37, 13.21), (41.91, 15.02, 12.84)], 36)
    for j in range(3):
        a = .38 + .17 * j
        line('ffd28a', (16.78 * sin(a), 39.31, 14.54 * cos(a)),
             (15.51 * sin(a + .128), 41.45, 13.24 * cos(a + .128)), .21, 7)
    _grove_leaf('982446', (-13.77, 40.21, 6.82), (-20.6, 46.18, 2.44),
                1.96, .59, 'f28b61', .49)
    _grove_leaf('da4831', (-13.85, 40.32, 6.37), (-16.56, 49.33, 3.25),
                2.16, -.77, 'f9b960', .54)
    ball('8a2635', (-13.68, 40.37, 7.43), (2.62, 2.51, 2.09), -.55, 16)
    ball('gold', (-13.47, 40.73, 9.31), (1.38, 1.4, .67), 0, 14)
    ball('592635', (-13.37, 40.69, 9.85), (.62, .63, .32), 0, 12)

    bun = [(44.76, 3.11, 3.16, -1.64), (46.66, 5.67, 5.39, -1.6),
           (49.12, 6.64, 5.92, -1.72), (51.7, 5.49, 5.17, -1.95),
           (53.42, 3.35, 3.16, -2.04), (53.93, .21, .21, -2.1)]
    form('24212f', bun, 28)
    hoop('c2783f', (0, 46.72, -1.6), 5.74, 5.45, .51, 28)
    hoop('gold', (0, 47.13, -1.61), 5.96, 5.56, .25, 28)
    for s in (-1, 1):
        _grove_seam('473b54', bun, [(3.07, 47.26), (4.12, 49.12), (3.36, 51.7),
                                  (1.58, 53.42), (.27, 53.82)], [.09, .54, .47, .36, .045], .15, s)
        _grove_seam('393245', bun, [(.38, 47.32), (1.6, 49.12), (1.15, 51.7), (.27, 53.42)],
                    [.09, .34, .27, .036], .12, s)
