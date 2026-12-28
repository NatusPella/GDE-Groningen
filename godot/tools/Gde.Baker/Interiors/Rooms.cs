namespace Gde.Baker.Interiors;

/// <summary>A partition of the room plan; DoorAt is null for a plain wall.</summary>
internal sealed record RoomPart(char Axis, double At, double From, double To, double? DoorAt, double? DoorW = null);

internal sealed record RoomPlan(List<Room> Rooms, List<RoomPart> Parts);

/// <summary>The rooms of an interior (game/js/interiorrooms.js): a front room, a corridor and the rooms behind it.</summary>
internal static class RoomPlanner
{
    private const double GangW = 1.15, RoomMin = 2.0, Doorway = 0.9, WallT = 0.12;

    private sealed record Programme(string Id, string Role, double W = 1, double Min = RoomMin);

    private static (Programme Front, Programme[] Back) Of(string kind, Profile pr)
    {
        static Programme P(string id, string role, double w = 1, double min = RoomMin) => new(id, role, w, min);
        var area = pr.Area;
        return kind switch
        {
            "winkel" => (P("winkelvloer", "winkel"), [P("magazijn", "opslag", 1.4), .. area >= 120 ? [P("kantine", "personeel", 0.7)] : Array.Empty<Programme>(), P("toilet", "wc", 0.35, 1.3)]),
            "horeca" => (P("zaal", "gasten"), [P("keuken", "keuken", 1.4), P("toilet", "wc", 0.5, 1.5), P("opslag", "opslag", 0.6)]),
            "kantoor" => (P("receptie", "ontvangst"), [P("kantoortuin", "werken", 1.6), P("vergaderkamer", "vergaderen", 1.0), P("pantry", "keuken", 0.6),
                .. area >= 160 ? [P("kantoor", "werken", 0.9)] : Array.Empty<Programme>(), P("toilet", "wc", 0.35, 1.3)]),
            "publiek" => (P("hal", "ontvangst"), [P("wachtruimte", "wachten", 1.0), P("spreekkamer", "werken", 0.9), P("kantoor", "werken", 0.8), P("toilet", "wc", 0.35, 1.3)]),
            "kerk" => (P("schip", "kerk"), [P("consistorie", "werken", 1.0)]),
            "station" => (P("stationshal", "ontvangst"), [P("loket", "werken", 1.0), P("toilet", "wc", 0.4, 1.4)]),
            "bibliotheek" => (P("uitleen", "ontvangst"), [P("leeszaal", "lezen", 1.5), P("kantoor", "werken", 0.7)]),
            "garage" => (P("werkplaats", "werkplaats"), [P("kantoortje", "werken", 1.0), P("opslag", "opslag", 0.8)]),
            _ => (P("woonkamer", "wonen"), [P("keuken", "keuken", 1.1), P("badkamer", "bad", 0.6, 1.6), P("slaapkamer", "slapen", 1.2),
                .. area >= 90 ? [P("slaapkamer2", "slapen", 1.0)] : Array.Empty<Programme>(), .. area >= 130 ? [P("werkkamer", "werken", 0.8)] : Array.Empty<Programme>(),
                P("toilet", "wc", 0.35, 1.3)]),
        };
    }

    private static double FrontShare(string kind) => kind switch
    {
        "woning" => 0.45, "winkel" => 0.68, "horeca" => 0.62, "kantoor" => 0.3, "publiek" => 0.4, "kerk" => 0.82, "station" => 0.7,
        "bibliotheek" => 0.6, "garage" => 0.72, _ => 0.5,
    };

    private sealed class Side(double u0, double u1, double wallAt, int dir)
    {
        public readonly double U0 = u0, U1 = u1, WallAt = wallAt;
        public readonly int Dir = dir;
        public double? V1;
        public double Len;
        public int N;
    }

    public static RoomPlan Plan(string kind, Box hall, uint seed, Profile pr, bool multi = false, bool wantsLift = false)
    {
        var prog = Of(kind, pr);
        var rnd = new Mulberry32(seed ^ 0x6a09e667);
        double w = hall.U1 - hall.U0, d = hall.V1 - hall.V0;
        var rooms = new List<Room>();
        var parts = new List<RoomPart>();
        var result = new RoomPlan(rooms, parts);
        var wantStair = multi || pr.Floors > 1;
        var wantLift = wantStair && (wantsLift || (pr.Homes >= 6 && pr.Floors >= 4));
        // the back zone: at least one room deep behind the front room, else the whole hall is the front room
        var vF = hall.V0 + Math.Max(3.2, d * (FrontShare(kind) + (rnd.Next() - 0.5) * 0.08));
        if (hall.V1 - vF < RoomMin + 0.2 || w < 2.6)
        {
            rooms.Add(new Room(prog.Front.Id, prog.Front.Role, hall));
            return result;
        }
        rooms.Add(new Room(prog.Front.Id, prog.Front.Role, hall with { V1 = vF - WallT / 2 }));
        var back = hall with { V0 = vF + WallT / 2 };
        var length = back.V1 - back.V0;
        var two = w >= GangW + 2 * (RoomMin + 0.2);
        var one = !two && w >= GangW + RoomMin + 0.2;
        if (!two && !one)
        {
            EnSuite(result, prog.Back, back, vF, rnd, wantStair);
            return result;
        }
        var gu = two
            ? Math.Max(hall.U0 + RoomMin + 0.2 + GangW / 2, Math.Min(hall.U1 - RoomMin - 0.2 - GangW / 2, 0))
            : Math.Abs(hall.U0 - 0) <= Math.Abs(hall.U1 - 0) ? hall.U0 + GangW / 2 : hall.U1 - GangW / 2;
        double g0 = gu - GangW / 2, g1 = gu + GangW / 2;
        parts.Add(new RoomPart('u', vF, hall.U0, hall.U1, gu, Math.Min(1.0, GangW - 0.1)));
        // the stair (and lift) at the end of the corridor
        var endV = back.V1;
        var sides = new List<Side>();
        if (g0 - hall.U0 >= RoomMin) sides.Add(new Side(hall.U0, g0, g0, -1));
        if (hall.U1 - g1 >= RoomMin) sides.Add(new Side(g1, hall.U1, g1, 1));
        if (wantStair && length >= 3.0 + RoomMin)
        {
            var sd = sides[0];
            var st = new Box(sd.Dir < 0 ? sd.U0 : g0, sd.Dir < 0 ? g1 : sd.U1, back.V1 - 3.0, back.V1);
            rooms.Add(new Room("trappenhuis", "trap", st));
            endV = st.V0;
            sd.V1 = endV;
            if (wantLift && sides.Count > 1)
            {
                var sd2 = sides[1];
                var lw = Math.Min(2.0, sd2.U1 - sd2.U0);
                var li = new Box(sd2.Dir < 0 ? sd2.U1 - lw : sd2.U0, sd2.Dir < 0 ? sd2.U1 : sd2.U0 + lw, back.V1 - 2.0, back.V1);
                rooms.Add(new Room("lift", "lift", li));
                parts.Add(new RoomPart('v', sd2.WallAt, li.V0, li.V1, (li.V0 + li.V1) / 2, Doorway));
                if (li.U1 - li.U0 < sd2.U1 - sd2.U0 - 0.05) parts.Add(new RoomPart('v', sd2.Dir < 0 ? li.U0 : li.U1, li.V0, li.V1, null));
                sd2.V1 = li.V0;
                parts.Add(new RoomPart('u', li.V0, Math.Min(li.U0, sd2.U0), Math.Max(li.U1, sd2.U1), null));
            }
            // the wall that closes the side room off from the stair well
            parts.Add(new RoomPart('u', endV, sd.U0, sd.U1, null));
        }
        // the rooms on each side of the corridor, stacked along v
        var queue = new List<Side>();
        foreach (var sd in sides)
        {
            var v1 = sd.V1 ?? back.V1;
            var len = v1 - back.V0;
            if (len < RoomMin)
            {
                sd.N = 0;
                continue;
            }
            sd.Len = len;
            sd.V1 = v1;
            sd.N = (int)Math.Max(1, Math.Floor(len / 2.4));
            queue.Add(sd);
        }
        var cap = queue.Sum(s => s.N);
        var take = prog.Back.Take(Math.Max(1, cap)).ToList();
        queue = queue.OrderByDescending(s => s.Len).ToList();
        var per = queue.Select(_ => new List<Programme>()).ToList();
        for (var i = 0; i < take.Count; i++)
        {
            var k = queue.Count > 1 ? i % 2 : 0;
            if (per[k].Count < queue[k].N) per[k].Add(take[i]);
            else if (1 - k >= 0 && 1 - k < queue.Count && per[1 - k].Count < queue[1 - k].N) per[1 - k].Add(take[i]);
        }
        for (var q = 0; q < queue.Count; q++)
        {
            var sd = queue[q];
            var rs = per[q];
            if (rs.Count == 0) continue;
            var lens = Lengths(rs, sd.Len);
            var v = back.V0;
            for (var i = 0; i < rs.Count; i++)
            {
                var r = rs[i];
                var v1 = i == rs.Count - 1 ? sd.V1!.Value : v + lens[i];
                var room = new Box(sd.U0, sd.U1, v + (i != 0 ? WallT / 2 : 0), v1 - (i < rs.Count - 1 ? WallT / 2 : 0));
                rooms.Add(new Room(r.Id, r.Role, room));
                var dv = Math.Min(room.V1 - 0.55, Math.Max(room.V0 + 0.55, room.V0 + 0.5 + Doorway / 2 + rnd.Next() * Math.Max(0, room.V1 - room.V0 - 1.0 - Doorway)));
                parts.Add(new RoomPart('v', sd.WallAt, room.V0 - (i != 0 ? WallT / 2 : 0), v1, dv, Doorway));
                if (i < rs.Count - 1) parts.Add(new RoomPart('u', v1, sd.U0, sd.U1, null));
                v = v1;
            }
        }
        return result;
    }

    // the lengths by weight, each at least its minimum
    private static double[] Lengths(List<Programme> rs, double total)
    {
        double weights = 0;
        foreach (var r in rs) weights += r.W;
        var lens = rs.Select(r => Math.Max(r.Min, total * r.W / weights)).ToArray();
        double sum = 0;
        foreach (var x in lens) sum += x;
        var over = sum - total;
        if (over > 0)
        {
            var flex = lens.Select((x, i) => x - rs[i].Min).ToArray();
            double ft = 0;
            foreach (var x in flex) ft += x;
            if (ft == 0) ft = 1;
            lens = lens.Select((x, i) => x - over * flex[i] / ft).ToArray();
        }
        return lens;
    }

    // rooms one behind the other across the whole width, each opening into the one before
    private static void EnSuite(RoomPlan result, Programme[] back, Box zone, double vF, Mulberry32 rnd, bool wantStair)
    {
        double u0 = zone.U0, u1 = zone.U1;
        var at = Math.Max(u0 + 0.55, Math.Min(u1 - 0.55, 0));
        result.Parts.Add(new RoomPart('u', vF, u0, u1, at, Doorway));
        var length = zone.V1 - zone.V0;
        var n = (int)Math.Max(1, Math.Min(back.Length + (wantStair ? 1 : 0), Math.Floor(length / 2.6)));
        var rs = back.Take(n - (wantStair && n > 1 ? 1 : 0)).ToList();
        if (wantStair && n > 1) rs.Add(new Programme("trappenhuis", "trap", 0.8, 2.4));
        // fewer rooms when their minimum depths do not fit (the stair, last, stays)
        while (rs.Count > 1)
        {
            double need = 0;
            foreach (var r in rs) need += r.Min + WallT;
            if (!(need > length)) break;
            rs.RemoveAt(rs[^1].Role == "trap" ? rs.Count - 2 : rs.Count - 1);
        }
        var lens = Lengths(rs, length);
        var v = zone.V0;
        for (var i = 0; i < rs.Count; i++)
        {
            var r = rs[i];
            var v1 = i == rs.Count - 1 ? zone.V1 : v + lens[i];
            var room = new Box(u0, u1, v + (i != 0 ? WallT / 2 : 0), Math.Min(zone.V1, v1) - (i < rs.Count - 1 ? WallT / 2 : 0));
            result.Rooms.Add(new Room(r.Id, r.Role, room));
            if (i < rs.Count - 1)
            {
                var da = Math.Max(u0 + 0.55, Math.Min(u1 - 0.55, at + (rnd.Next() - 0.5) * 0.8));
                result.Parts.Add(new RoomPart('u', v1, u0, u1, da, Doorway));
            }
            v = v1;
        }
    }
}
