namespace Gde.Baker.Models;

/// <summary>
/// landmarks/herocity2_kit.js: one builder for the large buildings of the city on their real outline, driven by a style per
/// building. The generator yields of the JavaScript have no meaning here.
/// </summary>
internal sealed class CityModels : IModelPackage
{
    public void Register(ModelRegistry models)
    {
        foreach (var (id, building) in CityData.All)
            models.Hero("hero:" + id, (b, _) => new CityKit(b, building).Build(), (b, _) => new CityKit(b, building).Far());
    }
}

internal sealed class CityKit(HeroBuilder b, CityBuilding building)
{
    private const int Plain = HeroBuilder.Plain, Glass = HeroBuilder.Glass, Metal = HeroBuilder.Metal, Lit = HeroBuilder.Lit;

    private readonly CitySite _site = building.Site;
    private readonly List<V2> _poly = building.Site.Poly.Select(q => new V2(q[0], q[1])).ToList();
    private CityStyle _style = building.Style;

    private double SeedOf => Jm.Round(Math.Abs(_site.C[0] * 3 + _site.C[1])) % 997 + 1;

    // --- parts

    // the closed prism of a polygon from y0 to y1; the outline of the site keeps the triangulation stored with it
    private void Prism(List<V2> poly, double y0, double y1, int colour, int group, double vary = 0.05)
    {
        if (y1 - y0 < 1e-3) return;
        var tris = ReferenceEquals(poly, _poly) && _site.Tri is { } stored
            ? stored.Select(t => (t[0], t[1], t[2])).ToList()
            : HeroKit.Triangulate(poly);
        var t = new List<V3>();
        static V3 P(V2 q, double y) => new(q.X, y, q.Y);
        foreach (var (i, j, k) in tris)
        {
            t.AddRange([P(poly[i], y1), P(poly[k], y1), P(poly[j], y1)]);
            t.AddRange([P(poly[i], y0), P(poly[j], y0), P(poly[k], y0)]);
        }
        for (var i = 0; i < poly.Count; i++)
        {
            V2 a = poly[i], c = poly[(i + 1) % poly.Count];
            if (Jm.Hypot(a.X - c.X, a.Y - c.Y) < 1e-9) continue;
            t.AddRange([P(a, y0), P(c, y0), P(c, y1), P(a, y0), P(c, y1), P(a, y1)]);
        }
        b.Solid(t, HeroBuilder.Rgb(colour, poly[0].X * 3.1 + poly[0].Y * 1.7 + y0 * 5, vary), group);
    }

    // a closed ring solid between two vertex aligned polygons
    private void Ring(List<V2> outer, List<V2> inner, double y0, double y1, int colour, int group, double vary = 0.04)
    {
        if (y1 - y0 < 1e-3) return;
        var n = outer.Count;
        var t = new List<V3>();
        static V3 P(V2 q, double y) => new(q.X, y, q.Y);
        for (var i = 0; i < n; i++)
        {
            var j = (i + 1) % n;
            V3 o0 = P(outer[i], y0), o1 = P(outer[j], y0), o2 = P(outer[j], y1), o3 = P(outer[i], y1);
            V3 i0 = P(inner[i], y0), i1 = P(inner[j], y0), i2 = P(inner[j], y1), i3 = P(inner[i], y1);
            t.AddRange([o0, o1, o2, o0, o2, o3]);
            t.AddRange([i0, i2, i1, i0, i3, i2]);
            t.AddRange([o3, o2, i2, o3, i2, i3]);
            t.AddRange([o0, i1, o1, o0, i0, i1]);
        }
        b.Solid(t, HeroBuilder.Rgb(colour, outer[0].X * 3.7 + outer[0].Y * 1.3 + y0 * 2.1, vary), group);
    }

    private void Eb(Frame f, double a0, double a1, double y0, double y1, double d0, double d1, int colour, int group = Plain)
    {
        if (a1 - a0 > 0.02 && y1 - y0 > 0.02) b.Fbox(f, a0, a1, y0, y1, d0, d1, colour, group, 0.03);
    }

    private static int LitGroup(Frame f, double a, double y) =>
        Jm.Hash2(a * 0.71 + y * 1.37, f.O.X * 0.53 + f.O.Z * 0.29 - y * 0.29) < 0.36 ? Lit : Glass;

    // a ring band outside the wall (nothing when the outline cannot be offset)
    private void Band(List<V2> poly, double y0, double y1, double r, int colour, int group = Plain)
    {
        if (CityPlan.Offset(poly, r) is { } outer) Ring(outer, poly, y0, y1, colour, group);
    }

    // --- facade

    // the windows of one edge, one floor zone
    private void Bays(Frame f, double fy0, double fy1, int detail)
    {
        var s = _style;
        double length = f.Len, m = 0.55, r = s.Relief;
        var w = s.Win;
        var avail = length - 2 * m;
        if (avail < 1.6) return;
        var fh = fy1 - fy0;
        if (s.Mode == "ribbon")
        {
            var rh = Math.Min(w.H, fh - 0.9);
            var ry = fy0 + (fh - rh) / 2 + 0.1;
            Eb(f, 0.3, length - 0.3, ry, ry + rh, 0, 0.05, s.Glass, LitGroup(f, 0.3, ry));
            if (detail >= 2)
            {
                var nm = (int)Math.Max(1, Jm.Round(avail / w.Pitch));
                for (var k = 0; k <= nm; k++)
                {
                    var a = m + avail * k / nm;
                    Eb(f, a - 0.04, a + 0.04, ry, ry + rh, 0.05, 0.13, s.Frame);
                }
            }
            return;
        }
        if (s.Mode == "curtain")
        {
            var nc = (int)Math.Max(1, Jm.Round(avail / w.Pitch));
            var cw = avail / nc;
            for (var c = 0; c < nc; c++)
            {
                var a0 = m + c * cw;
                if (LitGroup(f, a0, fy0) == Lit) Eb(f, a0 + 0.06, a0 + cw - 0.06, fy0 + 0.1, fy1 - 0.1, 0, 0.04, s.Glass, Lit);
                if (c > 0) Eb(f, a0 - 0.04, a0 + 0.04, fy0, fy1, 0, r * 0.6, s.Trim, Metal);
                if (detail >= 2 && cw > 1.2) Eb(f, a0 + 0.06, a0 + cw - 0.06, fy0 + fh * 0.55, fy0 + fh * 0.55 + 0.05, 0.04, 0.1, s.Frame, Metal);
            }
            return;
        }
        if (s.Mode == "blind")
        {
            var nr = (int)Math.Max(1, Jm.Round(avail / 3));
            for (var k = 0; k <= nr; k++)
            {
                var a = m + avail * k / nr;
                Eb(f, a - 0.09, a + 0.09, fy0, fy1, 0, r * 0.7, s.Trim);
            }
            return;
        }
        // punched
        var nb = (int)Math.Max(1, Math.Floor(avail / w.Pitch));
        var span = avail / nb;
        double ww = Math.Min(w.W, span - 0.7), wh = Math.Min(w.H, fh - w.Sill - 0.45), sy = fy0 + w.Sill;
        if (ww < 0.5 || wh < 0.6) return;
        var prev = m;
        for (var c = 0; c < nb; c++)
        {
            var wa = m + span * c + (span - ww) / 2;
            Eb(f, prev, wa, sy, fy1, 0, r, s.Wall, s.WallGroup); // pier
            Eb(f, wa, wa + ww, sy + wh, fy1, 0, r, s.Wall, s.WallGroup); // lintel zone
            Eb(f, wa - 0.08, wa + ww + 0.08, sy - 0.1, sy, 0, r + 0.08, s.Trim); // sill
            Eb(f, wa, wa + ww, sy, sy + wh, 0, 0.05, s.Glass, LitGroup(f, wa, sy)); // pane
            if (detail >= 2)
            {
                double mid = wa + ww / 2, ty = sy + wh * 0.62;
                Eb(f, mid - 0.03, mid + 0.03, sy, ty - 0.025, 0.05, 0.1, s.Frame);
                Eb(f, mid - 0.03, mid + 0.03, ty + 0.025, sy + wh, 0.05, 0.1, s.Frame);
                Eb(f, wa, mid - 0.03, ty - 0.025, ty + 0.025, 0.05, 0.1, s.Frame);
                Eb(f, mid + 0.03, wa + ww, ty - 0.025, ty + 0.025, 0.05, 0.1, s.Frame);
            }
            if (detail >= 4) // glazing bars and a keystone
            {
                foreach (var q in (ReadOnlySpan<double>)[1.0 / 3, 2.0 / 3]) Eb(f, wa + ww * q - 0.02, wa + ww * q + 0.02, sy, sy + wh, 0.05, 0.1, s.Frame);
                foreach (var q in (ReadOnlySpan<double>)[0.3, 0.8]) Eb(f, wa, wa + ww, sy + wh * q - 0.02, sy + wh * q + 0.02, 0.05, 0.1, s.Frame);
                Eb(f, wa + ww / 2 - 0.12, wa + ww / 2 + 0.12, sy + wh + 0.02, sy + wh + 0.4, r, r + 0.06, s.Trim);
                foreach (var q in (ReadOnlySpan<double>)[0.12, 0.88]) Eb(f, wa + ww * q - 0.07, wa + ww * q + 0.07, sy - 0.1 - 0.25, sy - 0.1, 0.04, r + 0.04, s.Trim);
            }
            if (detail >= 3) // jambs
            {
                Eb(f, wa, wa + 0.1, sy, sy + wh, 0.05, 0.11, s.Trim);
                Eb(f, wa + ww - 0.1, wa + ww, sy, sy + wh, 0.05, 0.11, s.Trim);
            }
            prev = wa + ww;
        }
        Eb(f, prev, length - m, sy, fy1, 0, r, s.Wall, s.WallGroup);
    }

    // the facade of a polygon between y0 and y1: floor rings and the bays of every edge
    private void Facade(List<V2> poly, double y0, double y1, int detail, bool noFirstBand = false, double minY = -1)
    {
        var s = _style;
        var frames = CityPlan.EdgeFrames(poly);
        var nf = (int)Math.Max(1, Jm.Round((y1 - y0) / s.FloorH));
        double fh = (y1 - y0) / nf, r = s.Relief;
        void Bnd(double ya, double yb, double rr, int colour, int group = Plain)
        {
            if (yb > Math.Max(ya, minY) + 0.02) Band(poly, Math.Max(ya, minY), yb, rr, colour, group);
        }
        var w = s.Win;
        for (var f = 0; f < nf; f++)
        {
            double fy0 = y0 + f * fh, fy1 = fy0 + fh;
            if (s.Mode == "punched")
            {
                var sy = fy0 + w.Sill;
                if (f > 0 || !noFirstBand) Bnd(fy0, sy - 0.1, r, s.Trim);
            }
            else if (s.Mode == "ribbon")
            {
                var wh = Math.Min(w.H, fh - 0.9);
                var sy = fy0 + (fh - wh) / 2 + 0.1;
                Bnd(fy0, sy, r, s.Trim);
                Bnd(sy + wh, fy1, r, s.Trim);
            }
            else if (s.Mode == "curtain") Bnd(fy0, fy0 + 0.45, r * 0.8, s.Trim, Metal);
            else if (s.Mode == "blind" && f == 0) Bnd(fy0, fy0 + 1.0, r * 0.6, s.Trim);
            var zy0 = s.Mode == "curtain" ? fy0 + 0.45 : fy0;
            foreach (var (_, frame) in frames)
                if (frame.Len >= 3.2) Bays(frame, Math.Max(zy0, minY), fy1, detail);
        }
    }

    // a door, steps and a canopy on two posts
    private void Entrance(double yBase, int detail)
    {
        var s = _style;
        if (s.Entrance is not { } e) return;
        var frames = CityPlan.EdgeFrames(_poly);
        double w = e.W ?? 3.2, need = w + 2.2, c;
        Frame f;
        var found = _site.Ent is { } ent ? frames.FirstOrDefault(q => q.I == ent.E).F : null;
        if (found is not null && found.Len >= need)
        {
            f = found;
            c = Math.Max(need / 2, Math.Min(found.Len - need / 2, _site.Ent!.A));
        }
        else
        {
            var longest = frames.Where(q => q.F.Len >= 8).Select(q => q.F).ToList();
            if (longest.Count == 0) return;
            f = e.Edge is not { } edge ? longest.Aggregate((a, q) => q.Len > a.Len ? q : a) : longest[Math.Min(edge, longest.Count - 1)];
            c = f.Len * (e.At ?? 0.5);
        }
        var dh = Math.Min(3.0, yBase > 0 ? yBase - 0.8 : 2.8);
        Eb(f, c - w / 2, c + w / 2, 0, dh, 0, 0.1, HeroKit.Door);
        if (detail >= 2) Eb(f, c - 0.03, c + 0.03, 0.1, dh - 0.1, 0.1, 0.16, s.Frame);
        Eb(f, c - w / 2 - 0.6, c + w / 2 + 0.6, 0, 0.16, 0.1, 1.3, s.Trim);
        if (e.Canopy != false)
        {
            var cy = dh + 0.35;
            Eb(f, c - w / 2 - 0.5, c + w / 2 + 0.5, cy, cy + 0.2, 0.1, 2.4, HeroKit.Steel, Metal);
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
            {
                var a = c + side * (w / 2 + 0.2);
                double x = f.O.X + f.U.X * a + f.N.X * 2.1, z = f.O.Z + f.U.Z * a + f.N.Z * 2.1;
                b.Frus(x, 0.16, z, 0.1, 0.1, cy - 0.16, b.Sides(10), HeroKit.Steel, Metal);
            }
        }
    }

    // balconies on the long edges
    private void Balconies(double y0, double y1, int detail)
    {
        var s = _style;
        if (s.Balcony is not { } bc) return;
        var nf = (int)Math.Max(1, Jm.Round((y1 - y0) / s.FloorH));
        double fh = (y1 - y0) / nf, r = s.Relief;
        foreach (var (_, f) in CityPlan.EdgeFrames(_poly))
        {
            if (f.Len < (bc.MinEdge ?? 9)) continue;
            var nb = (int)Math.Max(1, Math.Floor((f.Len - 2) / ((bc.W + (bc.Gap ?? 2.4)) * s.Pm)));
            var span = (f.Len - 2) / nb;
            for (var floor = bc.FromFloor ?? 1; floor < nf; floor += bc.Step ?? 1)
            {
                var fy = y0 + floor * fh;
                for (var c = 0; c < nb; c++)
                {
                    if (bc.Skip is { } skip and not 0 && Jm.Hash2(c * 3.1 + floor, f.O.X + f.O.Z) < skip) continue;
                    var a = 1 + span * c + (span - bc.W) / 2;
                    Eb(f, a, a + bc.W, fy, fy + 0.18, r, bc.Depth, s.Trim);
                    if (detail >= 2) Eb(f, a, a + bc.W, fy + 0.18, fy + 1.1, bc.Depth - 0.06, bc.Depth, s.Glass, Glass);
                }
            }
        }
    }

    // roof: parapet ring, plant boxes, the lift overrun up to the real height, a mast
    private void RoofTop(double roofY, int detail, double seed)
    {
        var s = _style;
        var h = _site.H;
        var parapet = s.Roof.Parapet ?? 0.7;
        if (CityPlan.Offset(_poly, -0.28) is { } inner) Ring(_poly, inner, roofY, roofY + parapet, s.Trim, Plain);
        var hasHouse = h - roofY > 0.8;
        var hh = hasHouse ? h - roofY : 0;
        var spots = CityPlan.RoofSpots(_poly, 3.6, 3.6, 1.6, (int)(1 + Jm.Round(s.Plant / 2.0)), seed);
        if (hasHouse && spots.Count > 0)
        {
            double x = spots[0].X, z = spots[0].Y;
            var mastH = s.Mast ? Math.Max(0, hh - 3.4) : 0;
            b.Blk(x, roofY, z, 3.6, hh - mastH, 3.6, 0, HeroKit.Stone, Plain, 0.05);
            if (mastH > 1) b.Frus(x, h - mastH, z, 0.22, 0.04, mastH, b.Sides(8), HeroKit.Steel, Metal);
        }
        else if (hasHouse)
        {
            var c = Centroid();
            if (CityPlan.PointInPoly(c.X, c.Y, _poly)) b.Blk(c.X, roofY, c.Y, 2.4, hh, 2.4, 0, HeroKit.Stone, Plain, 0.05);
        }
        if (!b.Hero) return;
        var units = CityPlan.RoofSpots(_poly, 2.6, 1.6, 0.9, s.Plant + 2, seed + 7)
            .Where(u => !spots.Take(1).Any(q => Math.Abs(q.X - u.X) < 5.5 && Math.Abs(q.Y - u.Y) < 5.5)).ToList();
        var room = h - roofY - 0.3; // plant boxes never poke above the real height
        if (room < 0.7) return;
        foreach (var u in units.Take(s.Plant))
        {
            var uh = Math.Min(room - (detail >= 2 ? 0.2 : 0), 1.0 + Jm.Hash2(u.X, u.Y) * 1.1);
            b.Blk(u.X, roofY, u.Y, 2.6, uh, 1.6, 0, HeroKit.Steel, Metal, 0.06);
            if (detail >= 2) b.Frus(u.X, roofY + uh, u.Y, 0.5, 0.5, 0.18, b.Sides(12), HeroKit.Charcoal, Metal);
        }
    }

    private V2 Centroid()
    {
        double x = 0, z = 0;
        foreach (var p in _poly)
        {
            x += p.X / _poly.Count;
            z += p.Y / _poly.Count;
        }
        return new(x, z);
    }

    // --- pitched roof

    private sealed record Spec(CityRoofPlan Plan, double H, double RoofY, V2? House, double[] Heights, bool Hip);

    // a pitched roof on the eaves of the data with the ridge at the real height; null for a flat roof
    private Spec? RoofSpec()
    {
        var h = _site.H;
        var rd = _site.Rd;
        var shape = rd is not null ? rd[0] ?? 0 : _site.Rc == "slanted" && h <= 24 && (_site.H50 is not { } m || m == 0 || h - m >= 1.2) ? 1 : 0;
        var eave = rd is not null && rd[1] > 0 ? rd[1]!.Value : _site.H50 is { } h50 and not 0 ? 2 * h50 - h : 0;
        if (_style.Roof.Kind == "flat" || !(shape >= 1) || !(h - eave >= 0.8)) return null;
        if (_site.Rp is not { } plan || !(plan.Cover >= 0.6)) return null;
        var half = plan.MainShort / 2;
        var ridge = rd is not null && rd[2] >= eave + 0.8 && rd[2] <= h * 1.02 ? rd[2]!.Value : h;
        var rise = Math.Max(0.8, Math.Min(ridge - eave, half * 1.1));
        V2? house = null;
        if (h - (eave + rise) > Math.Max(1, h * 0.04))
        {
            var spots = CityPlan.RoofSpots(_poly, 3.0, 3.0, 1.0, 1, SeedOf);
            if (spots.Count > 0) house = spots[0];
            else rise = Math.Min(h - eave, half * 1.1 + 1000);
        }
        // the heights per wing: the main wing gets the rise, the others the same pitch, never higher
        var main = plan.Wings[0];
        var slope = rise / ((main.C1 - main.C0) / 2);
        var heights = plan.Wings.Select((w, i) => i == 0 ? rise : Math.Min(rise, (w.C1 - w.C0) / 2 * slope)).ToArray();
        return new(plan, rise, eave, house, heights, _style.Roof.Kind == "hip" || shape == 2 || shape == 3);
    }

    // the faces of one wing as a closed shell (roofwings.js wingFaces with shell): in the plan frame (u, v, y), with the side
    // each face shows
    private static List<(bool Base, V3[] P, V3 Out)> WingShell(CityWing w, double baseY, double height, bool hip)
    {
        V3 P(double a, double c, double y) => w.AlongU ? new(a, c, y) : new(c, a, y);
        double half = (w.C1 - w.C0) / 2, cMid = (w.C0 + w.C1) / 2, slope = height / half, topY = baseY + height, yE = baseY;
        var free = new[] { w.Ends[0] && !(w.Abut?[0] ?? false), w.Ends[1] && !(w.Abut?[1] ?? false) };
        var hipAt = new[] { hip && free[0], hip && free[1] };
        double a0 = w.A0, a1 = w.A1, halfO = half;
        var r0 = hipAt[0] ? a0 + halfO : a0;
        var r1 = hipAt[1] ? a1 - halfO : a1;
        if (r1 < r0) r0 = r1 = hipAt[0] && hipAt[1] ? (a0 + a1) / 2 : hipAt[0] ? a1 : a0;
        var faces = new List<(bool, V3[], V3)>();
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            var cE = side < 0 ? w.C0 : w.C1;
            faces.Add((false, [P(a0, cE, yE), P(a1, cE, yE), P(r1, cMid, topY), P(r0, cMid, topY)], P(0, side, 1 / Math.Max(0.2, slope))));
        }
        for (var k = 0; k < 2; k++)
        {
            double end = k == 0 ? a0 : a1, r = k == 0 ? r0 : r1;
            if (hipAt[k]) faces.Add((false, [P(end, w.C0, yE), P(end, w.C1, yE), P(r, cMid, topY)], P(k != 0 ? 1 : -1, 0, 1)));
            else faces.Add((false, [P(end, w.C0, baseY), P(end, w.C1, baseY), P(end, cMid, topY)], P(k != 0 ? 1 : -1, 0, 0)));
        }
        faces.Add((true, [P(a0, w.C0, baseY), P(a0, w.C1, baseY), P(a1, w.C1, baseY), P(a1, w.C0, baseY)], default));
        return faces;
    }

    private void WingSolids(Spec spec, int colour, bool onlyMain = false)
    {
        var plan = spec.Plan;
        V3 World(V3 q) => new(q.X * plan.Ux - q.Y * plan.Uy, q.Z, q.X * plan.Uy + q.Y * plan.Ux);
        for (var i = 0; i < plan.Wings.Length && !(onlyMain && i > 0); i++)
        {
            // a side wing a hair lower and flatter: it never shares a plane with the main roof
            var faces = WingShell(plan.Wings[i], spec.RoofY + i * 0.03, spec.Heights[i] * (i != 0 ? 0.94 : 1), spec.Hip);
            var t = new List<V3>();
            foreach (var (isBase, points, side) in faces)
            {
                var p = points.Select(World).ToArray();
                var o = isBase ? new V3(0, -1, 0) : World(side);
                var o0 = isBase ? new V3(0, 0, 0) : World(new(0, 0, 0));
                var outward = o - o0;
                for (var k = 1; k + 1 < p.Length; k++)
                {
                    var n = V3.Cross(p[k] - p[0], p[k + 1] - p[0]);
                    if (V3.Dot(n, outward) < 0) t.AddRange([p[0], p[k + 1], p[k]]);
                    else t.AddRange([p[0], p[k], p[k + 1]]);
                }
            }
            b.Solid(t, HeroBuilder.Rgb(colour, spec.RoofY * 3.1 + i, 0.05), HeroBuilder.Tile);
        }
    }

    // --- the models

    // the roof edge below the real top (a lift head reaches the real height); a pitched roof stands on its eaves
    private double RoofLevel()
    {
        var h = _site.H;
        if (RoofSpec() is { } spec) return spec.RoofY;
        var par = CityPlan.Offset(_poly, -0.28) is not null ? _style.Roof.Parapet ?? 0.7 : 0;
        double? eaveD = _site.Rd is { } rd && rd[0] == 0 && rd[1] >= h * 0.6 && rd[1] <= h ? rd[1] : null;
        var level = _style.RoofY ?? eaveD ?? (_site.H50 is { } m && m != 0 && m >= h * 0.75 ? m : h * 0.93);
        if (h - level < 0.8 || CityPlan.RoofSpots(_poly, 3.6, 3.6, 1.6, 1, SeedOf).Count == 0) return h - par;
        return Math.Min(level, h - 0.8);
    }

    public void Build()
    {
        var s = _style;
        var h = _site.H;
        if (_site.Pm is { } pm && pm != 0 && pm != 1) _style = s = s with { Win = s.Win with { Pitch = s.Win.Pitch * pm }, Pm = pm };
        var roofY = RoofLevel();
        var hero = b.Hero;
        var detail = hero ? _site.D is { } d and not 0 ? d : 2 : 0;
        var seed = SeedOf;
        var bh = s.Base?.H ?? 0;
        List<V2>? tierPoly = null;
        double tierFrom = 0;
        if (s.Tier is { Inset: { } inset and not 0 } tier)
        {
            tierFrom = Math.Min(roofY - s.FloorH, tier.From ?? roofY * 0.8);
            tierPoly = CityPlan.Offset(_poly, -inset);
        }
        var bodyTop = tierPoly is not null ? tierFrom : roofY;
        var rs = RoofSpec();
        var flat = rs is null;
        const double cap = 0.05;
        var wallColour = s.Mode == "curtain" ? s.Glass : s.Wall;
        var wallGroup = s.Mode == "curtain" ? Glass : s.WallGroup;
        Prism(_poly, 0, bodyTop - (tierPoly is not null ? 0 : cap), wallColour, wallGroup);
        if (tierPoly is not null) Prism(tierPoly, bodyTop, roofY - cap, wallColour, wallGroup);
        Prism(tierPoly ?? _poly, roofY - cap, roofY, flat ? s.Roof.Color ?? HeroKit.SlateDark : s.Roof.FlatColor ?? HeroKit.SlateDark, Plain, 0.03);
        // plinth and ground floor
        if (hero) Band(_poly, 0, 0.55, s.Relief, s.Trim);
        if (bh > 0) GroundFloor(bh, detail, hero);
        // the floors
        if (hero)
        {
            Facade(_poly, bh, bodyTop, detail, bh > 0, bh > 0 ? -1 : 0.55);
            Balconies(bh, bodyTop, detail);
            if (tierPoly is not null) Facade(tierPoly, bodyTop, roofY, detail);
        }
        else
        {
            MassFacade(_poly, bh, bodyTop);
            if (tierPoly is not null) MassFacade(tierPoly, bodyTop, roofY);
        }
        // the roof
        if (rs is not null)
        {
            WingSolids(rs, s.Roof.Tile ?? HeroKit.TileColour);
            if (rs.House is { } house) b.Blk(house.X, roofY, house.Y, 3.0, h - roofY, 3.0, 0, HeroKit.Stone, Plain, 0.05);
        }
        else RoofTop(roofY, detail, seed);
        if (hero) Entrance(bh, detail);
    }

    private void GroundFloor(double bh, int detail, bool hero)
    {
        var s = _style;
        var r = s.Relief;
        if ((s.Base!.Mode ?? "glass") == "plain")
        {
            if (hero) Band(_poly, 0.55, bh, r * 0.7, s.Trim);
            return;
        }
        // glass ground floor: a fascia ring at the top, glass between, piers every ~2.6 m
        if (hero) Band(_poly, bh - 0.55, bh, r, s.Trim);
        foreach (var (_, f) in CityPlan.EdgeFrames(_poly))
        {
            if (f.Len < 3.2) continue;
            Eb(f, 0.3, f.Len - 0.3, 0.55, bh - 0.55, 0, 0.05, s.Glass, LitGroup(f, 0.3, 0.6));
            if (!hero || detail < 1) continue;
            var n = (int)Math.Max(1, Jm.Round((f.Len - 1.2) / 2.6));
            for (var k = 0; k <= n; k++)
            {
                var a = 0.6 + (f.Len - 1.2) * k / n;
                Eb(f, a - 0.07, a + 0.07, 0.55, bh - 0.55, 0.05, 0.16, s.Trim, Metal);
            }
        }
    }

    // the mass level: a pane strip per floor and edge
    private void MassFacade(List<V2> poly, double y0, double y1)
    {
        var s = _style;
        var nf = (int)Math.Max(1, Jm.Round((y1 - y0) / s.FloorH));
        var fh = (y1 - y0) / nf;
        var frames = CityPlan.EdgeFrames(poly).Where(q => q.F.Len >= 4).Select(q => q.F).ToList();
        var stride = (int)Math.Max(1, Math.Ceiling(nf * frames.Count * 12 / 4200.0));
        for (var floor = 0; floor < nf; floor += stride)
        {
            var fy0 = y0 + floor * fh;
            foreach (var f in frames) Eb(f, 0.5, f.Len - 0.5, fy0 + fh * 0.3, fy0 + fh * (0.78 + 0.9 * (stride - 1)), 0, 0.05, s.Glass, LitGroup(f, 0.5, fy0));
        }
    }

    // the far level: the outline in a handful of corners, a block and a roof cap
    public void Far()
    {
        var s = _style;
        var p = CityPlan.SimplifyRing(_poly, 1.6, 3);
        if (p.Count > 12) p = CityPlan.SimplifyRing(_poly, 3.2, 4);
        if (p.Count > 12)
        {
            var step = (int)Math.Ceiling(_poly.Count / 12.0);
            p = _poly.Where((_, i) => i % step == 0).ToList();
        }
        if (p.Count < 3 || CityPlan.Area(p) < 1) p = _poly;
        Prism(p, 0, RoofLevel(), s.Mode == "curtain" ? s.Glass : s.Wall, s.Mode == "curtain" ? Glass : s.WallGroup);
        if (RoofSpec() is { } spec) WingSolids(spec, s.Roof.Tile ?? HeroKit.TileColour, true);
        else if (_site.H - RoofLevel() > 1)
        {
            var c = Centroid();
            b.Blk(c.X, RoofLevel(), c.Y, 3, _site.H - RoofLevel(), 3, 0, HeroKit.Stone, Plain);
        }
    }
}
