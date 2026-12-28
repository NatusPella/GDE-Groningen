namespace Gde.Baker.Interiors;

/// <summary>The lift of a building with floors: up to a floor above, down to one below; Left the corner of the ground floor.</summary>
internal readonly record struct LiftCore(bool Up, bool Down, bool? Left);

/// <summary>What the generator is asked (spec of interiorlayout.js generateLayout).</summary>
internal sealed record LayoutSpec
{
    public required string Kind { get; init; }
    public string? Sub { get; init; }
    public required uint Seed { get; init; }
    public required Box Hall { get; init; }
    public required double DoorWidth { get; init; }
    public required double DoorHeight { get; init; }
    public required double Height { get; init; }
    public Look? Look { get; init; }
    public Stair? Stairs { get; init; }
    public string? Style { get; init; }
    public bool Info { get; init; }
    public bool OpenPlan { get; init; }
    public Profile? Profile { get; init; }
    public IReadOnlyList<FacadeWindow> Windows { get; init; } = [];
    public double DoorC { get; init; }
    public bool NoFill { get; init; }
    public LiftCore? LiftCore { get; init; }
}

/// <summary>The layout generator, its reachability rules and the decoration (game/js/interiorlayout.js).</summary>
internal static class Generator
{
    private const double Cell = 0.25, PlayerR = 0.3;
    private const int FD = LayoutGeometry.FaceDoor, FE = LayoutGeometry.FaceEast, FB = LayoutGeometry.FaceBack, FW = LayoutGeometry.FaceWest;

    private static readonly int[] Fabric = [0x8a2a2a, 0x4a6a3a, 0xcbb894, 0x2a3a66, 0xc8943c, 0x7a7a80, 0x9a5a4a, 0x3a6a6a];
    private static readonly HashSet<string> SitOn = ["chair", "stool", "bench", "sofa", "pew", "barber_chair", "bed"];

    /// <summary>A valid layout, thinning out the furniture until the checks pass; null when none does.</summary>
    public static Layout? Generate(LayoutSpec spec)
    {
        foreach (var density in (ReadOnlySpan<double>)[1, 0.6, 0.3, 0])
        {
            var st = spec.Stairs;
            List<Box>? reserved = st is null ? null
                : [Canvas.FrontReserve(spec.Hall, spec.DoorWidth), new Box(st.U0 - 0.05, st.U1 + 0.05, st.VBot - Canvas.DoorZoneD, st.VTop)];
            var p = new Canvas(spec.Hall, spec.DoorWidth, spec.DoorHeight, new Mulberry32(spec.Seed ^ 0x9e3779b9), spec.Height, density, reserved)
            {
                Windows = LayoutGeometry.FacadeWindows(spec.Hall, spec.DoorWidth, spec.Windows, spec.DoorC),
            };
            var core = spec.LiftCore is { } lc ? LiftCoreOf(spec.Hall, spec.DoorWidth, p.Windows, lc.Left) : null;
            if (core is { } c0) p.Reserved.Add(c0.Zone);
            p.Stairs = st;
            p.Style = spec.Style;
            p.Look = spec.Look;
            p.Profile = spec.Profile;
            p.OpenPlan = spec.OpenPlan;
            p.PickFabric = spec.Look?.Fabric ?? Fabric[p.Index(Fabric.Length)];
            p.PickFabric2 = Fabric[p.Index(Fabric.Length)];
            Recipes.Furnish(p, spec.Kind, spec.Sub);
            if (!spec.NoFill && !p.NoFill) HallFill.Fill(p, spec.Kind, spec.Sub);
            if (spec.Info) InfoBoard(p);
            Decorate(p, spec.Kind);
            if (p.Palette?.Lamp is { } lamp && spec.Kind is "winkel" or "woning" && p.Rnd() < 0.5) p.Palette.Lamp = lamp with { Pendant = !lamp.Pendant };
            p.LampGrid();
            if (st is not null) p.UseAt("trap", (st.U0 + st.U1) / 2, st.VBot - 0.5, 0.45);
            if (core is { } c && !p.Walls.Any(w => Canvas.Meet(w.Box, c.Zone, -1e-3))) PlaceLiftCore(p, c.Left, spec.LiftCore!.Value);
            var layout = new Layout
            {
                Kind = spec.Kind, Sub = spec.Sub, Style = p.Style, Seed = spec.Seed, Hall = p.Hall, Door = (p.DoorWidth, p.DoorHeight), Height = p.Height,
                Items = p.Items, Walls = p.Walls, Openings = p.Openings, Rooms = p.Rooms, Npc = p.Npc, Use = p.Uses, Lamps = p.Lamps,
                Palette = p.Palette!, Density = density, Stairs = st,
                Rails = st is null ? [] : [new Wall(st.Inner - 0.03, st.Inner + 0.03, st.VBot, st.VRamp, 1.0)],
            };
            // a person who stands inside a solid or a partition wall is dropped (a seated one may sit in a seat)
            layout.Npc = layout.Npc.Where(n => !layout.Items.Any(it => it.Solid && !(n.Pose == "sit" && SitOn.Contains(it.Type)) && Canvas.Meet(WalkAudit.Body(n), it.Rect))
                                               && !layout.Walls.Any(w => Canvas.Meet(WalkAudit.Body(n), w.Box))).ToList();
            Repair(layout);
            WalkAudit.Clear(layout, p.Windows);
            if (Valid(layout)) return layout;
        }
        return null;
    }

    // ---- reachability ----

    private sealed record Grid(byte[] Free, int Nu, int Nv, Box Hall);

    private static Grid WalkGrid(Layout layout)
    {
        var hall = layout.Hall;
        int nu = (int)Math.Ceiling((hall.U1 - hall.U0) / Cell), nv = (int)Math.Ceiling((hall.V1 - hall.V0) / Cell);
        var blocks = layout.Walls.Select(w => w.Box).Concat(layout.Rails.Select(w => w.Box)).Concat(layout.Blocks ?? [])
            .Concat(layout.Items.Where(i => i.Solid).Select(i => i.Rect)).ToArray();
        var free = new byte[nu * nv];
        for (var k = 0; k < nv; k++)
            for (var i = 0; i < nu; i++)
            {
                double u = hall.U0 + (i + 0.5) * Cell, v = hall.V0 + (k + 0.5) * Cell;
                if (u < hall.U0 + PlayerR - 1e-6 || u > hall.U1 - PlayerR + 1e-6 || v < hall.V0 + PlayerR - 1e-6 || v > hall.V1 - PlayerR + 1e-6) continue;
                byte ok = 1;
                foreach (var b in blocks)
                {
                    double du = Math.Max(Math.Max(b.U0 - u, 0), u - b.U1), dv = Math.Max(Math.Max(b.V0 - v, 0), v - b.V1);
                    if (du * du + dv * dv < PlayerR * PlayerR - 1e-9)
                    {
                        ok = 0;
                        break;
                    }
                }
                free[k * nu + i] = ok;
            }
        return new Grid(free, nu, nv, hall);
    }

    // flood fill from the door (or from the free cell nearest to startAt)
    private static (bool[] Seen, Grid Grid) Reachable(Layout layout, (double U, double V)? startAt)
    {
        var grid = WalkGrid(layout);
        var (free, nu, nv, hall) = grid;
        var seen = new bool[nu * nv];
        var ci = (int)Math.Min(nu - 1, Math.Max(0, Math.Floor((0 - hall.U0) / Cell)));
        var first = -1;
        for (var k = 0; k < Math.Min(nv, 4) && first < 0; k++)
            for (var d = 0; d < 3 && first < 0; d++)
                foreach (var s in (ReadOnlySpan<int>)[0, -1, 1])
                {
                    var i = ci + s * d;
                    if (i >= 0 && i < nu && free[k * nu + i] != 0)
                    {
                        first = k * nu + i;
                        break;
                    }
                }
        if (startAt is { } start)
        {
            first = -1;
            var best = double.PositiveInfinity;
            for (var k = 0; k < nv; k++)
                for (var i = 0; i < nu; i++)
                {
                    if (free[k * nu + i] == 0) continue;
                    var d = Js.Hypot(hall.U0 + (i + 0.5) * Cell - start.U, hall.V0 + (k + 0.5) * Cell - start.V);
                    if (d < best)
                    {
                        best = d;
                        first = k * nu + i;
                    }
                }
        }
        if (first < 0) return (seen, grid);
        var queue = new Stack<int>();
        queue.Push(first);
        seen[first] = true;
        while (queue.Count > 0)
        {
            var c = queue.Pop();
            int i = c % nu, k = (c - i) / nu;
            foreach (var (di, dk) in (ReadOnlySpan<(int, int)>)[(1, 0), (-1, 0), (0, 1), (0, -1)])
            {
                int a = i + di, b = k + dk;
                if (a < 0 || b < 0 || a >= nu || b >= nv) continue;
                var n = b * nu + a;
                if (free[n] != 0 && !seen[n])
                {
                    seen[n] = true;
                    queue.Push(n);
                }
            }
        }
        return (seen, grid);
    }

    private static bool ReachableAt((bool[] Seen, Grid Grid) res, double u, double v, double r)
    {
        var (seen, grid) = res;
        var (_, nu, nv, hall) = grid;
        int i0 = (int)Math.Floor((u - r - hall.U0) / Cell), i1 = (int)Math.Floor((u + r - hall.U0) / Cell);
        int k0 = (int)Math.Floor((v - r - hall.V0) / Cell), k1 = (int)Math.Floor((v + r - hall.V0) / Cell);
        for (var k = Math.Max(0, k0); k <= Math.Min(nv - 1, k1); k++)
            for (var i = Math.Max(0, i0); i <= Math.Min(nu - 1, i1); i++)
            {
                double cu = hall.U0 + (i + 0.5) * Cell, cv = hall.V0 + (k + 0.5) * Cell;
                if (Js.Hypot(cu - u, cv - v) <= r && seen[k * nu + i]) return true;
            }
        return false;
    }

    private static double RoomReach(Room r) => Math.Min(1.2, Math.Min((r.U1 - r.U0) / 2, (r.V1 - r.V0) / 2));
    private static double Or(double r, double fallback) => r != 0 ? r : fallback;

    /// <summary>validateLayout of interiorlayout.js, only whether something is wrong.</summary>
    public static bool Valid(Layout layout, (double U, double V)? startAt = null)
    {
        var hall = layout.Hall;
        var door = layout.Door is { } d ? new Box(-d.W / 2, d.W / 2, hall.V0 - 0.5, hall.V0 + Canvas.DoorClearD) : new Box(0, 0, 0, 0);
        foreach (var it in layout.Items)
        {
            var r = it.Rect;
            if (r.U0 < hall.U0 - 1e-6 || r.U1 > hall.U1 + 1e-6 || r.V0 < hall.V0 - 1e-6 || r.V1 > hall.V1 + 1e-6) return false;
            if (it.Solid && Canvas.Meet(r, door)) return false;
        }
        for (var i = 0; i < layout.Items.Count; i++)
            for (var k = i + 1; k < layout.Items.Count; k++)
            {
                Item a = layout.Items[i], b = layout.Items[k];
                if (a.Solid && b.Solid && Canvas.Meet(a.Rect, b.Rect, -1e-6)) return false;
            }
        var res = Reachable(layout, startAt);
        foreach (var n in layout.Npc)
            if (n.Pose != "sit" && !LayoutGeometry.Staff.Contains(n.Role) && !ReachableAt(res, n.U, n.V, 0.5)) return false;
        foreach (var s in layout.Use)
            if (!ReachableAt(res, s.U, s.V, Or(s.R, 0.8))) return false;
        foreach (var w in layout.Walls)
            if (w.U0 < hall.U0 - 0.2 || w.U1 > hall.U1 + 0.2 || w.V0 < hall.V0 - 0.2 || w.V1 > hall.V1 + 0.2) return false;
        foreach (var room in layout.Rooms)
            if (!ReachableAt(res, room.Point.U, room.Point.V, RoomReach(room))) return false;
        return true;
    }

    // the first thing that cannot be reached: a person (its place in the list), a spot or a room
    private static (int Npc, double U, double V)? Unreachable(Layout layout, (double U, double V)? startAt)
    {
        var res = Reachable(layout, startAt);
        for (var i = 0; i < layout.Npc.Count; i++)
        {
            var n = layout.Npc[i];
            if (n.Pose != "sit" && !LayoutGeometry.Staff.Contains(n.Role) && !ReachableAt(res, n.U, n.V, 0.5)) return (i, n.U, n.V);
        }
        foreach (var s in layout.Use)
            if (!ReachableAt(res, s.U, s.V, Or(s.R, 0.8))) return (-1, s.U, s.V);
        foreach (var room in layout.Rooms)
            if (!ReachableAt(res, room.Point.U, room.Point.V, RoomReach(room))) return (-1, room.Point.U, room.Point.V);
        return null;
    }

    /// <summary>Thin out a layout until everything is reachable.</summary>
    public static bool Repair(Layout layout, (double U, double V)? startAt = null)
    {
        for (var k = 0; k < 60; k++)
        {
            if (Unreachable(layout, startAt) is not { } bad) return true;
            if (bad.Npc >= 0)
            {
                layout.Npc.RemoveAt(bad.Npc);
                layout.Removed++;
                continue;
            }
            var best = -1;
            var distance = double.PositiveInfinity;
            for (var i = 0; i < layout.Items.Count; i++)
            {
                var it = layout.Items[i];
                if (!it.Solid || LayoutGeometry.Essential.Contains(it.Type)) continue;
                var d = Js.Hypot(it.U - bad.U, it.V - bad.V);
                if (d < distance)
                {
                    distance = d;
                    best = i;
                }
            }
            if (best < 0) return false;
            layout.Items.RemoveAt(best);
            layout.Removed++;
        }
        return false;
    }

    // ---- decoration ----

    private static readonly int[] PosterColors = [0xe8c24a, 0xd8423a, 0x3a6ad8, 0x4f9a52, 0xe8e0cc, 0xd88a3a, 0x8a4fb0];

    private static readonly Dictionary<string, string[]> Hang = new()
    {
        ["winkel"] = ["poster", "poster", "clock", "painting"], ["horeca"] = ["painting", "painting", "clock", "poster"],
        ["kantoor"] = ["noticeboard", "clock", "painting", "poster"], ["woning"] = ["painting", "painting", "clock", "painting"],
        ["kerk"] = ["painting", "noticeboard"], ["station"] = ["poster", "poster", "clock", "noticeboard"],
        ["bibliotheek"] = ["noticeboard", "poster", "clock", "painting"], ["garage"] = ["poster", "clock", "noticeboard"],
        ["publiek"] = ["noticeboard", "noticeboard", "clock", "poster", "painting"],
    };

    private static readonly Dictionary<string, LampLook> Lamps = new()
    {
        ["winkel"] = new(0xfff1d6, false), ["horeca"] = new(0xffd9a0, true), ["kantoor"] = new(0xe8f4ff, false), ["woning"] = new(0xffe6b0, true),
        ["kerk"] = new(0xffe3b0, true), ["station"] = new(0xf4f6ff, false), ["bibliotheek"] = new(0xfff0c8, true), ["garage"] = new(0xeaf2ff, false),
        ["publiek"] = new(0xf4f4ee, false),
    };

    public static void Decorate(Canvas p, string kind)
    {
        var hall = p.Hall;
        var kinds = Hang.GetValueOrDefault(kind) ?? ["poster"];
        var n = Math.Max(2, Math.Min(9, Js.Round((p.W + p.D) / 3.5)));
        string[] sides = ["back", "left", "right"];
        for (var i = 0; i < n; i++)
        {
            var type = kinds[p.Index(kinds.Length)];
            var side = sides[p.Index(3)];
            var along = side == "back" ? hall.U0 + 0.9 + p.Rnd() * Math.Max(0.1, p.W - 1.8) : hall.V0 + 2.2 + p.Rnd() * Math.Max(0.1, p.D - 3.0);
            var (width, height, y) = type == "clock" ? (0.36, 0.36, 2.05)
                : type == "noticeboard" ? (1.2, 0.9, 1.25)
                : type == "painting" ? (0.7 + p.Rnd() * 0.5, 0.5 + p.Rnd() * 0.3, 1.4 + p.Rnd() * 0.25)
                : (0.6, 0.9, 1.3 + p.Rnd() * 0.2);
            var y0 = Math.Min(y, p.Height - height - 0.2);
            p.OnWall(hall, side, type, along, width, 0.04, h: height, solid: false, y0: y0, color: PosterColors[p.Index(PosterColors.Length)],
                tag: type == "poster" && kind == "horeca" ? "menu" : null);
        }
        if (kind != "kerk" && kind != "station" && p.Chance(0.9))
            foreach (var u in (ReadOnlySpan<double>)[hall.U0 + 0.5, hall.U1 - 0.5])
                if (p.Rnd() < 0.7) p.Add("plant", u, hall.V1 - 0.55, 0.6, 0.6, FD, h: 1.0 + p.Rnd() * 0.4);
        if (kind is "winkel" or "kantoor" or "publiek" or "horeca" or "bibliotheek")
            p.Add("rug", 0, hall.V0 + 0.55, 1.0, 0.6, FD, h: 0.02, solid: false, color: p.Palette?.Accent ?? 0x555555, tag: "mat");
        if (p.Palette is { Lamp: null }) p.Palette.Lamp = Lamps.GetValueOrDefault(kind) ?? Lamps["winkel"];
    }

    // the info board of a place with a text of its own: the first wall spot that is free
    private static void InfoBoard(Canvas p)
    {
        var hall = p.Hall;
        foreach (var side in (string[])["left", "right", "back"])
            for (var k = 0; k < 6; k++)
            {
                var along = side == "back" ? hall.U0 + 1.4 + k * 1.6 : hall.V0 + 2.3 + k * 1.2;
                if (side == "back" ? along > hall.U1 - 1.0 : along > hall.V1 - 1.0) break;
                var u = side == "left" ? hall.U0 + 0.95 : side == "right" ? hall.U1 - 0.95 : along;
                var v = side == "back" ? hall.V1 - 0.95 : along;
                if (!p.Fits(new Box(u - 0.3, u + 0.3, v - 0.3, v + 0.3))) continue;
                if (p.OnWall(hall, side, "noticeboard", along, 1.2, 0.04, h: 0.9, solid: false, y0: 1.25, tag: "infobord", color: 0xf2efe6) is null) continue;
                p.UseAt("infobord", u, v, 1.0, face: side == "left" ? FW : side == "right" ? FE : FD);
                return;
            }
    }

    // ---- the lift and the stairwell of a building with floors ----

    private const double CoreLift = 1.4, CoreLanding = 1.3, CoreSide = 0.2;

    public static (bool Left, Box Zone)? LiftCoreOf(Box hall, double doorWidth, List<HallWindow>? windows = null, bool? side = null)
    {
        const double w = CoreLift + CoreSide;
        var need = doorWidth / 2 + Canvas.DoorSide;
        if (hall.V1 - hall.V0 < CoreLift + CoreLanding + 3) return null;
        var sides = new List<bool>();
        if (hall.U0 + w <= -need) sides.Add(true);
        if (hall.U1 - w >= need) sides.Add(false);
        if (sides.Count == 0) return null;
        Box Zone(bool l) => new(l ? hall.U0 : hall.U1 - w, l ? hall.U0 + w : hall.U1, hall.V0, hall.V0 + CoreLift + CoreLanding + 0.2);
        bool Free(Box z) => !(windows ?? []).Any(x => x.U0 < z.U1 && x.U1 > z.U0);
        var left = side is { } s && sides.Contains(s) ? s : sides.Where(l => Free(Zone(l))).Cast<bool?>().FirstOrDefault() ?? sides[0];
        return (left, Zone(left));
    }

    private static void PlaceLiftCore(Canvas p, bool left, LiftCore opts)
    {
        var hall = p.Hall;
        double s = left ? 1 : -1, wallU = left ? hall.U0 : hall.U1;
        var lu = wallU + s * CoreLift / 2;
        p.Items.Add(new Item { Type = "cubicle", U = lu, V = hall.V0 + CoreLift / 2, W = CoreLift, D = CoreLift, H = 2.3, Face = FB, Color = 0x9aa0a6, Tag = "lift" });
        p.Items.Add(new Item { Type = "cabinet", U = wallU + s * 0.04, V = hall.V0 + CoreLift + 0.75, W = 1.0, D = 0.08, H = 2.1, Face = left ? FE : FW, Color = 0x6b5a4a, Tag = "trapdeur" });
        p.UseAt("lift", lu, hall.V0 + CoreLift + 0.6, 0.9, face: FD);
        if (opts.Up) p.UseAt("trapop", wallU + s * 0.7, hall.V0 + CoreLift + 1.0, 0.6, face: left ? FW : FE);
        if (opts.Down) p.UseAt("trap", wallU + s * 0.7, hall.V0 + CoreLift + 0.4, 0.6, face: left ? FW : FE);
    }
}
