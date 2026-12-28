using System.Text.Json;

namespace Gde.Baker.Interiors;

/// <summary>Holds the planned layouts (ground floor, upper floor, floors and homes of flats) against the trace, value for value.</summary>
internal static class LayoutCheck
{
    public static void Run(Action<string, bool, Func<string>> add, JsonElement root, Building b, Entrance? drawn, Kind? spot, bool noFacade, Func<string> where)
    {
        var want = root.GetProperty("plan");
        var ok = want.GetProperty("ok").GetBoolean();
        InteriorPlan? plan;
        string? why;
        try
        {
            (plan, why) = Planner.Full(b, drawn, spot, noFacade);
        }
        catch (Exception e)
        {
            add("layout runs", false, () => $"{where()}: {e}");
            return;
        }
        add("layout accepted", (plan is not null) == ok, () => $"{where()}: {(ok ? "ok" : want.GetProperty("why").GetString())} / {why ?? "ok"}");
        if (!ok || plan is null) return;
        Compare(add, "ground floor", want.GetProperty("layout"), plan.Layout, where);
        var head = JsonSerializer.SerializeToElement(Head(plan));
        string? off = null;
        foreach (var p in head.EnumerateObject())
            if ((off = Difference(want.TryGetProperty(p.Name, out var o) ? o : default, p.Value, p.Name)) is not null) break;
        add("plan head", off is null, () => $"{where()}: {off}");
        if (want.GetProperty("layout").TryGetProperty("upper", out var upper) && upper.ValueKind == JsonValueKind.Object)
        {
            add("upper floor there", plan.Layout.Upper is not null, where);
            if (plan.Layout.Upper is { } up) Compare(add, "upper floor", upper, up, where);
        }
        else add("upper floor there", plan.Layout.Upper is null, where);
        add("flat floor count", want.GetProperty("flatFloors").GetInt32() == plan.FlatFloors, () => $"{where()}: {want.GetProperty("flatFloors")} / {plan.FlatFloors}");
        if (!root.TryGetProperty("floors", out var floors) || floors.ValueKind != JsonValueKind.Array) return;
        var n = Math.Min(16, plan.FlatFloors);
        var index = 0;
        for (var f = 1; f < n; f++)
        {
            var up = Flats.FloorPlan(plan, f, n);
            Level(add, "flat floor", floors[index++], up, where);
            if (up?.Layout.Flat is not { } flat) continue;
            foreach (var door in flat.Doors) Level(add, "apartment", floors[index++], Flats.Apartment(plan, f, door, flat.Doors.Count), where);
        }
        add("flat levels", index == floors.GetArrayLength(), () => $"{where()}: {floors.GetArrayLength()} / {index}");
    }

    private static void Level(Action<string, bool, Func<string>> add, string part, JsonElement want, InteriorPlan? got, Func<string> where)
    {
        if (want.ValueKind == JsonValueKind.Null || got is null)
        {
            add(part, want.ValueKind == JsonValueKind.Null && got is null, () => $"{where()}: {want.ValueKind} / {got is not null}");
            return;
        }
        var height = want.GetProperty("height").GetDouble();
        var seed = want.GetProperty("seed").GetUInt32();
        add(part + " plan", height == got.Height && seed == got.Seed, () => $"{where()}: {height} {seed} / {got.Height} {got.Seed}");
        Compare(add, part, want.GetProperty("layout"), got.Layout, where);
    }

    private static object Box_(Box b) => new { u0 = b.U0, u1 = b.U1, v0 = b.V0, v1 = b.V1 };
    private static object Wall_(Wall w) => new { u0 = w.U0, u1 = w.U1, v0 = w.V0, v1 = w.V1, h = w.H };

    private static object? Stair_(Stair? s) => s is null ? null
        : new { side = s.Left ? "left" : "right", u0 = s.U0, u1 = s.U1, vBot = s.VBot, vRamp = s.VRamp, vTop = s.VTop, rise = s.Rise, n = s.Steps, inner = s.Inner };

    // what the plan says besides its layout
    private static object Head(InteriorPlan p) => new
    {
        look = p.Look is { } k ? new { wall = k.Wall, floor = k.Floor, accent = k.Accent, fabric = k.Fabric, furniture = k.Furniture, rug = k.Rug, carpet = k.Carpet, wood = k.Wood } : null,
        stairs = Stair_(p.Stairs), floorH = p.FloorH, height2 = p.Height2, era = p.Era, core = p.Core, levels = p.Levels, topY = p.TopY,
        shop = p.Shop, doorColor = p.DoorColor, frameColor = p.FrameColor,
    };

    private static object Shape(Layout l) => new
    {
        v = 1, stairs = Stair_(l.Stairs),
        kind = l.Kind, sub = l.Sub, style = l.Style, seed = l.Seed, hall = Box_(l.Hall), door = l.Door is { } d ? new { w = d.W, h = d.H } : null, height = l.Height,
        items = l.Items.Select(i => new { type = i.Type, u = i.U, v = i.V, w = i.W, d = i.D, h = i.H, face = i.Face, solid = i.Solid, y0 = i.Y0, color = i.Color, glass = i.Glass, tag = i.Tag, row = i.Row, items = i.Items, @double = i.Double, round = i.Round }),
        walls = l.Walls.Select(Wall_),
        openings = l.Openings.Select(o => new { u = o.U, v = o.V, w = o.W, axis = o.Axis.ToString(), h = o.H }),
        rooms = l.Rooms.Select(r => new { id = r.Id, role = r.Role, u0 = r.U0, u1 = r.U1, v0 = r.V0, v1 = r.V1, at = r.At is { } a ? new { u = a.U, v = a.V } : null }),
        npc = l.Npc.Select(n => new { role = n.Role, u = n.U, v = n.V, face = n.Face, pose = n.Pose, seat = n.Seat }),
        use = l.Use.Select(s => new { id = s.Id, u = s.U, v = s.V, r = s.R, face = s.Face, target = s.Target, number = s.Number, name = s.Name }),
        lamps = l.Lamps.Select(p => new[] { p.U, p.V }),
        palette = new { wall = l.Palette.Wall, floor = l.Palette.Floor, floorPattern = l.Palette.FloorPattern, accent = l.Palette.Accent, ceil = l.Palette.Ceil, sign = l.Palette.Sign, lamp = l.Palette.Lamp is { } p ? new { color = p.Color, pendant = p.Pendant } : null },
        density = l.Density,
        rails = l.Rails.Select(Wall_),
        removed = l.Removed,
        cleared = l.Cleared == 0 ? (int?)null : l.Cleared,
        blocks = l.Blocks?.Select(Box_),
    };

    private static void Compare(Action<string, bool, Func<string>> add, string part, JsonElement want, Layout got, Func<string> where)
    {
        var mine = JsonSerializer.SerializeToElement(Shape(got));
        string? difference = null;
        foreach (var p in mine.EnumerateObject())
        {
            var other = want.TryGetProperty(p.Name, out var o) ? o : default;
            difference = Difference(other, p.Value, p.Name);
            if (difference is not null) break;
        }
        add(part, difference is null, () => $"{where()} {want.GetProperty("kind")}/{(want.TryGetProperty("sub", out var s) ? s.ToString() : "")}: {difference}");
    }

    // null when equal; a property that is missing equals null. Keys the drawing alone reads (glow, seat of the game) are not ours.
    private static string? Difference(JsonElement want, JsonElement got, string path)
    {
        var wantNone = want.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null;
        if (wantNone || got.ValueKind == JsonValueKind.Null) return wantNone && got.ValueKind == JsonValueKind.Null ? null : $"{path}: {(wantNone ? "-" : want.ToString())} / {got}";
        switch (got.ValueKind)
        {
            case JsonValueKind.Object:
                foreach (var p in got.EnumerateObject())
                    if (Difference(want.TryGetProperty(p.Name, out var w) ? w : default, p.Value, $"{path}.{p.Name}") is { } d) return d;
                return null;
            case JsonValueKind.Array:
                if (want.GetArrayLength() != got.GetArrayLength()) return $"{path}: {want.GetArrayLength()} / {got.GetArrayLength()} long: {want} / {got}";
                for (var i = 0; i < got.GetArrayLength(); i++)
                    if (Difference(want[i], got[i], $"{path}[{i}]") is { } d) return d;
                return null;
            case JsonValueKind.Number:
                return want.ValueKind == JsonValueKind.Number && want.GetDouble() == got.GetDouble() ? null : $"{path}: {want} / {got}";
            case JsonValueKind.String:
                return want.ValueKind == JsonValueKind.String && want.GetString() == got.GetString() ? null : $"{path}: {want} / {got}";
            default:
                return want.ValueKind == got.ValueKind ? null : $"{path}: {want} / {got}";
        }
    }
}
