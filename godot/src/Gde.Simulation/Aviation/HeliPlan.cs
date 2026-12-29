namespace Gde.Aviation;

public enum HeliLegKind : byte { Rings, Catch, Hold, Pad }

public readonly record struct HeliRing(double X, double Y, double Z, double Yaw);

/// <summary>One leg of a run; X/Y/Z is the point of a hold, Focus where the nose has to point.</summary>
public sealed record HeliLeg(HeliLegKind Kind, HeliRing[] Rings, double X = 0, double Y = 0, double Z = 0,
    (double X, double Y)? Focus = null, double MaxSpeed = 0);

/// <summary>One variant with its rule (game/js/heliwerk.js, helirun.js).</summary>
public sealed record HeliVariant(string Id, double TimeLimit, double RingBonus, int LandScore, int Silver, int Gold, bool Comfort, HeliLeg[] Legs);

/// <summary>The flight plans of game/js/heliplan.js and heliwerk.js: the same numbers, on the .gdt world frame.</summary>
public static class HeliPlan
{
    public const string Tour = "ballonjacht";
    public const double RingRadius = 13, HoopSlack = 1.15, StartHeight = 28, StartSide = 14;
    public const double HoldRadius = 26, HoldHeight = 12, HoldSpeed = 4.5, HoldAngle = 0.75, HoldNeed = 3, HoldDrain = 0.3;
    public const double CatchNear = 10, CatchFar = 32, CatchLow = -5, CatchHigh = 16, CatchAim = 5, CatchSpeed = 6, CatchNeed = 4,
        CatchBump = 6.5, CatchDrain = 0.25;
    public const double BalloonSpeed = 3, BalloonCruise = 62, BalloonHeading = -0.5452, BalloonX = 1587.59, BalloonY = -495.01, BalloonGone = 1800;
    public const double ComfortAcceleration = 7, ComfortClimb = 5, ComfortPer = 40, ComfortMax = 600;
    public const int RingScore = 100, CatchScore = 1000, PhotoScore = 500, LandScore = 300, BumpPenalty = 100, TimeScore = 10;

    /// <summary>The helipad of the UMCG.</summary>
    public const double PadX = 696.41, PadY = -256.0, PadRadius = 6;

    public static readonly string[] Variants = [Tour, "ambulance", "rondvlucht", "luchtfoto", "spandoek", "proefvlucht"];

    /// <summary>The story step that asks for a variant (storyarc_depth_city_air.js); the others count the tour.</summary>
    public static string VariantOf(string? step) => step switch
    {
        "dlx-ambulance" => "ambulance", "dlx-rondvluchten" => "rondvlucht", "dlx-luchtfoto" => "luchtfoto",
        "dlx-spandoek" => "spandoek", "dlx-eindvlucht" => "proefvlucht", _ => Tour,
    };

    private static readonly (double X, double Y, double Z)[] TourRings =
    [
        (553.34, -431.56, 62), (289.2, -648.68, 55), (120.57, -725.44, 45), (-130.29, -561.28, 60), (-195.34, -248.15, 72),
        (-144.66, -29.53, 58), (38.91, -20.45, 52), (300.43, 35.66, 66), (618.27, -140.7, 60), (976.17, -317.74, 64), (1294.79, -443.83, 66),
    ];

    // the photo points of the city (heliwerk.js FOTO_PLEKKEN, projected)
    private static readonly (double X, double Y) Tower = (204.13, 33.71), Market = (78.25, 179.36), Stadium = (1599.15, 1558.95), Station = (-418.95, -34.03);

    public static HeliVariant? Build(string id)
    {
        (double X, double Y) pad = (PadX, PadY);
        var home = new HeliLeg(HeliLegKind.Pad, []);
        switch (id)
        {
            case Tour:
                return new(id, 300, 3, 0, 2400, 3000, false,
                    [new(HeliLegKind.Rings, Face([.. TourRings.Select(r => (r.X, r.Y, r.Z))], pad)), new(HeliLegKind.Catch, []), home]);
            case "ambulance":
                return new(id, 210, 4, LandScore * 2, 1300, 1900, false,
                [
                    new(HeliLegKind.Rings, Face(Between(pad, Stadium, [48, 42, 38], 3, 40), pad)),
                    new(HeliLegKind.Hold, [], Stadium.X, Stadium.Y, 42), home,
                ]);
            case "rondvlucht":
                return new(id, 0, 0, LandScore, 1300, 1700, true,
                    [new(HeliLegKind.Rings, Face([.. TourRings.Take(8).Select(r => (r.X, r.Y, r.Z))], pad)), home]);
            case "luchtfoto":
                var a = Vantage(pad, Tower, 75);
                var b = Vantage((a.X, a.Y), Market, 70);
                var c = Vantage((b.X, b.Y), Stadium, 68);
                return new(id, 0, 0, LandScore, 1300, 1700, false, [a, b, c, home]);
            case "spandoek":
                return new(id, 240, 0, LandScore, 900, 1300, false,
                    [new(HeliLegKind.Rings, Face(Between(pad, Station, [26, 24, 22, 24, 26, 24], 6, 25), pad), MaxSpeed: 14), home]);
            case "proefvlucht":
                var exam = Face(Between(pad, Market, [52, 60, 56, 62], 4, 40), pad);
                return new(id, 260, 3, LandScore, 1400, 1900, false,
                    [new(HeliLegKind.Rings, exam), Vantage((exam[^1].X, exam[^1].Y), Market, 70), home]);
            default: return null;
        }
    }

    private static (double X, double Y, double Z)[] Between((double X, double Y) a, (double X, double Y) b, double[] heights, int n, double sway)
    {
        var rings = new (double, double, double)[n];
        double dx = b.X - a.X, dy = b.Y - a.Y, length = Math.Max(1, Math.Sqrt(dx * dx + dy * dy));
        double nx = -dy / length, ny = dx / length;
        for (var i = 1; i <= n; i++)
        {
            var u = i / (n + 1.0);
            var s = Math.Sin(u * Math.PI * 2) * sway;
            rings[i - 1] = (a.X + dx * u + nx * s, a.Y + dy * u + ny * s, heights[(i - 1) % heights.Length]);
        }
        return rings;
    }

    private static HeliRing[] Face((double X, double Y, double Z)[] rings, (double X, double Y) from)
    {
        var faced = new HeliRing[rings.Length];
        for (var i = 0; i < rings.Length; i++)
        {
            faced[i] = new(rings[i].X, rings[i].Y, rings[i].Z, Math.Atan2(rings[i].Y - from.Y, rings[i].X - from.X));
            from = (rings[i].X, rings[i].Y);
        }
        return faced;
    }

    // a point some way before the target on the side you come from, the nose towards it
    private static HeliLeg Vantage((double X, double Y) from, (double X, double Y) target, double height, double away = 130)
    {
        var a = Math.Atan2(target.Y - from.Y, target.X - from.X);
        return new(HeliLegKind.Hold, [], target.X - Math.Cos(a) * away, target.Y - Math.Sin(a) * away, height, target);
    }

    /// <summary>
    /// Whether the ring is flown through (true), passed by (false) or still ahead (null). Previous is where the
    /// heli was a step ago: the hoop is hit when its plane is crossed inside it.
    /// </summary>
    public static bool? Pass(HeliRing[] rings, int index, (double X, double Y, double Z)? previous, double x, double y, double z)
    {
        var r = rings[index];
        double dx = x - r.X, dy = y - r.Y, dz = z - r.Z, cos = Math.Cos(r.Yaw), sin = Math.Sin(r.Yaw);
        if (Math.Sqrt(dx * dx + dy * dy + dz * dz) <= RingRadius * 0.45) return true;
        var along = dx * cos + dy * sin;
        if (previous is { } p)
        {
            var before = (p.X - r.X) * cos + (p.Y - r.Y) * sin;
            if (before < 0 && along >= 0)
            {
                var t = before / (before - along);
                double cx = p.X + (x - p.X) * t - r.X, cy = p.Y + (y - p.Y) * t - r.Y, cz = p.Z + (z - p.Z) * t - r.Z;
                if (Math.Sqrt(cx * cx + cy * cy + cz * cz) <= RingRadius * HoopSlack) return true;
            }
        }
        var flat = Math.Sqrt(dx * dx + dy * dy);
        if (flat < 45 && along > 6) return false;
        if (index + 1 < rings.Length && along > 0 && Math.Sqrt(Math.Pow(x - rings[index + 1].X, 2) + Math.Pow(y - rings[index + 1].Y, 2)) < flat * 0.5)
            return false;
        return null;
    }

    public static bool Holds(HeliLeg leg, double x, double y, double z, double speed, double heading)
    {
        var error = leg.Focus is { } f ? Math.Abs(Math.IEEERemainder(Math.Atan2(f.Y - y, f.X - x) - heading, Math.Tau)) : 0;
        return Math.Sqrt(Math.Pow(x - leg.X, 2) + Math.Pow(y - leg.Y, 2)) <= HoldRadius && Math.Abs(z - leg.Z) <= HoldHeight
            && speed <= HoldSpeed && error <= HoldAngle;
    }

    public static int Medal(HeliVariant variant, bool success, int score) =>
        !success ? 0 : score >= variant.Gold ? 3 : score >= variant.Silver ? 2 : 1;
}
