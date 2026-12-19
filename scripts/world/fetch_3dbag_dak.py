#!/usr/bin/env python3
"""The real roof of every building in the province from the 3D BAG LoD 2.2 roof planes (#1504, docs/GEBOUWEN-REALISME.md).

3D BAG by the 3D geoinformation research group, TU Delft, and 3DGI, https://3dbag.nl, CC BY 4.0 (credited in NOTICE.md,
docs/LICENTIES.md, docs/DATA-BRONNEN.md and the game's credits). Development data only: the game never fetches anything.

    python scripts/world/fetch_3dbag_dak.py --province             download, extract and merge (resumable; one tile at a time)
    python scripts/world/fetch_3dbag_dak.py --province --merge-only  merge the per-tile extracts already there (no network)
    python scripts/world/fetch_3dbag_dak.py --tile <file.gpkg>      extract one cached GeoPackage and print a summary
    options: --version v20250903, --scratch data/cache/3dbag-dak, --province-src <province.json.gz>, --limit N (tiles)

Per tile the official GeoPackage (data.3dbag.nl, the tile index's gpkg_download) goes to <scratch>/tmp, its tables `pand`
and `lod22_2d` (the roof planes: b3_azimut, b3_hellingshoek, b3_h_min, b3_h_max and the plane's outline) are read, and the
download is deleted again: only a small extract per tile stays in <scratch>/extract/<version>/. No geometry is kept; per pand
only a handful of numbers (DAK_COLS):

    id     BAG pand id (a number; no address, no owner: the pandlaag has none)
    rs     roof shape: 0 flat, 1 gable (zadeldak), 2 hip (schilddak), 3 mansard, 4 shed (lessenaar)
    eave   the eaves (goot) above the ground level, dm
    ridge  the ridge (nok) above the ground level, dm
    rd     the ridge's direction in the game's world frame, degrees 0..179 (x east, y south: rdnew.js); for a shed the
           direction of its high edge; null for a flat roof
    slope  the pitch of the main planes, degrees
    nok    the number of ridges (3D BAG b3_n_nok)
    flat   the share of the roof that is flat, percent

The merge is data/world/3dbag_dak.json.gz (committed, small; read by scripts/world/bag3d.mjs loadRoofs). Without it the
build falls back to the 3D BAG roof type (slanted/horizontal), OSM roof:shape and the generator's guess.
"""
import argparse
import gzip
import json
import math
import os
import shutil
import sqlite3
import sys
import tempfile
import time
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch_3dbag as F  # noqa: E402

ROOT = F.ROOT
OUT = os.path.join(ROOT, "data", "world", "3dbag_dak.json.gz")
DAK_COLS = ["id", "rs", "eave", "ridge", "rd", "slope", "nok", "flat"]
SHAPES = ["flat", "gable", "hip", "mansard", "shed"]
SLOPED = 12.0  # degrees: a plane steeper than this is part of a pitched roof


def ridge_world_deg(az):
    """the ridge of a plane facing azimuth `az` (degrees from north, clockwise, RD New) as a direction in the world frame
    (x = RD x, y = -RD y), 0..179 degrees from +x towards +y"""
    r = math.radians(az + 90.0)
    dx, dy = math.sin(r), -math.cos(r)  # RD (east, north) -> world (x, -y)
    return int(round(math.degrees(math.atan2(dy, dx)))) % 180


def classify(planes, n_nok=0):
    """planes: [(azimuth, slope, hmin, hmax, area)] of one pand -> dict(rs, eave_abs, ridge_abs, rd, slope, flat) or None"""
    total = sum(p[4] for p in planes)
    if total <= 0:
        return None
    sl = [p for p in planes if p[1] >= SLOPED and p[0] is not None]
    S = sum(p[4] for p in sl)
    flat_share = 1.0 - S / total
    top = max(p[3] for p in planes)
    if S < 0.3 * total or not sl:
        return {"rs": 0, "eave": top, "ridge": top, "rd": None, "slope": 0, "flat": flat_share}
    # the dominant axis: the area-weighted circular mean of 4 x azimuth (a gable's two sides and a hip's four agree on it)
    cx = sum(p[4] * math.cos(math.radians(4 * p[0])) for p in sl)
    cy = sum(p[4] * math.sin(math.radians(4 * p[0])) for p in sl)
    axis = (math.degrees(math.atan2(cy, cx)) / 4.0) % 90.0
    bins = [0.0, 0.0, 0.0, 0.0]
    for p in sl:
        k = int(round(((p[0] - axis) % 360.0) / 90.0)) % 4
        bins[k] += p[4]
    # the main pair of opposite sides, and the cross pair (a hip's ends)
    if bins[0] + bins[2] >= bins[1] + bins[3]:
        main, cross, main_az = (0, 2), (1, 3), axis
    else:
        main, cross, main_az = (1, 3), (0, 2), axis + 90.0
    mp = [p for p in sl if int(round(((p[0] - axis) % 360.0) / 90.0)) % 4 in main]
    side = [bins[main[0]], bins[main[1]]]
    if bins[cross[0]] > 0.07 * S and bins[cross[1]] > 0.07 * S and bins[cross[0]] + bins[cross[1]] > 0.18 * S:
        rs = 2
    elif min(side) > 0.15 * S:
        rs = 1
        steep = sum(p[4] for p in mp if p[1] >= 55.0)
        shallow = sum(p[4] for p in mp if p[1] <= 40.0)
        if steep > 0.2 * S and shallow > 0.2 * S:
            rs = 3
    else:
        rs = 4
        # a shed's high edge: the side its plane faces away from
        if side[1] > side[0]:
            main_az += 180.0
    ma = sum(p[4] for p in mp) or 1.0
    # the eaves: the area-weighted median of the low edges of the main planes; the ridge: their highest point
    lows = sorted((p[2], p[4]) for p in mp)
    acc, eave = 0.0, lows[0][0]
    for h, a in lows:
        acc += a
        if acc >= ma / 2:
            eave = h
            break
    ridge = max(p[3] for p in mp)
    slope = sum(p[1] * p[4] for p in mp) / ma
    return {"rs": rs, "eave": eave, "ridge": max(ridge, eave), "rd": ridge_world_deg(main_az), "slope": slope, "flat": flat_share}


def open_gpkg(path, td):
    """a cached tile (plain GeoPackage, gzip or zip) as a sqlite connection"""
    with open(path, "rb") as f:
        head = f.read(16)
    if head.startswith(b"SQLite format 3"):
        return sqlite3.connect(path)
    db = os.path.join(td, "t.gpkg")
    if head[:2] == b"\x1f\x8b":
        src = gzip.open(path, "rb")
    else:
        z = zipfile.ZipFile(path)
        src = z.open(next(n for n in z.namelist() if n.endswith(".gpkg")))
    with src, open(db, "wb") as f:
        shutil.copyfileobj(src, f, 1 << 20)
    return sqlite3.connect(db)


def extract(path, tmpdir=None):
    """the roof rows (DAK_COLS) of one tile"""
    rows = []
    with tempfile.TemporaryDirectory(dir=tmpdir) as td:
        con = open_gpkg(path, td)
        try:
            tables = {r[0] for r in con.execute("select table_name from gpkg_contents")}
            if "lod22_2d" not in tables or "pand" not in tables:
                return rows
            planes = {}
            for pid, az, sl, hmin, hmax, g in con.execute("select identificatie, b3_azimut, b3_hellingshoek, b3_h_min, b3_h_max, geom from lod22_2d"):
                if hmin is None or hmax is None or sl is None:
                    continue
                rings = F.wkb_rings(g)
                a = F.area_centroid(rings[0])[0] if rings else 0.0
                if a <= 0:
                    continue
                planes.setdefault(pid, []).append((az, sl, hmin, hmax, a))
            for pid, hg, nok, n_nok in con.execute("select identificatie, b3_h_maaiveld, b3_h_nok, b3_n_nok from pand"):
                if hg is None or pid not in planes:
                    continue
                c = classify(planes[pid], n_nok or 0)
                if not c:
                    continue
                ridge = nok if (nok is not None and c["rs"] and nok >= c["eave"]) else c["ridge"]
                eave = max(0.0, c["eave"] - hg)
                rows.append([int(str(pid).replace("NL.IMBAG.Pand.", "")), c["rs"], int(round(eave * 10)), int(round(max(eave, ridge - hg) * 10)),
                             c["rd"], int(round(c["slope"])), int(n_nok or 0), int(round(c["flat"] * 100))])
        finally:
            con.close()
    return rows


def summary(rows):
    n = len(rows) or 1
    by = [sum(1 for r in rows if r[1] == k) for k in range(len(SHAPES))]
    return ", ".join(f"{SHAPES[k]} {100 * by[k] / n:.1f} %" for k in range(len(SHAPES)))


def run_province(a):
    scratch = os.path.abspath(a.scratch)
    F.CACHE = scratch
    if a.province_src:
        F.PROV_SRC = os.path.abspath(a.province_src)
    version = a.version
    os.makedirs(os.path.join(scratch, version), exist_ok=True)
    tiles, rings = F.province_tiles(version)
    ex_dir = os.path.join(scratch, "extract", version)
    tmp_dir = os.path.join(scratch, "tmp")
    os.makedirs(ex_dir, exist_ok=True)
    os.makedirs(tmp_dir, exist_ok=True)
    print(f"{len(tiles)} tiles of 3D BAG {version} touch the province", flush=True)
    if not a.merge_only:
        for f in os.listdir(tmp_dir):  # leftovers of a stopped run
            p = os.path.join(tmp_dir, f)
            shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
        done = got = 0
        for tid, url, _box in tiles:
            name = tid.replace("/", "-")
            ex = os.path.join(ex_dir, name + ".json.gz")
            done += 1
            if os.path.exists(ex):
                continue
            if a.limit and got >= a.limit:
                break
            free = shutil.disk_usage(scratch).free
            if free < 5e9:
                print(f"stop: only {free / 1e9:.1f} GB free")
                break
            raw = os.path.join(tmp_dir, name + ".gpkg")
            t0 = time.time()
            F.get(url, raw)
            size = os.path.getsize(raw)
            try:
                rows = extract(raw, tmp_dir)
            finally:
                os.remove(raw)
            with gzip.open(ex + ".part", "wt", compresslevel=6, encoding="utf-8") as f:
                json.dump({"cols": DAK_COLS, "rows": rows}, f, separators=(",", ":"))
            os.replace(ex + ".part", ex)
            got += 1
            print(f"  [{done}/{len(tiles)}] {tid} {size / 1e6:.0f} MB, {len(rows)} roofs, {time.time() - t0:.0f} s", flush=True)
            time.sleep(0.5)
    merge(ex_dir, tiles, rings, version)


def merge(ex_dir, tiles, rings, version):
    want = {tid.replace("/", "-") for tid, _, _ in tiles}
    have = {f[:-8] for f in os.listdir(ex_dir) if f.endswith(".json.gz")}
    missing = sorted(want - have)
    if missing:
        print(f"{len(missing)} tiles not extracted yet (run again): {', '.join(missing[:6])}{' ...' if len(missing) > 6 else ''}")
    rows, seen = [], set()
    for name in sorted(want & have):
        with gzip.open(os.path.join(ex_dir, name + ".json.gz"), "rt", encoding="utf-8") as f:
            d = json.load(f)
        for r in d["rows"]:
            if r[0] in seen:
                continue
            seen.add(r[0])
            rows.append(r)
    rows.sort(key=lambda r: r[0])
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with gzip.GzipFile(OUT, "wb", compresslevel=9, mtime=0) as f:
        f.write(json.dumps({"version": version, "source": "3D BAG (TU Delft, 3DGI), CC BY 4.0", "cols": DAK_COLS, "shapes": SHAPES,
                            "tiles": len(want & have), "rows": rows}, separators=(",", ":")).encode())
    print(f"{len(rows)} roofs from {len(want & have)} tiles -> {os.path.relpath(OUT, ROOT)} ({os.path.getsize(OUT) / 1e6:.2f} MB): {summary(rows)}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--version", default="v20250903")
    ap.add_argument("--province", action="store_true")
    ap.add_argument("--merge-only", action="store_true")
    ap.add_argument("--tile")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--scratch", default=os.path.join(ROOT, "data", "cache", "3dbag-dak"))
    ap.add_argument("--province-src", default=None)
    a = ap.parse_args()
    if a.tile:
        rows = extract(a.tile)
        print(f"{len(rows)} roofs: {summary(rows)}")
        for r in rows[:8]:
            print("  ", dict(zip(DAK_COLS, r)))
        return
    if a.province:
        return run_province(a)
    ap.print_help()


if __name__ == "__main__":
    main()
