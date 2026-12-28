using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The billboards along the big roads, the plaque of the old stadium and the statue of the Peerd (flavour3d.js), and the snack
/// machines (snackautomaat.js). Everything here belongs to the world: the same for every player, also in multiplayer.
/// </summary>
internal sealed partial class DetailParts
{
    private static readonly (double X, double Y)[] BoardAnchors =
    [
        (-43.04, 1098.27), (1502.98, 1223.75), (-235.79, 1574.54), (-1969.04, -229.61), (22.38, -2254.95), (2333.44, -662.54),
        (1179.24, -160.04), (-911.8, -548.58), (662.54, 1328.28), (-1288.95, 927.2),
    ];

    // background and words
    private static readonly (int Back, int Words)[] BoardThemes = [(0x1f4a2e, 0xf3efe2), (0xe8e2d0, 0x1d2733), (0x1d3557, 0xf1faee), (0xc94b3a, 0xfff8ec)];

    private static readonly (string Head, string Small)[] Slogans =
    [
        ("Er gaat niets boven een eierbal", "Warm eten. Koud is een misdaad."),
        ("Er rijdt niets boven Groningen", "Behalve de omleiding."),
        ("Er bouwt niets trager dan Groningen", "Ring Zuid: bijna. Echt bijna."),
        ("Er fietst niets harder dan Groningen", "Voorrang? Die nemen we zelf."),
        ("Er vergadert niets langer dan Groningen", "Uw dossier is in behandeling."),
        ("Er regent niets natter dan Groningen", "Paraplu’s bij de Fietsverhuur De Ketting."),
        ("Er waait niets harder dan Groningen", "Hou je fiets vast. En je hoed."),
        ("Er leidt niets mooier om dan Groningen", "Volg de gele borden. Allemaal."),
        ("Er zingt niets luider dan Groningen", "Ook als we achterstaan."),
        ("Er staat niets vaker open dan de Gerrit Krolbrug", "Nieuwe brug: binnenkort."),
        ("Komt u uit Steden of gaat u naar Stedum?", "Bij twijfel: rechtdoor, dan zit u goed."),
    ];

    private static readonly string[] PlaqueLines = ["Hier stond het Oosterpark", "1933 – 2005", "Het veld is weg, het zingen niet."];

    // PlaneGeometry, upright and facing +z
    private static Shape Panel(double width, double height)
    {
        float w = (float)(width / 2), h = (float)(height / 2);
        return new([-w, h, 0, w, h, 0, -w, -h, 0, w, -h, 0], [0, 2, 1, 2, 3, 1]);
    }

    // a spot nobody else has a claim on (flavour3d.js free)
    private static bool FreeSpot(DetailMap map, double x, double y, double margin) =>
        !map.OnBuilding(x, y) && !map.InWater(x, y) && !map.OnWay(x, y, margin) && !map.OffStreetLevel(x, y, 1);

    private static (double X, double Y, double Face)? BoardSpot(DetailMap map, double ax, double ay)
    {
        if (map.NearestRoadPoint(ax, ay, 320, drivable: true, streetLevel: true) is not { } q) return null;
        var p = q.Road.Points;
        var best = 0;
        var nearest = double.PositiveInfinity;
        for (var i = 0; i + 1 < p.Length; i++)
        {
            var d = JsMath.Hypot((p[i].X + p[i + 1].X) / 2 - q.X, (p[i].Y + p[i + 1].Y) / 2 - q.Y);
            if (d < nearest) (nearest, best) = (d, i);
        }
        double dx = p[best + 1].X - p[best].X, dy = p[best + 1].Y - p[best].Y, l = JsMath.Hypot(dx, dy);
        if (l == 0) l = 1;
        double tx = dx / l, ty = dy / l;
        foreach (var side in (ReadOnlySpan<int>)[1, -1])
            foreach (var extra in (ReadOnlySpan<int>)[4, 6, 9])
            {
                var off = (q.Road.Width != 0 ? q.Road.Width : 8) / 2 + extra;
                double nx = -ty * side, ny = tx * side, x = q.X + nx * off, y = q.Y + ny * off;
                var clear = true;
                foreach (var k in (ReadOnlySpan<double>)[-3.6, 0, 3.6])
                    clear = clear && FreeSpot(map, x + tx * k, y + ty * k, 0.8);
                if (clear && !map.TreeWithin(x, y, 2.5)) return (x, y, Math.Atan2(-ny, -nx));
            }
        return null;
    }

    private void Billboards(DetailMap map, Func<double, double, bool> inside)
    {
        for (var i = 0; i < BoardAnchors.Length; i++)
        {
            var (ax, ay) = BoardAnchors[i];
            if (!inside(ax, ay) || BoardSpot(map, ax, ay) is not { } spot) continue;
            var (back, words) = BoardThemes[i % BoardThemes.Length];
            var at = Matrix.Place(spot.X, 0, spot.Y, Math.PI / 2 - spot.Face);
            foreach (var k in (ReadOnlySpan<double>)[-2.6, 2.6]) Capture(Box(0.28, 5, 0.28), at * Matrix.Place(k, 2.5, 0), FromHex(0x4a4f55), Near);
            Capture(Box(8.3, 3.5, 0.25), at * Matrix.Place(0, 6.4, -0.14), FromHex(0x2c3036), Near);
            Capture(Panel(8, 3.2), at * Matrix.Place(0, 6.4, 0.02), FromHex(back), Near);
            double nx = Math.Cos(spot.Face), ny = Math.Sin(spot.Face), x = spot.X + nx * 0.06, y = spot.Y + ny * 0.06;
            var (head, small) = Slogans[i * 3 % Slogans.Length];
            Sign(x, y, 6.7, nx, ny, 0.55, 7.4, words, head);
            Sign(x, y, 5.6, nx, ny, 0.3, 7, words, small);
            Count("billboards");
        }
    }

    private void Peerd(Func<double, double, bool> inside)
    {
        const double x = -944.1, y = 377.6, angle = 0.6;
        if (!inside(x, y)) return;
        Put(Pieces("peerd")[0], x, y, angle);
        Count("peerd");
    }

    private void Plaque(DetailMap map, Func<double, double, bool> inside)
    {
        const double ox = 1697.87, oy = -673.02;
        if (!inside(ox, oy)) return;
        // flavour3d.js nearFree with its own generator
        uint seed = 1933;
        double Next() => (seed = unchecked((uint)(seed * 1664525.0 % 4294967296.0 + 1013904223u))) / 4294967296.0;
        for (var t = 0; t < 300; t++)
        {
            double a = Next() * Math.PI * 2, d = t < 1 ? 0 : 2 + Next() * Math.Min(120, t);
            double x = ox + Math.Cos(a) * d, y = oy + Math.Sin(a) * d;
            if (!FreeSpot(map, x, y, 1.2)) continue;
            var face = map.NearestRoadPoint(x, y, 80) is { } q ? Math.Atan2(q.Y - y, q.X - x) : 0;
            var turn = Math.PI / 2 - face;
            var at = Matrix.Place(x, 0, y, turn);
            Capture(Box(1.8, 1.3, 0.35), at * Matrix.Place(0, 0.65, 0), FromHex(0x8e8a80), Small);
            Capture(Panel(1.6, 1.0), at * Matrix.Place(0, 0.72, 0.18), FromHex(0x1f4a2e), Small);
            double nx = Math.Sin(turn), ny = Math.Cos(turn);
            for (var k = 0; k < PlaqueLines.Length; k++)
                Sign(x + nx * 0.2, y + ny * 0.2, 1.0 - k * 0.24, nx, ny, k != 0 ? 0.11 : 0.15, 1.45, 0xf3efe2, PlaqueLines[k]);
            Count("plaque");
            return;
        }
    }

    // Where the game has its snack machines (GameSession.Registry.cs SnackMachines), so that E works at the machine one sees:
    // by the snack bars of data-src/places and beside the city stations.
    private static List<(double X, double Y)> SnackSpots(DetailMap map, string game)
    {
        var spots = new List<(double X, double Y)>();
        void Add(double x, double y)
        {
            if (!spots.Any(s => Math.Abs(s.X - x) < 12 && Math.Abs(s.Y - y) < 12)) spots.Add((x, y));
        }
        using var file = Json(Path.Combine(game, "..", "godot", "data-src", "places", "points.json"));
        foreach (var row in file.RootElement.GetProperty("points").EnumerateArray())
            if (row[0].GetString() == "shop" && row[1].GetString() == "snack") Add(row[3].GetDouble() + 3.4, row[4].GetDouble() + 0.6);
        if (map.Stations.ValueKind == JsonValueKind.Array)
            foreach (var s in map.Stations.EnumerateArray()) Add(Number(s, "x") + 3, Number(s, "y") + 2);
        return spots;
    }

    private void Snacks(DetailMap map, List<(double X, double Y)> spots, Func<double, double, bool> inside)
    {
        foreach (var (sx, sy) in spots)
        {
            if (!inside(sx, sy)) continue;
            var (x, y) = map.EscapeBuilding(sx, sy, 1.0);
            void Part(double w, double h, double d, double up, double front, int colour) =>
                Capture(Box(w, h, d), Matrix.Place(x, up, y + front), FromHex(colour), Small);
            Part(0.9, 1.8, 0.6, 0.9, 0, 0xb3261e);
            Part(0.62, 0.8, 0.02, 1.2, 0.31, 0xffe9a8);
            Part(0.5, 0.18, 0.02, 0.5, 0.31, 0x2a2220);
            Part(0.86, 0.22, 0.02, 1.66, 0.31, 0xb3261e);
            Sign(x, y + 0.33, 1.66, 0, 1, 0.14, 0.82, 0xf6e7b8, "MUURKROKET");
            Count("snackMachines");
        }
    }
}
