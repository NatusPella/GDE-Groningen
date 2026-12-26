using Gde.Core;

namespace Gde.Interiors;

/// <summary>Hall + plan + seed in, a furnished layout out. Deterministic: every peer builds the same from the building alone.</summary>
public static class LayoutGenerator
{
    private sealed class Draft(Layout layout, PlanTable table, DeterministicRandom random, double density)
    {
        public readonly Layout L = layout;
        public readonly List<Rect> Reserved =
        [
            new(-Layout.DoorW / 2 - 0.6, Layout.DoorW / 2 + 0.6, layout.Hall.V0 - 0.5, layout.Hall.V0 + Layout.DoorDepth),
        ];
        public readonly DeterministicRandom Random = random;

        public bool Chance(double p) => p >= 1 || Random.NextDouble() < p * density;

        public Item? Add(string type, double u, double v, Face face, Rect area, double w = 0)
        {
            var def = table.Items[type];
            var item = new Item(type, u, v, w > 0 ? w : def.W, def.D, def.H, def.Y0, face, def.Solid, def.Essential);
            var r = item.Rect;
            if (r.U0 < area.U0 - 1e-6 || r.U1 > area.U1 + 1e-6 || r.V0 < area.V0 - 1e-6 || r.V1 > area.V1 + 1e-6) return null;
            if (def.Y0 > 0 || def.H > 0.05)
            {
                foreach (var z in Reserved) if (r.Meets(z) && (def.Solid || type is "chair" or "stool")) return null;
                foreach (var z in L.Walls) if (r.Meets(z)) return null;
                foreach (var other in L.Items)
                {
                    if (!other.Solid || !r.Meets(other.Rect, def.Solid ? 0.04 : -0.01)) continue;
                    if (!def.Solid && def.Y0 > 0 && other.H < def.Y0 - 0.05) continue;
                    return null;
                }
            }
            L.Items.Add(item);
            return item;
        }

        public Item? OnWall(Rect area, string side, string type, double along, double w = 0)
        {
            var def = table.Items[type];
            var (u, v, face) = side switch
            {
                "back" => (along, area.V1 - def.D / 2, Face.Door),
                "front" => (along, area.V0 + def.D / 2, Face.Back),
                "left" => (area.U0 + def.D / 2, along, Face.East),
                _ => (area.U1 - def.D / 2, along, Face.West),
            };
            return Add(type, u, v, face, area, w);
        }

        public ItemDef Def(string type) => table.Items[type];
    }

    public static Layout Generate(PlanTable table, PlanRule plan, Rect hall, double height, ulong seed)
    {
        Layout? last = null;
        foreach (var density in (ReadOnlySpan<double>)[1, 0.6, 0.3, 0])
        {
            var layout = last = new Layout { Hall = hall, Height = height, Palette = plan.Palette };
            Furnish(new Draft(layout, table, new DeterministicRandom(seed ^ 0x9e3779b97f4a7c15), density), plan);
            if (Repair(layout)) return layout;
        }
        // nothing fits without cutting something off: an empty room is always walkable
        last!.Items.Clear();
        last.Walls.Clear();
        last.Rooms.Clear();
        Repair(last);
        return last;
    }

    private static void Furnish(Draft d, PlanRule plan)
    {
        var front = d.L.Hall;
        if (plan.Back is { } back && front.Depth >= back.MinD && front.Width >= back.MinW) front = BackRooms(d, back);
        foreach (var rule in plan.Furniture)
        {
            if (rule.IfNoRoom is { } id && d.L.Rooms.Any(r => r.Id == id)) continue;
            Place(d, front, rule);
        }
        foreach (var use in plan.Use ?? [])
            if (d.L.Items.FirstOrDefault(i => i.Type == use.On) is { } target)
                d.L.Use.Add(new UseSpot(use.Id, target.U, target.V - target.D / 2 - 0.6, 1.2));
        foreach (var npc in plan.Npc ?? [])
            for (var n = 0; n < npc.Count; n++)
                if (d.Chance(npc.Chance)) Scatter(d, front, npc.Role);
        Decorate(d, d.L.Hall);
        int nu = Math.Max(1, (int)Math.Round(d.L.Hall.Width / 3.6)), nv = Math.Max(1, (int)Math.Round(d.L.Hall.Depth / 3.6));
        for (var i = 0; i < nu; i++)
        for (var k = 0; k < nv; k++)
            d.L.Lamps.Add((d.L.Hall.U0 + (i + 0.5) * d.L.Hall.Width / nu, d.L.Hall.V0 + (k + 0.5) * d.L.Hall.Depth / nv));
    }

    private static Rect BackRooms(Draft d, BackRule back)
    {
        var h = d.L.Hall;
        var depth = Math.Min(back.Depth, h.Depth * 0.4);
        var at = h.V1 - depth;
        const double t = Layout.PartitionT / 2, door = 1.0;
        var rooms = back.Rooms.Where(r => h.Width >= r.MinW).ToList();
        var total = rooms.Sum(r => r.Share);
        var u = h.U0;
        for (var i = 0; i < rooms.Count; i++)
        {
            var u1 = i == rooms.Count - 1 ? h.U1 : u + h.Width * rooms[i].Share / total;
            var mid = (u + u1) / 2;
            d.L.Walls.Add(new Rect(u, mid - door / 2, at - t, at + t));
            d.L.Walls.Add(new Rect(mid + door / 2, u1, at - t, at + t));
            d.Reserved.Add(new Rect(mid - door / 2 - 0.3, mid + door / 2 + 0.3, at - 1.0, at + 1.0));
            if (i > 0) d.L.Walls.Add(new Rect(u - t, u + t, at + t, h.V1));
            var area = new Rect(u + (i > 0 ? t : 0), u1 - (i < rooms.Count - 1 ? t : 0), at + t, h.V1);
            d.L.Rooms.Add(new Room(rooms[i].Id, area));
            foreach (var rule in rooms[i].Furniture) Place(d, area, rule);
            u = u1;
        }
        return new Rect(h.U0, h.U1, h.V0, at - t);
    }

    private static void Place(Draft d, Rect area, FurnitureRule rule)
    {
        if (area.Width < rule.MinW || area.Depth < rule.MinD) return;
        var def = d.Def(rule.Type);
        var mid = (area.U0 + area.U1) / 2;
        switch (rule.Place)
        {
            case "counter":
            {
                if (!d.Chance(rule.Chance)) return;
                var w = Math.Min(area.Width - 1.6, Math.Max(2.2, area.Width * 0.55));
                if (rule.MaxW > 0) w = Math.Min(w, rule.MaxW);
                w = Math.Max(w, Math.Min(1.4, area.Width - 0.2));
                var v = area.V1 - Math.Clamp(area.Depth * 0.35, 1.5, 2.3);
                if (d.Add(rule.Type, mid, v, Face.Door, area, w) is not { } counter) return;
                if (rule.Staff is { } staff) d.L.People.Add(new Person(staff, mid, (counter.Rect.V1 + area.V1) / 2, Face.Door, true));
                if (rule.Use is { } use) d.L.Use.Add(new UseSpot(use, mid, counter.Rect.V0 - 0.7, 1.4));
                return;
            }
            case "sidebar":
            {
                var left = d.Random.Below(2) == 0;
                var length = Math.Min(area.Depth - 2.6, Math.Max(2.4, area.Depth * 0.55));
                if (length < 1.5) return;
                var v = area.V1 - 0.6 - length / 2;
                var u = left ? area.U0 + 1.55 : area.U1 - 1.55;
                if (d.Add(rule.Type, u, v, left ? Face.East : Face.West, area, length) is null) return;
                if (rule.Staff is { } staff) d.L.People.Add(new Person(staff, left ? area.U0 + 0.7 : area.U1 - 0.7, v, left ? Face.East : Face.West, true));
                if (rule.Use is { } use) d.L.Use.Add(new UseSpot(use, left ? u + 1.05 : u - 1.05, v, 1.5));
                return;
            }
            case "back" or "front" or "left" or "right":
            {
                var along = rule.Place is "back" or "front";
                double from = along ? area.U0 : area.V0 + (rule.Place == "front" ? 0 : 0.2), to = along ? area.U1 : area.V1 - 0.2;
                if (rule.Run)
                {
                    for (var a = from + def.W / 2; a <= to - def.W / 2 + 1e-6; a += def.W + 0.05)
                        if (d.Chance(rule.Chance)) d.OnWall(area, rule.Place, rule.Type, a);
                    return;
                }
                for (var n = 0; n < rule.Count; n++)
                {
                    if (!d.Chance(rule.Chance)) continue;
                    for (var tries = 0; tries < 8; tries++)
                    {
                        var room = Math.Max(0, to - from - def.W);
                        var a = rule.Centred && tries == 0 ? (from + to) / 2 : from + def.W / 2 + d.Random.NextDouble() * room;
                        if (d.OnWall(area, rule.Place, rule.Type, a) is not { } item) continue;
                        if (rule.Use is { } use) d.L.Use.Add(new UseSpot(use, item.U, item.Rect.V0 - 0.6, 1.2));
                        if (rule.Chairs) d.Add("chair", item.Face == Face.East ? item.Rect.U1 + 0.3 : item.Rect.U0 - 0.3, item.V, item.Face, area);
                        break;
                    }
                }
                return;
            }
            case "corner":
            {
                if (!d.Chance(rule.Chance)) return;
                double half = Math.Max(def.W, def.D) / 2 + 0.05;
                if (d.Add(rule.Type, area.U0 + half, area.V1 - half, Face.Door, area) is null)
                    d.Add(rule.Type, area.U1 - half, area.V1 - half, Face.Door, area);
                return;
            }
            case "center":
            {
                if (!d.Chance(rule.Chance)) return;
                Table(d, area, rule, mid + (d.Random.NextDouble() - 0.5) * Math.Max(0, area.Width - def.W - 2), (area.V0 + area.V1) / 2);
                return;
            }
            case "rug":
                d.Add(rule.Type, mid, (area.V0 + area.V1) / 2, Face.Door, area);
                return;
            case "tables" or "rows":
            {
                // a grid of free-standing pieces with aisles of at least 1 m
                double stepU = def.W + (rule.Chairs ? 1.6 : 1.2), stepV = def.D + (rule.Chairs ? 1.6 : 1.2);
                for (var v = area.V0 + Layout.DoorDepth + def.D / 2; v <= area.V1 - def.D / 2 - 1.0; v += stepV)
                for (var u = area.U0 + 1.0 + def.W / 2; u <= area.U1 - 1.0 - def.W / 2 + 1e-6; u += stepU)
                    if (d.Chance(rule.Chance * 0.85)) Table(d, area, rule, u, v);
                return;
            }
            case "pews":
            {
                var w = Math.Min(def.W, area.Width / 2 - 1.2);
                if (w < 1) return;
                for (var v = area.V0 + Layout.DoorDepth + def.D; v <= area.V1 - 3; v += def.D + 0.8)
                foreach (var u in (ReadOnlySpan<double>)[mid - 0.7 - w / 2, mid + 0.7 + w / 2])
                    if (d.Chance(rule.Chance)) d.Add(rule.Type, u, v, Face.Back, area, w);
                return;
            }
            default:
                throw new InvalidDataException($"unknown place {rule.Place}");
        }
    }

    private static void Table(Draft d, Rect area, FurnitureRule rule, double u, double v)
    {
        if (d.Add(rule.Type, u, v, Face.Door, area) is not { } item || !rule.Chairs) return;
        d.Add("chair", u, item.Rect.V0 - 0.28, Face.Back, area);
        d.Add("chair", u, item.Rect.V1 + 0.28, Face.Door, area);
    }

    private static void Scatter(Draft d, Rect area, string role)
    {
        for (var tries = 0; tries < 20; tries++)
        {
            double u = area.U0 + 0.6 + d.Random.NextDouble() * Math.Max(0, area.Width - 1.2);
            double v = area.V0 + Layout.DoorDepth + d.Random.NextDouble() * Math.Max(0.1, area.Depth - Layout.DoorDepth - 0.5);
            if (!d.L.Free(u, v) || d.L.People.Any(p => Math.Abs(p.U - u) < 1.2 && Math.Abs(p.V - v) < 1.2)) continue;
            d.L.People.Add(new Person(role, u, v, (Face)d.Random.Below(4), false));
            return;
        }
    }

    private static void Decorate(Draft d, Rect hall)
    {
        var count = Math.Clamp((int)Math.Round((hall.Width + hall.Depth) / 3.5), 2, 9);
        for (var i = 0; i < count; i++)
        {
            var type = d.Random.Below(4) switch { 0 => "clock", 1 => "noticeboard", _ => "painting" };
            var side = d.Random.Below(3) switch { 0 => "back", 1 => "left", _ => "right" };
            var along = side == "back"
                ? hall.U0 + 0.9 + d.Random.NextDouble() * Math.Max(0.1, hall.Width - 1.8)
                : hall.V0 + 2.2 + d.Random.NextDouble() * Math.Max(0.1, hall.Depth - 3);
            d.OnWall(hall, side, type, along);
        }
        foreach (var u in (ReadOnlySpan<double>)[hall.U0 + 0.3, hall.U1 - 0.3])
            if (d.Chance(0.5)) d.Add("plant", u, hall.V1 - 0.3, Face.Door, hall);
    }

    /// <summary>Drops unreachable people and removes furniture until every spot and room can be reached.</summary>
    private static bool Repair(Layout l)
    {
        l.People.RemoveAll(p => !p.Staff && !l.Free(p.U, p.V));
        for (var round = 0; round < 40; round++)
        {
            var grid = l.Grid();
            l.People.RemoveAll(p => !p.Staff && !grid.ReachableNear(p.U, p.V, 0.5));
            (double U, double V)? blocked = null;
            foreach (var s in l.Use)
                if (blocked is null && !grid.ReachableNear(s.U, s.V, s.Reach * 0.6)) blocked = (s.U, s.V);
            foreach (var r in l.Rooms)
                if (blocked is null && !grid.ReachableNear((r.Area.U0 + r.Area.U1) / 2, (r.Area.V0 + r.Area.V1) / 2, Math.Min(1.2, Math.Min(r.Area.Width, r.Area.Depth) / 2)))
                    blocked = ((r.Area.U0 + r.Area.U1) / 2, (r.Area.V0 + r.Area.V1) / 2);
            if (blocked is null && !grid.Reached.Any(x => x)) blocked = (0, l.Hall.V0);
            if (blocked is not { } at) return true;
            var worst = l.Items.Where(i => i.Solid && !i.Essential)
                .OrderBy(i => (i.U - at.U) * (i.U - at.U) + (i.V - at.V) * (i.V - at.V)).FirstOrDefault()
                ?? l.Items.Where(i => i.Solid).OrderBy(i => (i.U - at.U) * (i.U - at.U) + (i.V - at.V) * (i.V - at.V)).FirstOrDefault();
            if (worst is null) return false;
            l.Items.Remove(worst);
        }
        return false;
    }
}
