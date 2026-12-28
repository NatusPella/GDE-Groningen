namespace Gde.Baker.Interiors;

/// <summary>One building to its record (tools/interior-bake/building.mjs record and writeLevel); the reader is
/// Gde.Simulation/Interiors/Baked.cs.</summary>
internal static class Record
{
    private sealed record Level(InteriorPlan Plan, Layout Layout, int Floor, int Apartment, string Name, Stair? Stairs, double Height);

    public static byte[] Write(InteriorPlan plan, Shapes shapes, Action<string> count)
    {
        var w = new RecordWriter();
        w.Str(plan.Kind);
        w.Str(plan.Sub);
        w.Str(plan.Label);
        w.Str(plan.Info);
        w.U32(plan.Seed);
        var f = plan.Frame;
        foreach (var v in (ReadOnlySpan<double>)[f.Ox, f.Oy, f.Tx, f.Ty, f.Nx, f.Ny]) w.F64(v);
        w.Cm(plan.DoorWidth);
        w.Cm(plan.DoorHeight);
        var windows = LayoutGeometry.FacadeWindows(plan.Hall, plan.DoorWidth, plan.Windows, plan.DoorC).Take(255).ToList();
        w.U8(windows.Count);
        foreach (var q in windows)
        {
            w.Cm(q.U0);
            w.Cm(q.U1);
            w.Cm(q.Sill);
            w.Cm(q.Top);
            w.U8(q.Shop ? 1 : 0);
        }
        var levels = Levels(plan, count);
        w.U16(levels.Count);
        foreach (var level in levels) Write(w, level, shapes);
        return w.Done();
    }

    // every floor: ground floor, the etage, the floors of a flat or an office and the homes behind their doors
    private static List<Level> Levels(InteriorPlan plan, Action<string> count)
    {
        List<Level> list = [new(plan, plan.Layout, 0, 0, "", plan.Stairs, plan.Height)];
        if (plan.Layout.Upper is { } upper && plan.Stairs is not null)
        {
            list.Add(new(plan, upper, 1, 0, "", plan.Stairs, plan.Height2));
            count("etages");
        }
        var floors = Math.Min(16, plan.FlatFloors != 0 ? plan.FlatFloors : 1);
        for (var f = 1; f < floors; f++)
        {
            if (Flats.FloorPlan(plan, f, floors) is not { } up) continue;
            list.Add(new(up, up.Layout, f, 0, "", null, up.Height));
            count("floors");
            var doors = up.Layout.Flat?.Doors ?? [];
            foreach (var door in doors)
            {
                if (Flats.Apartment(plan, f, door, doors.Count) is not { } home) continue;
                list.Add(new(home, home.Layout, f, door.Number, door.Name, null, home.Height));
                count("apartments");
            }
        }
        return list;
    }

    private static void Write(RecordWriter w, Level level, Shapes shapes)
    {
        var (plan, l, floor, apartment, name, stairs, height) = level;
        var palette = l.Palette;
        var hall = l.Hall;
        w.U8(floor);
        w.U16(apartment);
        w.Str(name);
        foreach (var v in (ReadOnlySpan<double>)[hall.U0, hall.U1, hall.V0, hall.V1, height]) w.Cm(v);
        w.Rgb(palette.Wall);
        w.Rgb(palette.Floor);
        w.Rgb(palette.Ceil);
        w.Rgb(palette.Accent);
        w.U8(palette.FloorPattern);
        w.Rgb(palette.Lamp?.Color ?? 0xfff1d6);
        w.U8(palette.Lamp is { Pendant: true } ? 1 : 0);
        var walls = l.Walls.Take(255).ToList();
        w.U8(walls.Count);
        foreach (var q in walls)
            foreach (var v in (ReadOnlySpan<double>)[q.U0, q.U1, q.V0, q.V1, q.H])
                w.Cm(v);
        var rooms = l.Rooms.Take(255).ToList();
        w.U8(rooms.Count);
        foreach (var r in rooms)
        {
            w.Str(r.Id);
            foreach (var v in (ReadOnlySpan<double>)[r.U0, r.U1, r.V0, r.V1]) w.Cm(v);
        }
        w.U16(l.Items.Count);
        for (var k = 0; k < l.Items.Count; k++)
        {
            var it = l.Items[k];
            w.Str(it.Type);
            var piece = new FurnitureItem(it.Type, it.U, it.V, it.W, it.D, it.H, it.Y0, it.Color, it.Glass == true, it.Double == true, it.Tag ?? "", it.Solid);
            w.U64(shapes.Of(piece, palette.Accent, plan.Kind, plan.Sub, k));
            foreach (var v in (ReadOnlySpan<double>)[it.U, it.V, it.W, it.D, it.H, it.Y0 ?? 0]) w.Cm(v);
            w.U8((it.Face & 3) | (it.Solid ? 4 : 0));
        }
        var people = l.Npc.Take(255).ToList();
        w.U8(people.Count);
        foreach (var n in people)
        {
            w.Str(n.Role);
            w.Cm(n.U);
            w.Cm(n.V);
            w.U8((n.Face & 3) | (n.Pose == "sit" ? 4 : 0) | (LayoutGeometry.Staff.Contains(n.Role) ? 8 : 0));
        }
        w.U16(l.Use.Count);
        foreach (var s in l.Use)
        {
            w.Str(s.Id);
            w.Cm(s.U);
            w.Cm(s.V);
            w.Cm(s.R);
            w.U16(s.Number ?? 0);
            w.Str(s.Name);
        }
        var lamps = l.Lamps.Take(255).ToList();
        w.U8(lamps.Count);
        foreach (var (u, v) in lamps)
        {
            w.Cm(u);
            w.Cm(v);
        }
        // the small things of the room itself: shoes by the door, pots on the sills, a rug, boxes in a garage
        var windows = floor != 0 ? null : LayoutGeometry.FacadeWindows(plan.Hall, plan.DoorWidth, plan.Windows, plan.DoorC);
        var bare = new DressInput(hall, l.Door?.W ?? 0,
            [.. l.Walls.Select(q => q.Box), .. l.Items.Where(it => it.Solid).Select(it => it.Rect)],
            [], l.Rooms.Select(r => (r.Area, r.Role)).ToList());
        var room = Dressing.Dress(bare, new DressContext(plan.Kind, plan.Sub, plan.Seed ^ (uint)floor, plan.Era, "middel", windows)).Take(255).ToList();
        w.U8(room.Count);
        foreach (var b in room)
        {
            foreach (var v in (ReadOnlySpan<double>)[b.U0, b.U1, b.V0, b.V1, b.Y0, b.Y1]) w.Cm(v);
            w.Rgb(b.Color);
            w.U8(b.Group);
        }
        w.U8(stairs is null ? 0 : 1);
        if (stairs is not null)
            foreach (var v in (ReadOnlySpan<double>)[stairs.U0, stairs.U1, stairs.VBot, stairs.VRamp, stairs.VTop, stairs.Rise])
                w.Cm(v);
    }
}
