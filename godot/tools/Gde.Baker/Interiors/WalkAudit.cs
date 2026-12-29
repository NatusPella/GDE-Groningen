namespace Gde.Baker.Interiors;

/// <summary>
/// The walkability audit of a layout and its repair (game/js/interioraudit.js): nothing in front of doors, windows and landings, a standing
/// spot at everything you use, and a capsule that reaches every spot.
/// </summary>
internal static class WalkAudit
{
    private const double CellM = 0.1, CapsuleR = 0.35, PassageR = 0.4, PlayerR = 0.3, CorridorMin = 0.9, DoorSide = 0.6, DoorZoneD = 1.2;
    private const double WindowD = 0.5, ShopWindowD = 1.5, LandingD = 1.2, LandingW = 0.9, ReachD = 0.8, Cap = 1.0;

    private static readonly HashSet<string> Serve = ["counter", "bar", "bed", "sofa", "kitchen"];
    private static readonly HashSet<string> FrontServe = ["counter", "bar", "sofa", "kitchen"];
    private static readonly HashSet<string> ShowsBack = ["shelf", "gondola", "rack", "bookcase", "cabinet", "fridge", "toolwall", "wardrobe", "locker", "showcase"];
    private static readonly HashSet<string> Core = ["lift", "trapdeur"];

    /// <summary>Something wrong: the item or person to take away, or the place to make room at (Serve: the piece that must stay).</summary>
    public readonly record struct Finding(int? Item = null, int? Npc = null, int? Serve = null, double? U = null, double V = 0);

    /// <summary>The floor a person stands on.</summary>
    public static Box Body(Npc n) => new(n.U - 0.25, n.U + 0.25, n.V - 0.25, n.V + 0.25);

    private static bool Meet(Box a, Box b, double g = 0) => Canvas.Meet(a, b, g);
    private static Box Clip(Box r, Box h) => new(Math.Max(r.U0, h.U0), Math.Min(r.U1, h.U1), Math.Max(r.V0, h.V0), Math.Min(r.V1, h.V1));
    private static bool Flat(Item it) => !it.Solid && it.Y0 is null && it.H <= 0.06;
    private static bool Hanging(Item it) => !it.Solid && it.Y0 is { } y && y >= 0.9;
    private static bool BlocksZone(Item it) => !Flat(it) && !Hanging(it) && it.Tag != "voordeur";

    private readonly record struct DoorZone(Box Zone, Box Pass, Opening? Opening);

    private static List<DoorZone> DoorZones(Layout l)
    {
        var hall = l.Hall;
        var result = new List<DoorZone>();
        if (l.Door is { } door && door.W > 0)
        {
            var hw = door.W / 2;
            result.Add(new DoorZone(Clip(new Box(-hw - DoorSide, hw + DoorSide, hall.V0, hall.V0 + DoorZoneD), hall), Clip(new Box(-hw, hw, hall.V0, hall.V0 + DoorZoneD), hall), null));
        }
        foreach (var o in l.Openings)
        {
            var hw = o.W / 2;
            const double s = DoorSide, d = DoorZoneD;
            var (zone, pass) = o.Axis == 'u'
                ? (new Box(o.U - hw - s, o.U + hw + s, o.V - d, o.V + d), new Box(o.U - hw, o.U + hw, o.V - d, o.V + d))
                : (new Box(o.U - d, o.U + d, o.V - hw - s, o.V + hw + s), new Box(o.U - d, o.U + d, o.V - hw, o.V + hw));
            result.Add(new DoorZone(Clip(zone, hall), Clip(pass, hall), o));
        }
        return result;
    }

    // a wall in the way through a door; the facing wall of a corridor does not count
    private static bool WallInPass(Box w, DoorZone d)
    {
        if (!Meet(w, d.Pass, -1e-3)) return false;
        if (d.Opening is not { } o) return true;
        var alongU = w.U1 - w.U0 > w.V1 - w.V0;
        var jamb = o.Axis == 'u' ? alongU && Math.Abs((w.V0 + w.V1) / 2 - o.V) < 0.1 : !alongU && Math.Abs((w.U0 + w.U1) / 2 - o.U) < 0.1;
        if (jamb) return o.Axis == 'u' ? w.U1 > o.U - o.W / 2 + 0.01 && w.U0 < o.U + o.W / 2 - 0.01 : w.V1 > o.V - o.W / 2 + 0.01 && w.V0 < o.V + o.W / 2 - 0.01;
        var depth = o.Axis == 'u' ? Math.Max(Math.Max(w.V0 - o.V, 0), o.V - w.V1) : Math.Max(Math.Max(w.U0 - o.U, 0), o.U - w.U1);
        return depth < CorridorMin;
    }

    private static (double Du, double Dv) FaceDir(int face) => (face & 3) switch { 0 => (0, -1), 1 => (1, 0), 2 => (0, 1), _ => (-1, 0) };

    private static List<(Box Zone, Item? Lift)> Landings(Layout l)
    {
        var result = new List<(Box, Item?)>();
        if (l.Stairs is { } st) result.Add((new Box(st.U0, st.U1, st.VBot - LandingD, st.VBot), null));
        foreach (var it in l.Items)
        {
            if (it.Tag != "lift") continue;
            var r = it.Rect;
            var (du, dv) = FaceDir(it.Face);
            const double hw = LandingW / 2;
            var zone = du > 0 ? new Box(r.U1, r.U1 + LandingD, it.V - hw, it.V + hw)
                : du < 0 ? new Box(r.U0 - LandingD, r.U0, it.V - hw, it.V + hw)
                : dv > 0 ? new Box(it.U - hw, it.U + hw, r.V1, r.V1 + LandingD) : new Box(it.U - hw, it.U + hw, r.V0 - LandingD, r.V0);
            result.Add((zone, it));
        }
        return result;
    }

    // per cell the distance to the nearest wall or solid, capped
    private sealed record Grid(float[] Clear, int Nu, int Nv, Box Hall)
    {
        public double Cu(int i) => Hall.U0 + (i + 0.5) * CellM;
        public double Cv(int k) => Hall.V0 + (k + 0.5) * CellM;
    }

    private static Grid Clearance(Layout l)
    {
        var hall = l.Hall;
        int nu = (int)Math.Max(1, Math.Ceiling((hall.U1 - hall.U0) / CellM)), nv = (int)Math.Max(1, Math.Ceiling((hall.V1 - hall.V0) / CellM));
        var g = new Grid(new float[nu * nv], nu, nv, hall);
        var clr = g.Clear;
        for (var k = 0; k < nv; k++)
        {
            var v = g.Cv(k);
            var dv = Math.Min(v - hall.V0, hall.V1 - v);
            for (var i = 0; i < nu; i++)
            {
                var u = g.Cu(i);
                clr[k * nu + i] = (float)Math.Max(0, Math.Min(Math.Min(Cap, dv), Math.Min(u - hall.U0, hall.U1 - u)));
            }
        }
        var blocks = l.Walls.Select(w => w.Box).Concat(l.Rails.Select(w => w.Box)).Concat(l.Blocks ?? []).Concat(l.Items.Where(i => i.Solid).Select(i => i.Rect));
        foreach (var b in blocks)
        {
            int i0 = (int)Math.Max(0, Math.Floor((b.U0 - Cap - hall.U0) / CellM)), i1 = (int)Math.Min(nu - 1, Math.Floor((b.U1 + Cap - hall.U0) / CellM));
            int k0 = (int)Math.Max(0, Math.Floor((b.V0 - Cap - hall.V0) / CellM)), k1 = (int)Math.Min(nv - 1, Math.Floor((b.V1 + Cap - hall.V0) / CellM));
            for (var k = k0; k <= k1; k++)
            {
                var v = g.Cv(k);
                var dv = Math.Max(Math.Max(b.V0 - v, 0), v - b.V1);
                for (var i = i0; i <= i1; i++)
                {
                    var u = g.Cu(i);
                    var du = Math.Max(Math.Max(b.U0 - u, 0), u - b.U1);
                    var d = Math.Sqrt(du * du + dv * dv);
                    if (d < clr[k * nu + i]) clr[k * nu + i] = (float)d;
                }
            }
        }
        return g;
    }

    private static int CellOf(Grid g, double u, double v)
    {
        double i = Math.Floor((u - g.Hall.U0) / CellM), k = Math.Floor((v - g.Hall.V0) / CellM);
        return i < 0 || k < 0 || i >= g.Nu || k >= g.Nv ? -1 : (int)k * g.Nu + (int)i;
    }

    private static int NearestFree(Grid g, double u, double v, double r, double maxD)
    {
        var best = -1;
        var bd = double.PositiveInfinity;
        var n = (int)Math.Ceiling(maxD / CellM);
        var c0 = CellOf(g, Math.Min(Math.Max(u, g.Hall.U0), g.Hall.U1 - 1e-6), Math.Min(Math.Max(v, g.Hall.V0), g.Hall.V1 - 1e-6));
        if (c0 < 0) return -1;
        int i0 = c0 % g.Nu, k0 = (c0 - i0) / g.Nu;
        for (var k = Math.Max(0, k0 - n); k <= Math.Min(g.Nv - 1, k0 + n); k++)
            for (var i = Math.Max(0, i0 - n); i <= Math.Min(g.Nu - 1, i0 + n); i++)
            {
                if (g.Clear[k * g.Nu + i] < r - 1e-6) continue;
                var d = Js.Hypot(g.Cu(i) - u, g.Cv(k) - v);
                if (d <= maxD && d < bd)
                {
                    bd = d;
                    best = k * g.Nu + i;
                }
            }
        return best;
    }

    private static bool[] Flood(Grid g, int start, double r)
    {
        var seen = new bool[g.Nu * g.Nv];
        if (start < 0 || g.Clear[start] < r - 1e-6) return seen;
        var q = new Stack<int>();
        q.Push(start);
        seen[start] = true;
        void Visit(int c)
        {
            if (seen[c] || !(g.Clear[c] >= r - 1e-6)) return;
            seen[c] = true;
            q.Push(c);
        }
        while (q.Count > 0)
        {
            var c = q.Pop();
            int i = c % g.Nu, k = (c - i) / g.Nu;
            if (i > 0) Visit(c - 1);
            if (i < g.Nu - 1) Visit(c + 1);
            if (k > 0) Visit(c - g.Nu);
            if (k < g.Nv - 1) Visit(c + g.Nu);
        }
        return seen;
    }

    private static bool MaskNear(Grid g, bool[] mask, double u, double v, double d, Box? rect = null, (double Du, double Dv)? dir = null)
    {
        var r = rect ?? new Box(u, u, v, v);
        int i0 = (int)Math.Max(0, Math.Floor((r.U0 - d - g.Hall.U0) / CellM)), i1 = (int)Math.Min(g.Nu - 1, Math.Floor((r.U1 + d - g.Hall.U0) / CellM));
        int k0 = (int)Math.Max(0, Math.Floor((r.V0 - d - g.Hall.V0) / CellM)), k1 = (int)Math.Min(g.Nv - 1, Math.Floor((r.V1 + d - g.Hall.V0) / CellM));
        for (var k = k0; k <= k1; k++)
            for (var i = i0; i <= i1; i++)
            {
                if (!mask[k * g.Nu + i]) continue;
                double cu = g.Cu(i), cv = g.Cv(k);
                double du = Math.Max(Math.Max(r.U0 - cu, 0), cu - r.U1), dv = Math.Max(Math.Max(r.V0 - cv, 0), cv - r.V1);
                if (du * du + dv * dv > d * d) continue;
                if (dir is { } f && (cu - (r.U0 + r.U1) / 2) * f.Du + (cv - (r.V0 + r.V1) / 2) * f.Dv <= 0) continue;
                return true;
            }
        return false;
    }

    private static bool MaskIn(Grid g, bool[] mask, Box r)
    {
        int i0 = (int)Math.Max(0, Math.Floor((r.U0 - g.Hall.U0) / CellM)), i1 = (int)Math.Min(g.Nu - 1, Math.Floor((r.U1 - g.Hall.U0) / CellM) - 1);
        int k0 = (int)Math.Max(0, Math.Floor((r.V0 - g.Hall.V0) / CellM)), k1 = (int)Math.Min(g.Nv - 1, Math.Floor((r.V1 - g.Hall.V0) / CellM) - 1);
        for (var k = k0; k <= k1; k++)
            for (var i = i0; i <= i1; i++)
                if (mask[k * g.Nu + i]) return true;
        return false;
    }

    // where the way into a room gets too narrow: the first narrow cell of the way with the fewest narrow cells
    private static (double U, double V)? Pinch(Grid g, bool[] walk, Box room, double r, int start)
    {
        if (start < 0 || !walk[start]) return null;
        var n = walk.Length;
        var cost = new int[n];
        var prev = new int[n];
        var dq = new int[2 * n + 2];
        Array.Fill(cost, 1000000000);
        Array.Fill(prev, -1);
        int head = n + 1, tail = n + 1, goal = -1;
        cost[start] = 0;
        prev[start] = start;
        dq[tail++] = start;
        int Narrow(int c) => g.Clear[c] < r - 1e-6 ? 1 : 0;
        Span<int> next = stackalloc int[4];
        while (head < tail)
        {
            var c = dq[head++];
            int i = c % g.Nu, k = (c - i) / g.Nu;
            double u = g.Cu(i), v = g.Cv(k);
            if (u > room.U0 && u < room.U1 && v > room.V0 && v < room.V1)
            {
                goal = c;
                break;
            }
            next[0] = i > 0 ? c - 1 : -1;
            next[1] = i < g.Nu - 1 ? c + 1 : -1;
            next[2] = k > 0 ? c - g.Nu : -1;
            next[3] = k < g.Nv - 1 ? c + g.Nu : -1;
            foreach (var m in next)
            {
                if (m < 0 || !walk[m]) continue;
                var w = cost[c] + Narrow(m);
                if (w >= cost[m]) continue;
                cost[m] = w;
                prev[m] = c;
                if (Narrow(m) != 0) dq[tail++] = m;
                else dq[--head] = m;
            }
        }
        if (goal < 0) return null;
        var first = -1;
        for (var c = goal; c != start; c = prev[c])
            if (Narrow(c) != 0) first = c;
        if (first < 0) return null;
        var fi = first % g.Nu;
        return (g.Cu(fi), g.Cv((first - fi) / g.Nu));
    }

    private static int StartCell(Grid g, Layout l, (double U, double V)? startAt, double r) =>
        startAt is { } s ? NearestFree(g, s.U, s.V, r, 1.2) : NearestFree(g, 0, l.Hall.V0 + 0.45, r, 0.9);

    /// <summary>The findings of the audit, in the order of the script.</summary>
    public static List<Finding> Audit(Layout l, IReadOnlyList<HallWindow> windows, (double U, double V)? startAt = null)
    {
        var bad = new List<Finding>();
        var hall = l.Hall;
        var g = Clearance(l);
        var start = StartCell(g, l, startAt, CapsuleR);
        var walk = Flood(g, start, CapsuleR);
        var wide = Flood(g, StartCell(g, l, startAt, PassageR), PassageR);
        var loose = Flood(g, StartCell(g, l, startAt, PlayerR), PlayerR);
        if (!walk.Contains(true)) bad.Add(new Finding());
        foreach (var s in l.Use)
        {
            var reach = Math.Max(0.35, s.R != 0 ? s.R : 0.8);
            if (!MaskNear(g, walk, s.U, s.V, reach)) bad.Add(new Finding(U: s.U, V: s.V));
            var c = NearestFree(g, s.U, s.V, PlayerR, reach);
            if (c >= 0 && !loose[c] && !MaskNear(g, loose, s.U, s.V, reach)) bad.Add(new Finding(U: s.U, V: s.V));
        }
        for (var i = 0; i < l.Npc.Count; i++)
        {
            var n = l.Npc[i];
            if (n.Pose == "sit" || LayoutGeometry.Staff.Contains(n.Role)) continue;
            if (!MaskNear(g, walk, n.U, n.V, 0.5)) bad.Add(new Finding(Npc: i));
        }
        foreach (var r in l.Rooms)
        {
            if (MaskIn(g, wide, r.Area)) continue;
            var at = Pinch(g, walk, r.Area, PassageR, start) ?? r.Point;
            bad.Add(new Finding(U: at.U, V: at.V));
        }
        // doors
        foreach (var d in DoorZones(l))
        {
            for (var i = 0; i < l.Items.Count; i++)
                if (BlocksZone(l.Items[i]) && Meet(l.Items[i].Rect, d.Zone, -1e-3)) bad.Add(new Finding(Item: i));
            foreach (var w in l.Walls)
                if (WallInPass(w.Box, d)) bad.Add(new Finding());
            for (var i = 0; i < l.Npc.Count; i++)
                if (Meet(Body(l.Npc[i]), d.Zone, -1e-3)) bad.Add(new Finding(Npc: i));
        }
        // windows
        foreach (var w in windows)
        {
            var zone = new Box(w.U0, w.U1, hall.V0, hall.V0 + WindowD);
            var show = new Box(w.U0, w.U1, hall.V0, hall.V0 + ShopWindowD);
            for (var i = 0; i < l.Items.Count; i++)
            {
                var it = l.Items[i];
                if (Flat(it) || it.In(Core)) continue;
                var r = it.Rect;
                var lo = it.Y0 is { } y && !it.Solid ? y : 0;
                var high = it.Top > w.Sill + 0.02 && lo < w.Top;
                if (high && Meet(r, zone, -1e-3)) bad.Add(new Finding(Item: i));
                else if (high && w.Shop && ShowsBack.Contains(it.Type) && it.Face == LayoutGeometry.FaceBack && Meet(r, show, -1e-3)) bad.Add(new Finding(Item: i));
            }
            foreach (var wl in l.Walls)
                if (Meet(wl.Box, zone, -1e-3)) bad.Add(new Finding());
        }
        // standing spots of the things you use
        for (var i = 0; i < l.Items.Count; i++)
        {
            var it = l.Items[i];
            if (!Serve.Contains(it.Type) || !it.Solid) continue;
            (double Du, double Dv)? dir = FrontServe.Contains(it.Type) ? FaceDir(it.Face) : null;
            if (!MaskNear(g, walk, it.U, it.V, ReachD, it.Rect, dir))
                bad.Add(new Finding(Serve: i, U: it.U + (dir?.Du ?? 0) * 0.8, V: it.V + (dir?.Dv ?? 0) * 0.8));
        }
        // landings
        foreach (var (zone, lift) in Landings(l))
        {
            var z = Clip(zone, hall);
            for (var i = 0; i < l.Items.Count; i++)
                if (l.Items[i] != lift && BlocksZone(l.Items[i]) && Meet(l.Items[i].Rect, z, -1e-3)) bad.Add(new Finding(Item: i));
            foreach (var w in l.Walls)
                if (Meet(w.Box, z, -1e-3)) bad.Add(new Finding());
        }
        return bad;
    }

    /// <summary>Make a layout pass the audit as far as taking things away can.</summary>
    public static bool Clear(Layout l, IReadOnlyList<HallWindow> windows, (double U, double V)? startAt = null)
    {
        for (var k = 0; k < 40; k++)
        {
            var bad = Audit(l, windows, startAt);
            var done = false;
            foreach (var b in bad)
            {
                if (b.Item is { } item && !LayoutGeometry.Essential.Contains(l.Items[item].Type) && !l.Items[item].In(Core))
                {
                    l.Items.RemoveAt(item);
                    done = true;
                    break;
                }
                if (b.Npc is { } npc)
                {
                    l.Npc.RemoveAt(npc);
                    done = true;
                    break;
                }
                if (b.U is { } u)
                {
                    var keep = b.Serve is { } serve ? l.Items[serve] : null;
                    var best = -1;
                    var bd = 2.5;
                    for (var i = 0; i < l.Items.Count; i++)
                    {
                        var it = l.Items[i];
                        if (!it.Solid || it == keep || LayoutGeometry.Essential.Contains(it.Type) || it.In(Core) || (Serve.Contains(it.Type) && b.Serve is null && it.Type != "sofa")) continue;
                        var r = it.Rect;
                        var d = Js.Hypot(Math.Max(Math.Max(r.U0 - u, 0), u - r.U1), Math.Max(Math.Max(r.V0 - b.V, 0), b.V - r.V1));
                        if (d < bd)
                        {
                            bd = d;
                            best = i;
                        }
                    }
                    if (best >= 0)
                    {
                        l.Items.RemoveAt(best);
                        done = true;
                        break;
                    }
                }
            }
            if (!done) return bad.Count == 0;
            l.Cleared++;
        }
        return false;
    }
}
