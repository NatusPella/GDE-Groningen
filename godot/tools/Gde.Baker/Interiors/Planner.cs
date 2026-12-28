namespace Gde.Baker.Interiors;

/// <summary>The plan of a building up to its furniture: kind, door, frame and hall (game/js/interiorrules.js planKind before the layout).</summary>
internal sealed record Shell
{
    public required bool Ok { get; init; }
    public string? Why { get; init; }
    public required Kind Kind { get; init; }
    public Entrance? Entrance { get; init; }
    public Frame Frame { get; init; }
    public Box Hall { get; init; }
    public double Height { get; init; }
    public double DoorWidth { get; init; }
    public double DoorHeight { get; init; }
    public uint Seed { get; init; }
    public string? Info { get; init; }
    public string? Style { get; init; }
    public string Label { get; init; } = "";
    public bool OpenPlan { get; init; }
}

/// <summary>interiorprofile.js gebouwprofiel.</summary>
internal sealed record Profile(string Type, int Era, int Floors, double Area, int Homes, string? Form, bool Monument)
{
    public static int EraOf(double year) => year < 1000 ? 0 : year < 1900 ? 1 : year < 1945 ? 2 : year < 1970 ? 3 : year < 1990 ? 4 : 5;

    public static Profile Of(Building b, Entrance? entrance)
    {
        double height = b.Hm != 0 ? b.Hm : b.H * 3 != 0 ? b.H * 3 : 3;
        double floors = b.Lv > 0 ? b.Lv : 0;
        if (floors == 0) floors = entrance?.Floors ?? 0;
        if (floors == 0) floors = Js.Round(height / 3.1);
        if (floors == 0) floors = 1;
        double area = 0;
        var pts = b.Pts;
        if (pts.Count >= 3)
        {
            var n = pts[0] == pts[^1] ? pts.Count - 1 : pts.Count;
            for (var i = 0; i < n; i++)
            {
                Pt p = pts[i], q = pts[(i + 1) % n];
                area += p.X * q.Y - q.X * p.Y;
            }
            area = Math.Abs(area) / 2;
        }
        return new Profile(string.IsNullOrEmpty(b.Type) ? "yes" : b.Type, b.Mon ? 1 : EraOf(b.Year), (int)Math.Max(1, Math.Min(30, floors)),
            Js.Round(area * 10) / 10, Math.Max(0, (int)b.Vo), string.IsNullOrEmpty(b.Bk) ? null : b.Bk, b.Mon);
    }
}

internal static partial class Planner
{
    public const double MinCeiling = 2.1, DoorGap = 1.2, DoorClear = 0.7, HomeUntypedW = 3.4, HomeUntypedD = 4.5;

    internal static readonly HashSet<string> SynthKinds = ["kerk", "publiek", "garage", "station"];

    /// <summary>The stable seed of a building, the same on every client.</summary>
    public static uint Seed(Building b)
    {
        double x, y;
        if (b.Sd is { } sd) (x, y) = (sd.X, sd.Y);
        else if (b.Pts.Count > 0) (x, y) = ((b.Pts.Min(p => p.X) + b.Pts.Max(p => p.X)) / 2, (b.Pts.Min(p => p.Y) + b.Pts.Max(p => p.Y)) / 2);
        else (x, y) = (0, 0);
        return Js.ToUint32(Math.Floor(Js.Hash2(x * 1.37 + 3.1, y * 0.91 - 7.7) * 4294967295));
    }

    public static double Ceiling(string kind, Entrance entrance, string? sub)
    {
        var info = Kinds.All[kind];
        if (Kinds.SubHall.TryGetValue(kind + ":" + (sub ?? "null"), out var fix) && fix.Ceil is { } ceil) return ceil;
        var raw = (entrance.FloorH != 0 ? entrance.FloorH : 3) - 0.15;
        if (kind is "kerk" or "station")
            return Math.Min(info.MaxH, Math.Max(info.MinH, (entrance.Depth != 0 ? entrance.Depth : 8) * 0.8));
        return Math.Min(info.MaxH, raw);
    }

    /// <summary>
    /// planInterior up to the layout: the kind (with the fallbacks to an outbuilding), the door and the hall.
    /// <paramref name="drawn"/> is the door of the facade builder, null when it drew none. Without a facade at all
    /// (<paramref name="noFacade"/>, b.entrance undefined) only churches, public buildings, garages and stations get a made door.
    /// </summary>
    public static Shell Plan(Building b, Entrance? drawn, Kind? spot, bool noFacade = false)
    {
        if (b.HandMade || (!string.IsNullOrEmpty(b.Landmark) && !Places.AllowsLandmark(b))) return new Shell { Ok = false, Why = "landmark", Kind = default };
        if (Kinds.Of(b, spot) is not { } kind) return new Shell { Ok = false, Why = "type", Kind = default };
        var first = PlanKind(b, drawn, kind, noFacade);
        if (first.Ok || first.Why is not ("small" or "low" or "nodoor" or "passage") || spot is not null) return first;
        foreach (var fallback in Kinds.Fallbacks(b, kind))
        {
            var other = PlanKind(b, drawn, fallback, noFacade);
            if (other.Ok) return other;
        }
        return first;
    }

    public static Shell PlanKind(Building b, Entrance? drawn, Kind ks, bool noFacade = false)
    {
        var sub = ks.Sub;
        var outbuilding = ks.Id == "garage" && Kinds.SubHall.ContainsKey("garage:" + (sub ?? "null"));
        var entrance = drawn;
        if (entrance is null && (SynthKinds.Contains(ks.Id) || !noFacade))
        {
            if (ks.Id == "kerk")
            {
                var (w, d) = Kinds.HallMin(ks.Id, sub);
                entrance = HallFinder.SynthEntranceBest(b, w, d) ?? HallFinder.SynthEntrance(b, true);
            }
            else entrance = HallFinder.SynthEntrance(b, sub == "box", outbuilding ? 2.2 : null);
        }
        if (entrance is null) return new Shell { Ok = false, Why = "nodoor", Kind = ks };
        var ceiling = Ceiling(ks.Id, entrance, sub);
        if (ceiling < MinCeiling) return new Shell { Ok = false, Why = "low", Kind = ks };
        var frame = Frame.Of(entrance.Edge, entrance.C);
        var small = ks.Id == "woning" && (string.IsNullOrEmpty(b.Type) || b.Type == "yes");
        var (minW, minD) = Kinds.HallMin(ks.Id, sub);
        if (HallFinder.FindHall(b.Pts, frame, small ? HomeUntypedW : minW, small ? HomeUntypedD : minD, DoorClear) is not { } hall)
            return new Shell { Ok = false, Why = "small", Kind = ks };
        var seed = Seed(b);
        return new Shell
        {
            Ok = true,
            Kind = ks,
            Entrance = entrance,
            Frame = frame,
            Hall = hall,
            Height = ceiling,
            DoorWidth = Math.Max(DoorGap, entrance.W + 0.2),
            DoorHeight = Math.Min(entrance.H, ceiling - 0.15),
            Seed = seed,
            Info = Places.InfoFor(b, ks.Id, sub, seed),
            Style = ks.Id == "woning" && sub is null ? Kinds.HomeStyle(b.Type, hall.U1 - hall.U0) : null,
            Label = Kinds.Label(ks.Id, sub),
            OpenPlan = Kinds.IsStoryBuilding(b.Gid),
        };
    }

    // ---- the stair of a second floor (interiorupper.js) ----

    public const double StairW = 1.1, Landing = 0.8, Slope = 1.376, StepH = 0.19, MinFloorH = 2.6, DoorClearD = 1.6;

    public static bool HasUpper(string kind, string? sub) =>
        (kind is "woning" or "kantoor" && sub != "appartement")
        || (kind == "horeca" && sub is "cafe" or "kroeg" or "restaurant")
        || (kind == "publiek" && sub is "hotel" or "gemeente" or "school")
        || (kind == "winkel" && sub is "kleding" or "tweedehands" or "elektronica" or "souvenir" or "supermarkt");

    public static Stair? MakeStairs(Box hall, double doorWidth, Mulberry32 random, double rise)
    {
        var ramp = Math.Max(2.4, rise * Slope);
        var need = ramp + Landing + DoorClearD + 1.4;
        if (hall.V1 - hall.V0 < need || hall.U1 - hall.U0 < 4.2 || rise < MinFloorH) return null;
        var left = random.Next() < 0.5;
        var u0 = left ? hall.U0 : hall.U1 - StairW;
        if (u0 < doorWidth / 2 + 0.5 && u0 + StairW > -doorWidth / 2 - 0.5 && hall.V0 + need > hall.V1) return null;
        var top = hall.V1;
        var vRamp = top - Landing;
        return new Stair(left, u0, u0 + StairW, vRamp - ramp, vRamp, top, rise, (int)Math.Ceiling(rise / StepH), left ? u0 + StairW : u0);
    }
}

internal sealed record Stair(bool Left, double U0, double U1, double VBot, double VRamp, double VTop, double Rise, int Steps, double Inner);

/// <summary>A planned building: what interiorrules.js planInterior returns, as far as the record needs it.</summary>
internal sealed record InteriorPlan
{
    public required string Kind { get; init; }
    public string? Sub { get; init; }
    public string? Style { get; init; }
    public required uint Seed { get; init; }
    public string? Info { get; init; }
    public Frame Frame { get; init; }
    public Box Hall { get; init; }
    public double DoorWidth { get; init; }
    public double DoorHeight { get; init; }
    public double Height { get; init; }
    public required Layout Layout { get; init; }
    public string Label { get; init; } = "";
    public double DoorC { get; init; }
    public IReadOnlyList<FacadeWindow> Windows { get; init; } = [];
    public Stair? Stairs { get; init; }
    public double FloorH { get; init; }
    public double Height2 { get; init; }
    public int Era { get; init; }
    public int FlatFloors { get; init; } = 1;
    public int FlatFloor { get; init; }
    public Look? Look { get; init; }
    public Profile? Profile { get; init; }
    public bool Core { get; init; }
    public bool Shop { get; init; }
    public int DoorColor { get; init; }
    public int FrameColor { get; init; }
    public int Levels => Layout.Upper is null ? 1 : 2;
    public double TopY => Layout.Upper is null ? Height : FloorH + Height2;
}
