"""Separates each trainer's arms from the body, for every view of the five original trainers, so a hand never drags
the hip with it and the body behind a swinging arm is whole.
- What is arm: every part of the picture that moves differently when the body is posed without its arms (the rig's
  frames with and without arms), so the hand and the shoulder join are included.
- The arm picture: the cut-out with only the arm showing (<view>-arm.png); the arm layer moves with the arm.
- The body picture: the cut-out with the arm painted over by what is round it (<view>-body.png); there is body behind
  the arm wherever there is body on both sides of it in the same row (torso, hip, shorts), and none where the arm hung
  clear of the body. The body layer never follows the arms.
- <view>-layers.json: the triangles of the arm layer."""
import json, pathlib
import numpy as np
import cv2

SP = pathlib.Path(__file__).parent
for cid in ('kai', 'coral', 'tobin', 'wren', 'hale'):
    data = json.load(open(SP / 'v3' / f'{cid}.json', encoding='utf-8'))
    for view, v in data.items():
        if not v:
            continue
        img = cv2.imread(str(SP / 'v3' / cid / f'{view}.png'), cv2.IMREAD_UNCHANGED)
        h, w = img.shape[:2]
        rest = np.array(v['rest']).reshape(-1, 2)
        near = np.array(v['near']).reshape(len(v['near']), -1, 2)
        body = np.array(v['body']).reshape(len(v['body']), -1, 2)
        moved = np.abs(near - body).max(axis=(0, 2)) > 1.0          # per vertex: does an arm move it at all
        tri = np.array(v['tri']).reshape(-1, 3)
        arm_tri = tri[moved[tri].any(axis=1)]
        # the arm's own pixels: its triangles at rest, a little softened at the edge
        mask = np.zeros((h, w), np.uint8)
        for t in arm_tri:
            cv2.fillConvexPoly(mask, np.round(rest[t]).astype(np.int32), 255)
        core = cv2.erode(mask, np.ones((3, 3), np.uint8))
        bgr, alpha = img[:, :, :3], img[:, :, 3]
        arm = img.copy()
        arm[:, :, 3] = (alpha.astype(np.float32) * (cv2.GaussianBlur(mask, (5, 5), 0) / 255.0)).astype(np.uint8)
        cv2.imwrite(str(SP / 'v3' / cid / f'{view}-arm.png'), arm)
        # the body behind it
        hole = cv2.dilate(mask, np.ones((7, 7), np.uint8))
        filled = cv2.inpaint(bgr, hole, 11, cv2.INPAINT_TELEA)
        solid = (alpha > 128) & (hole == 0)
        new_alpha = alpha.copy()
        if view == 'side':
            # in profile the arm lies over the torso: the body behind it spans the torso's width in that row; where
            # the arm (or what it holds) reaches the outline, the width carries on from the rows above and below
            ext = []
            for y in range(h):
                xs = np.nonzero(solid[y])[0]
                hx = np.nonzero(hole[y] > 0)[0]
                if not hx.size:
                    ext.append(None); continue
                if xs.size and xs.min() < hx.min() and xs.max() > hx.max():
                    ext.append((xs.min(), xs.max()))
                else:
                    ext.append('?')
            known = [y for y, e in enumerate(ext) if isinstance(e, tuple)]
            for y in range(h):
                if ext[y] is None:
                    continue
                if ext[y] == '?':
                    up = max([k for k in known if k < y], default=None); dn = min([k for k in known if k > y], default=None)
                    if up is None and dn is None:
                        continue
                    if up is None: lo, hi = ext[dn]
                    elif dn is None: lo, hi = ext[up]
                    else:
                        f = (y - up) / (dn - up)
                        lo = ext[up][0] + (ext[dn][0] - ext[up][0]) * f; hi = ext[up][1] + (ext[dn][1] - ext[up][1]) * f
                else:
                    lo, hi = ext[y]
                cols = np.nonzero(hole[y] > 0)[0]
                new_alpha[y, cols] = np.where((cols >= lo) & (cols <= hi), 255, 0)
            # the colours behind the arm: in each row, the cloth just beside the arm on either side (past the dark
            # outline), blended across; rows with cloth on one side only take that side's colour
            lum = bgr.astype(np.float32).mean(axis=2)
            good = solid & (lum > 70)
            fill = bgr.astype(np.float32).copy()
            for y in range(h):
                cols = np.nonzero(hole[y] > 0)[0]
                if not cols.size:
                    continue
                gx = np.nonzero(good[y])[0]
                left = gx[gx < cols.min()]; right = gx[gx > cols.max()]
                cl = bgr[y, left[-4:]].astype(np.float32).mean(axis=0) if left.size else None
                cr = bgr[y, right[:4]].astype(np.float32).mean(axis=0) if right.size else None
                if cl is None and cr is None:
                    continue
                if cl is None: cl = cr
                if cr is None: cr = cl
                f = (cols - cols.min()) / max(1, cols.max() - cols.min())
                fill[y, cols] = cl[None, :] * (1 - f[:, None]) + cr[None, :] * f[:, None]
            blur = cv2.GaussianBlur(fill, (1, 9), 0)
            filled = np.where(hole[:, :, None] > 0, blur, bgr).astype(np.uint8)
            soft = cv2.GaussianBlur(new_alpha, (5, 5), 0)
            new_alpha = np.where(hole > 0, soft, new_alpha).astype(np.uint8)
            cv2.imwrite(str(SP / 'v3' / cid / f'{view}-body.png'), np.dstack([filled, new_alpha]))
            json.dump({'arm_tri': arm_tri.flatten().tolist()}, open(SP / 'v3' / cid / f'{view}-layers.json', 'w'))
            continue
        for y in range(h):
            row = hole[y] > 0
            if not row.any():
                continue
            xs = np.nonzero(solid[y])[0]
            new_alpha[y, row] = 0
            if xs.size:
                lo, hi = xs.min(), xs.max()
                cols = np.nonzero(row)[0]
                inside = cols[(cols > lo) & (cols < hi)]
                new_alpha[y, inside] = 255
        # smooth the new edge a little, only inside the painted area
        soft = cv2.GaussianBlur(new_alpha, (5, 5), 0)
        new_alpha = np.where(hole > 0, soft, new_alpha).astype(np.uint8)
        cv2.imwrite(str(SP / 'v3' / cid / f'{view}-body.png'), np.dstack([filled, new_alpha]))
        json.dump({'arm_tri': arm_tri.flatten().tolist()}, open(SP / 'v3' / cid / f'{view}-layers.json', 'w'))
    print('ok', cid)
