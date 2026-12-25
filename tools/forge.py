"""Sculpts the game's models from their plain parts, and packs them into one file.

  pip install bpy embreex scipy
  npm run build && node tools/capture.mjs dist/index.html /tmp/parts.json
  python3 tools/forge.py /tmp/parts.json src/scan/models.bin

Hard parts (armour, crates, girders) get their edges cut, so they catch the light and lose their paint.
Soft parts (skin, flesh, slime) are melted into one body, smoothed, and thinned out again.
Then every point looks around to see how much of the world is hidden from it.
"""
import json, struct, sys, time, zlib
import bpy, bmesh  # in this order
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree

SOFT = 0.3          # finishes softer than this are flesh
rng = np.random.default_rng(4)


def ball(nu, nv):
    """A round thing with no more sides than it needs."""
    v = [(0, .5, 0)] + [(np.sin(np.pi * j / nv) * np.cos(2 * np.pi * i / nu) * .5, np.cos(np.pi * j / nv) * .5, np.sin(np.pi * j / nv) * np.sin(2 * np.pi * i / nu) * .5) for j in range(1, nv) for i in range(nu)] + [(0, -.5, 0)]
    at = lambda j, i: 1 + (j - 1) * nu + i % nu
    f = [(0, at(1, i + 1), at(1, i)) for i in range(nu)] + [(at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i)) for j in range(1, nv - 1) for i in range(nu)] + [(len(v) - 1, at(nv - 1, i), at(nv - 1, i + 1)) for i in range(nu)]
    return np.array(v), f


def can(n):
    v = [(np.cos(2 * np.pi * i / n) * .5, y, np.sin(2 * np.pi * i / n) * .5) for y in (.5, -.5) for i in range(n)]
    return np.array(v), [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]


def shape(p, m):
    """Points and faces of one part, before cutting, in the model's own space. Also how deep to cut."""
    scale = np.linalg.norm(m[:3, :3], axis=0)
    if p['box']:
        w, h, d, r = p['box']; s = np.array([w, h, d]); full = s * scale
        v = np.array([(x, y, z) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * s
        return v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], (r or min(.03, full.min() * .2))
    if p['type'] == 'SphereGeometry' and abs(max(p['pos']) - .5) < 1e-3:
        big = scale.max(); v, f = ball(*((8, 6) if big < .12 or len(p['pos']) < 200 else (12, 8) if big < .3 or len(p['pos']) < 400 else (18, 12) if big < .9 else (28, 18))); return v, f, 0
    if p['type'] == 'CylinderGeometry' and len(p['pos']) > 200 and abs(max(p['pos']) - .5) < 1e-3:
        a = np.array(p['pos']).reshape(-1, 3); top, low = [np.hypot(q[:, 0], q[:, 2]).max() for q in (a[a[:, 1] > .49], a[a[:, 1] < -.49])]
        if abs(top - low) < 1e-3: big = max(scale[0], scale[2]); v, f = can(8 if big < .06 else 12 if big < .3 else 18 if big < .8 else 28); return v, f, min(.02, big * .07, scale[1] * .3)
    v = np.array(p['pos']).reshape(-1, 3); i = np.array(p['index'] if p['index'] else range(len(v))).reshape(-1, 3)
    key, first, inv = np.unique(np.round(v, 4), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); f = [tuple(t) for t in inv[i] if len(set(t)) == 3]
    q = v[first] * scale; thin = np.sort(np.ptp(q, axis=0)); return v[first], f, (min(.016, thin[0] * .12) if thin[0] > .02 else 0)


def solid(p, m, big, far=False):
    """One hard part with its edges cut. Gives triangles, and which of them are the cut edges."""
    v, f, cut = shape(p, m); bm = bmesh.new(); pts = [bm.verts.new(Vector((m @ np.append(q, 1))[:3])) for q in v]
    for t in f:
        try: bm.faces.new([pts[i] for i in t])
        except ValueError: pass
    if np.linalg.det(m[:3, :3]) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    if p['box'] or p['type'] in ('SphereGeometry', 'CylinderGeometry'): bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    if cut > .0025 and not far:
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .7]
        if sharp: bmesh.ops.bevel(bm, geom=sharp, offset=cut, offset_type='OFFSET', segments=1, profile=.5, affect='EDGES', clamp_overlap=True, material=1)
    if big and p['box']: # long things need points along them, or the shadows between them have nowhere to go
        for _ in range(0 if far else 2):
            long = [e for e in bm.edges if e.calc_length() > 2.0 and any(q.calc_area() > .6 for q in e.link_faces)]
            if not long: break
            bmesh.ops.subdivide_edges(bm, edges=long, cuts=1)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update()
    pos = np.array([q.co for q in bm.verts]).reshape(-1, 3); tri = np.array([[q.index for q in t.verts] for t in bm.faces]).reshape(-1, 3); worn = np.array([t.material_index == 1 for t in bm.faces]); bm.free()
    ok = np.linalg.norm(np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]]), axis=1) > 1e-9 if len(tri) else []; return pos, tri[ok], worn[ok]


def facing(pos, tri, crease=.5):
    """A direction for each corner of each triangle: smooth across gentle bends, with big faces in charge."""
    a, b, c = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]; n = np.cross(b - a, c - a); area = np.linalg.norm(n, axis=1) + 1e-12; u = n / area[:, None]
    corner = tri.ravel(); face = np.repeat(np.arange(len(tri)), 3); order = np.argsort(corner, kind='stable'); sc, sf = corner[order], face[order]
    start = np.searchsorted(sc, np.arange(len(pos))); count = np.bincount(sc, minlength=len(pos)); per = count[sc]; left = np.repeat(np.arange(len(sc)), per); right = start[sc][left] + (np.arange(len(left)) - np.repeat(np.cumsum(per) - per, per))
    ok = (u[sf[left]] * u[sf[right]]).sum(1) > crease; out = np.zeros((len(sc), 3)); np.add.at(out, left[ok], n[sf[right[ok]]]); back = np.empty_like(out); back[order] = out; l = np.linalg.norm(back, axis=1); bad = l < 1e-12; back[bad] = u[face[bad]]; l = np.linalg.norm(back, axis=1); back[l < .5e-12] = (0, 1, 0); l[l < .5e-12] = 1; return back / l[:, None]


def melt(parts, budget):
    """Flesh: everything soft becomes one body."""
    V, F, own, n = [], [], [], 0
    for k, (p, m) in enumerate(parts):
        v, f, _ = shape(p, m); v = (np.c_[v, np.ones(len(v))] @ m.T)[:, :3]; flip = np.linalg.det(m[:3, :3]) < 0; V.append(v)
        for t in f: F.append(tuple(i + n for i in (t[::-1] if flip else t))); own.append(k)
        n += len(v)
    V = np.concatenate(V); span = np.ptp(V, axis=0).max(); small = np.median([np.sort(np.linalg.norm(m[:3, :3], axis=0) if p['type'] == 'SphereGeometry' else [span])[0] for p, m in parts])
    voxel = float(np.clip(min(span / 80, small / 5), max(span / 190, .005), .12)); me = bpy.data.meshes.new('m'); me.from_pydata([Vector(v) for v in V], [], F); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); r = ob.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; s = ob.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 5
    def read():
        d = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(d); q = e.to_mesh(); q.calc_loop_triangles(); v = np.empty(len(q.vertices) * 3, np.float32); q.vertices.foreach_get('co', v); t = np.empty(len(q.loop_triangles) * 3, np.int32); q.loop_triangles.foreach_get('vertices', t); e.to_mesh_clear(); return v.reshape(-1, 3).astype(float), t.reshape(-1, 3)
    hv, ht = read()
    if len(ht) < 20: raise RuntimeError('nothing left after melting')
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, budget / len(ht)); lv, lt = read(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    hn = np.zeros_like(hv); fn = np.cross(hv[ht[:, 1]] - hv[ht[:, 0]], hv[ht[:, 2]] - hv[ht[:, 0]]); [np.add.at(hn, ht[:, k], fn) for k in range(3)]; hn /= np.linalg.norm(hn, axis=1)[:, None] + 1e-12
    tree = BVHTree.FromPolygons([Vector(v) for v in V], F); mine = np.array([own[h] if (h := tree.find_nearest(Vector(v))[2]) is not None else 0 for v in hv])
    _, near = cKDTree(hv).query(lv, k=min(8, len(hv))); near = near.reshape(len(lv), -1); nn = hn[near[:, :3]].sum(1); nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-12
    paint = np.sqrt(np.array([p['color'] for p, _ in parts]))[mine]
    # Nothing alive is one flat colour: blotches everywhere, and veins and folds on whatever is wet.
    wet = np.array([p['finish']['soft'] for p, _ in parts])[mine]; k = 9 / max(span, 1.0) ** .7; q = [Vector(v * k) for v in hv]; blot = np.array([noise.fractal(v, 1, 2, 4) for v in q]); paint *= (1 + .13 * np.clip(blot, -1, 1))[:, None]; paint[:, 1:] *= (1 - .07 * np.clip(blot + .2, 0, 1))[:, None]
    if wet.max() > .65:
        vein = np.array([1 - abs(noise.noise(v * .8 + Vector((noise.noise(v * 1.7), noise.noise(v * 1.7 + Vector((9, 2, 4))), noise.noise(v * 1.7 + Vector((3, 7, 1))))) * .7)) for v in q]); vein = np.clip((vein - .9) / .1, 0, 1) ** 1.5 * (wet > .65); paint *= (1 - vein[:, None] * np.array([.18, .5, .3]))
        up = (vein * .8 + blot * .5 * (wet > .65)) / k * .16; slope = np.zeros_like(hv); e1, e2 = hv[ht[:, 1]] - hv[ht[:, 0]], hv[ht[:, 2]] - hv[ht[:, 0]]; h1, h2 = up[ht[:, 1]] - up[ht[:, 0]], up[ht[:, 2]] - up[ht[:, 0]]; area = (fn * fn).sum(1) + 1e-18; grad = (np.cross(fn, e1) * h2[:, None] - np.cross(fn, e2) * h1[:, None]) / area[:, None]; [np.add.at(slope, ht[:, i], grad) for i in range(3)]; slope /= np.bincount(ht.ravel(), minlength=len(hv))[:, None] + 1e-9
        rough = hn - slope; rough /= np.linalg.norm(rough, axis=1)[:, None] + 1e-12; nn = rough[near[:, :3]].sum(1); nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-12
    paint = np.clip(paint, 0, 1)[near[:, :4]].mean(1); return lv, lt, nn, mine[near[:, 0]], paint


def rays(n):
    i = np.arange(n) + .5; r = np.sqrt(i / n); a = i * 2.39996323; return np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - i / n)]


def hidden(P, N, pos, tri, reach, stands):
    """How open the view is from each point, 0 to 1."""
    scene = rtcore_scene.EmbreeScene(); q = pos[tri].astype(np.float32)
    if stands: lo, hi = pos.min(0) - 6, pos.max(0) + 6; q = np.concatenate([q, np.array([[[lo[0], 0, lo[2]], [hi[0], 0, lo[2]], [hi[0], 0, hi[2]]], [[lo[0], 0, lo[2]], [hi[0], 0, hi[2]], [lo[0], 0, hi[2]]]], np.float32)])
    TriangleMesh(scene, q); H = rays(48); t = np.where(np.abs(N[:, :1]) > .9, [[0, 1, 0]], [[1, 0, 0]]); t = np.cross(t, N); t /= np.linalg.norm(t, axis=1)[:, None]; b = np.cross(N, t)
    spin = rng.random(len(P)) * 6.283; out = np.zeros(len(P)); o = (P + N * max(.004, reach * .008)).astype(np.float32)
    for x, y, z in H:
        cx, cy = x * np.cos(spin) - y * np.sin(spin), x * np.sin(spin) + y * np.cos(spin); d = (t * cx[:, None] + b * cy[:, None] + N * z).astype(np.float32); far = np.asarray(scene.run(o, d, dists=np.full(len(P), reach, np.float32), query='DISTANCE')); out += np.clip(far / reach, 0, 1) ** .8
    return out / len(H)


def forge(parts, far=False):
    parts = [(p, np.array(p['matrix'], float).reshape(4, 4).T) for p in parts]; soft = [q for q in parts if q[0]['finish']['soft'] >= SOFT and q[0]['finish']['glow'] < .3]; hard = [q for q in parts if not (q[0]['finish']['soft'] >= SOFT and q[0]['finish']['glow'] < .3)]
    reach = lambda q: np.ptp((np.c_[(a := np.array(q[0]['pos']).reshape(-1, 3)), np.ones(len(a))] @ q[1].T)[:, :3], axis=0).max()
    if far: hard = [q for q in hard if reach(q) > .3]
    span = np.ptp(np.concatenate([(np.c_[(a := np.array(p['pos']).reshape(-1, 3)), np.ones(len(a))] @ m.T)[:, :3] for p, m in parts]), axis=0).max(); P, N, Q, C, E, M, n = [], [], [], [], [], [], 0; mats = []
    def row(f, grain=None): b = lambda x: int(round(min(1, max(0, x)) * 255)); r = [f['grain'], b(f['rough']), b(f['metal']), b(f['glow']), b(f['soft']), b(f['dirt'])]; mats.append(r) if r not in mats else 0; return mats.index(r)
    for p, m in hard:
        v, t, worn = solid(p, m, span > 6 and len(parts) < 150, far)
        if not len(t): continue
        c = t.ravel(); P.append(v[c]); N.append(facing(v, t)); k = len(c); Q.append(np.repeat(worn * p['finish']['wear'], 3)); C.append(np.tile(np.sqrt(p['color']), (k, 1))); M.append(np.full(k, row(p['finish'])))
    heaps = [] # flesh melts together with its own colour, so a white apron stays crisp on a red belly
    for q in soft:
        c = np.sqrt(np.array(q[0]['color'])); home = next((h for h in heaps if np.linalg.norm(h[0] - c) < .42), None)
        if home: home[1].append(q)
        else: heaps.append((c, [q]))
    for _, soft in heaps:
        size = sum(len(shape(p, m)[1]) * (1 if p['type'] != 'SphereGeometry' else 1.6) for p, m in soft)
        try: v, t, nn, mine, paint = melt(soft, int(np.clip(size * (2.2 if max(p['finish']['soft'] for p, _ in soft) > .65 and len(soft) < 12 else 1.1), min(260, size), 6000 if span < 6 or span > 12 else 3000) * (.3 if far else 1)))
        except RuntimeError: # too flat to melt
            for p, m in soft: v, t, worn = solid(p, m, False, far); c = t.ravel(); k = len(c); P.append(v[c]); N.append(facing(v, t)); Q.append(np.zeros(k)); C.append(np.tile(np.sqrt(p['color']), (k, 1))); M.append(np.full(k, row(p['finish'])))
            continue
        c = t.ravel(); rows = np.array([row(p['finish']) for p, _ in soft]); P.append(v[c]); N.append(nn[c]); Q.append(np.zeros(len(c))); C.append(paint[c]); M.append(rows[mine[t[:, 0]]].repeat(3))
    P, N, Q, C, M = map(np.concatenate, (P, N, Q, C, M)); tri = np.arange(len(P)).reshape(-1, 3); fn = np.abs(N.reshape(-1, 3, 3).sum(1)); side = np.where((fn[:, 0] > fn[:, 1]) & (fn[:, 0] > fn[:, 2]), 0, np.where(fn[:, 1] > fn[:, 2], 1, 2)).repeat(3)
    lo = P.min(0); step = max(np.ptp(P, axis=0).max() / 16000, 1e-5); pi = np.round((P - lo) / step).astype(int); o = N / np.abs(N).sum(1)[:, None]; neg = o[:, 2] < 0; sg = np.where(o[:, :2] < 0, -1, 1); oct_ = np.where(neg[:, None], (1 - np.abs(o[:, 1::-1])) * sg, o[:, :2]); ni = np.round(oct_ * 255).astype(int) * 4
    key = np.c_[pi, ni, M, np.round(C * 63).astype(int) * 4, np.round(Q * 255).astype(int), side]; _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    seen = {}; ix = [seen.setdefault(i, len(seen)) for i in inv.tolist()]; keep = first[np.array(list(seen))]
    lowest = lo[1]; open_ = hidden(P[keep], N[keep], P, tri, float(np.clip(span * .35, .25, 1.6)), -.3 < lowest < .2); ao = np.round(255 * np.minimum(1, .06 + 1.02 * open_)).astype(np.uint8); return key[keep], np.array(ix), ao, lo, step, mats


def stretch(parts):
    """How long a model is, along the way he runs."""
    z = np.concatenate([(np.array(p['matrix'], float).reshape(4, 4).T @ np.c_[(a := np.array(p['pos']).reshape(-1, 3)), np.ones(len(a))].T)[2] for p in parts]); x = np.concatenate([(np.array(p['matrix'], float).reshape(4, 4).T @ np.c_[(a := np.array(p['pos']).reshape(-1, 3)), np.ones(len(a))].T)[0] for p in parts]); return max(np.ptp(z), np.ptp(x))


def stream(a):
    a = np.asarray(a, np.int64); d = np.diff(a, prepend=0); d = ((d + 32768) & 65535) - 32768; z = ((d << 1) ^ (d >> 63)) & 65535; return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()


def main(src, out, only=None):
    models = json.load(open(src)); head, body, tris, was, t0 = {}, b'', 0, 0, time.time()
    # Long stretches of scenery are also needed from far away, with less on them.
    jobs = [(k, key + tail, parts, bool(tail)) for k, (key, parts) in enumerate(models) for tail in ('', '~') if not tail or 6 < stretch(parts) < 12]
    for k, key, parts, far in jobs:
        if only and str(k) not in only.split(','): continue
        try: v, ix, ao, lo, step, mats = forge(parts, far)
        except Exception as e: print('left alone', k, key, type(e).__name__, e); continue
        top = np.maximum.accumulate(np.r_[-1, ix])[:-1] + 1; gap = top - ix; assert gap.max() < 65536
        head[key] = dict(v=len(v), i=len(ix), lo=[round(float(x), 5) for x in lo], step=float('%.6g' % step), mats=mats, at=len(body))
        body += b''.join([stream(v[:, 0]), stream(v[:, 1]), stream(v[:, 2]), stream(v[:, 3]), stream(v[:, 4]), (gap & 255).astype(np.uint8).tobytes(), (gap >> 8).astype(np.uint8).tobytes(), v[:, 5].astype(np.uint8).tobytes(), ao.tobytes(), v[:, 9].astype(np.uint8).tobytes(), v[:, 10].astype(np.uint8).tobytes(), np.clip(v[:, 6:9], 0, 255).astype(np.uint8).T.tobytes()])
        tris += len(ix) // 3; n = sum((len(p['index']) if p['index'] else len(p['pos']) // 3) // 3 for p in parts)
        if len(ix) // 3 > 6000 or only: print('  big:' if not only else '  ', k, key, n, 'was', len(ix) // 3, 'now')
        if k % 20 == 0: print(k, len(parts), 'parts', len(ix) // 3, 'triangles', len(v), 'points', round(time.time() - t0), 's', flush=True)
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); z = zlib.compress(struct.pack('<I', len(h)) + h + body, 9); open(out, 'wb').write(z); print(len(head), 'models', tris, 'triangles', len(z) // 1024, 'KB', round(time.time() - t0), 's')


main(*sys.argv[1:])
