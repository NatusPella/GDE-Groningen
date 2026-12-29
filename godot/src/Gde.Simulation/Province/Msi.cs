using System.Text.Json;

namespace Gde.Province;

/// <summary>One matrix signal gantry over a motorway carriageway (game/data/msi_groningen.json, NDW open data).</summary>
public sealed record MsiPortal(double X, double Y, string Road, string Lane, double Km, double Ux, double Uy, int Lanes);

/// <summary>What a gantry shows: the speed per lane (0: dark) and why.</summary>
public readonly record struct MsiShow(int Kmh, MsiReason Reason);

public enum MsiReason : byte { Blank, Regime, Rain, Jam, Incident }

/// <summary>The picture over one lane: the number (or dark), a red cross, or the arrow to the lane left or right.</summary>
public enum MsiLane : byte { Speed, Cross, Left, Right }

/// <summary>A text panel beside or over the road (the DRIPs of the NDW table); the live texts are not fetched.</summary>
public sealed record MsiDrip(double X, double Y, double Ux, double Uy, bool OverRoad = false);

/// <summary>
/// The matrix signs of game/js/roadsigns/msi.js. One rule for the board and the fine: an accident ahead 50 or 70, a jam 50 or
/// 70, the fixed regime of the Ring, 80 in the rain, otherwise dark. Every screen works it out from the same weather.
/// </summary>
public sealed class MsiNetwork
{
    public const int RainKmh = 80;
    private const double Grid = 1000, LimitReach = 900, LimitWidth = 30;

    // the fixed limits (NDW snapshot): the Ring Zuid and Julianaplein at 80, N370 and N46 at 70
    private static readonly (string Road, double From, double To, int Kmh, string Lanes)[] Regime =
    [
        ("N7", 195.2, 201.0, 80, ""), ("A28", 199.0, 200.5, 80, "LR"), ("A28", 199.0, 200.6, 50, "btdehj"),
        ("N370", 3.5, 4.0, 70, ""), ("N46", 3.8, 4.0, 70, ""),
    ];

    private readonly Dictionary<(int, int), List<MsiPortal>> _grid = [];
    public IReadOnlyList<MsiPortal> Portals { get; }

    public IReadOnlyList<MsiDrip> Drips { get; }

    public MsiNetwork(IReadOnlyList<MsiPortal> portals, IReadOnlyList<MsiDrip>? drips = null)
    {
        Portals = portals;
        Drips = drips ?? [];
        foreach (var p in portals)
        {
            var key = Cell(p.X, p.Y);
            if (!_grid.TryGetValue(key, out var list)) _grid[key] = list = [];
            list.Add(p);
        }
    }

    public static MsiNetwork Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var portals = new List<MsiPortal>();
        foreach (var p in document.RootElement.GetProperty("portalen").EnumerateArray())
        {
            var heading = p.GetProperty("hdg").GetDouble() * Math.PI / 180;
            portals.Add(new MsiPortal(p.GetProperty("x").GetDouble(), p.GetProperty("y").GetDouble(), p.GetProperty("weg").GetString()!,
                p.GetProperty("baan").GetString()!, p.GetProperty("km").GetDouble(), Math.Sin(heading), -Math.Cos(heading),
                p.GetProperty("stroken").GetArrayLength()));
        }
        var drips = new List<MsiDrip>();
        if (document.RootElement.TryGetProperty("drips", out var list))
            foreach (var d in list.EnumerateArray())
            {
                var heading = d.GetProperty("hdg").GetDouble() * Math.PI / 180;
                drips.Add(new MsiDrip(d.GetProperty("x").GetDouble(), d.GetProperty("y").GetDouble(), Math.Sin(heading), -Math.Cos(heading),
                    d.TryGetProperty("steun", out var support) && support.GetString() == "portaal"));
            }
        return new MsiNetwork(portals, drips);
    }

    private const double CrossReach = 500, IncidentReach = 1500, LaneWidth = 3.5;

    /// <summary>
    /// The nearest wreck on this carriageway downstream of the gantry: metres ahead and the lane (0 is the driver's left),
    /// or null. game/js/roadsigns/msi.js.
    /// </summary>
    public static (double Distance, int Lane)? Incident(MsiPortal portal, IReadOnlyList<(double X, double Y)> wrecks)
    {
        (double Distance, int Lane)? best = null;
        var half = portal.Lanes * LaneWidth / 2;
        for (var i = 0; i < wrecks.Count; i++)
        {
            double dx = wrecks[i].X - portal.X, dy = wrecks[i].Y - portal.Y;
            var ahead = dx * portal.Ux + dy * portal.Uy;
            // to the right of the driver is positive (y runs south)
            var side = dy * portal.Ux - dx * portal.Uy;
            if (ahead < 0 || ahead > IncidentReach || Math.Abs(side) > half + 1 || ahead >= (best?.Distance ?? double.MaxValue)) continue;
            best = (ahead, Math.Clamp((int)((side + half) / LaneWidth), 0, portal.Lanes - 1));
        }
        return best;
    }

    private const double JamNear = 30, JamReach = 2000;
    private const int JamCars = 3;

    /// <summary>Under 30 km/h; whole m/s, so that a guest with the rounded speed decides the same.</summary>
    public static bool Crawls(double speed) => Math.Round(Math.Abs(speed)) <= 8;

    /// <summary>
    /// Metres to the nearest of the crawling cars downstream on this carriageway, or null when there are fewer than
    /// three (game/js/roadsigns/msi3d.js). The cars are those that <see cref="Crawls"/>.
    /// </summary>
    public static double? Jam(MsiPortal portal, IReadOnlyList<(double X, double Y)> slow)
    {
        var (count, nearest) = (0, double.MaxValue);
        var half = portal.Lanes * LaneWidth / 2;
        for (var i = 0; i < slow.Count; i++)
        {
            double dx = slow[i].X - portal.X, dy = slow[i].Y - portal.Y;
            var ahead = dx * portal.Ux + dy * portal.Uy;
            if (ahead < JamNear || ahead > JamReach || Math.Abs(dy * portal.Ux - dx * portal.Uy) > half + 1) continue;
            count++;
            nearest = Math.Min(nearest, ahead);
        }
        return count >= JamCars ? nearest : null;
    }

    /// <summary>Per lane what the gantry shows for an incident: a cross over its lane and arrows beside it, within 500 m.</summary>
    public static MsiLane LaneImage(int lane, (double Distance, int Lane)? incident) =>
        incident is not { Distance: <= CrossReach } at ? MsiLane.Speed
        : lane == at.Lane ? MsiLane.Cross
        : lane == at.Lane - 1 ? MsiLane.Left
        : lane == at.Lane + 1 ? MsiLane.Right
        : MsiLane.Speed;

    /// <summary>The amber lamps of a gantry at this moment: the upper pair 0.6 s, the lower 0.6 s, then 0.8 s dark.</summary>
    public static (bool Upper, bool Lower) Flashers(double seconds, bool calm)
    {
        if (calm) return (true, true);
        var t = seconds % 2.0;
        return (t < 0.6, t >= 0.6 && t < 1.2);
    }

    private static (int, int) Cell(double x, double y) => ((int)Math.Floor(x / Grid), (int)Math.Floor(y / Grid));

    public static int RegimeOf(MsiPortal p)
    {
        foreach (var r in Regime)
            if (r.Road == p.Road && p.Km >= r.From && p.Km <= r.To && (r.Lanes.Length == 0 || r.Lanes.Contains(p.Lane, StringComparison.Ordinal))) return r.Kmh;
        return 0;
    }

    /// <summary>Distances are metres downstream of the gantry; null when there is none.</summary>
    public static MsiShow Show(MsiPortal portal, double wet, double? incident = null, double? jam = null)
    {
        if (incident <= 500) return new(50, MsiReason.Incident);
        if (incident <= 1500) return new(70, MsiReason.Incident);
        if (jam <= 700) return new(50, MsiReason.Jam);
        if (jam <= 2000) return new(70, MsiReason.Jam);
        var regime = RegimeOf(portal);
        var rain = wet > 0.5 ? RainKmh : 0;
        if (regime > 0) return new(rain > 0 ? Math.Min(regime, rain) : regime, MsiReason.Regime);
        return rain > 0 ? new(rain, MsiReason.Rain) : new(0, MsiReason.Blank);
    }

    /// <summary>The gantries within reach (a square) of a point.</summary>
    public void Near(double x, double y, double reach, List<MsiPortal> into)
    {
        into.Clear();
        var (i0, j0) = Cell(x - reach, y - reach);
        var (i1, j1) = Cell(x + reach, y + reach);
        for (var i = i0; i <= i1; i++)
        for (var j = j0; j <= j1; j++)
            if (_grid.TryGetValue((i, j), out var list))
                foreach (var p in list)
                    if (Math.Abs(p.X - x) < reach && Math.Abs(p.Y - y) < reach) into.Add(p);
    }

    /// <summary>
    /// The limit shown by the last gantry a driver passed (at most 900 m back, same direction), or 0. Heading is atan2(y, x).
    /// Does not allocate.
    /// </summary>
    public int LimitAt(double x, double y, double heading, double wet)
    {
        double hx = Math.Cos(heading), hy = Math.Sin(heading), best = double.MaxValue;
        var kmh = 0;
        var (i0, j0) = Cell(x - LimitReach, y - LimitReach);
        var (i1, j1) = Cell(x + LimitReach, y + LimitReach);
        for (var i = i0; i <= i1; i++)
        for (var j = j0; j <= j1; j++)
        {
            if (!_grid.TryGetValue((i, j), out var list)) continue;
            foreach (var p in list)
            {
                if (p.Ux * hx + p.Uy * hy < 0.7) continue;
                var along = (x - p.X) * p.Ux + (y - p.Y) * p.Uy;
                var across = Math.Abs((x - p.X) * -p.Uy + (y - p.Y) * p.Ux);
                if (along < -2 || along > LimitReach || across > LimitWidth || along >= best) continue;
                (best, kmh) = (along, Show(p, wet).Kmh);
            }
        }
        return kmh;
    }
}
