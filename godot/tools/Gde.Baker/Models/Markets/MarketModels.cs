using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>
/// The buildings round the Grote Markt and the Vismarkt (game/js/marktgebouwen.js): a few buildings of their own by name, and
/// the historic facades of all others, seeded per building. The Korenbeurs and the Calmershuis are hero models and are not
/// here.
/// </summary>
internal sealed partial class MarketModels : IModelPackage
{
    public void Register(ModelRegistry models) => models.Family("markt", Build);

    private static readonly V2[][] Squares =
    [
        [new(152.09, 36.08), new(216.26, 37.04), new(229.78, 67.02), new(241.33, 99.04), new(197.67, 125.93), new(152.13, 160.9)],
        [new(20.22, 62.4), new(117.17, 45.71), new(152.09, 36.08), new(152.89, 84.39), new(99.66, 78.21), new(40.9, 101.32), new(21.04, 112.72)],
        [new(-76.82, 258.27), new(12.7, 215.53), new(62.34, 186.53), new(88.59, 198.18), new(69.21, 238.77), new(-2.2, 285.24), new(-74.02, 306.54)],
    ];

    private const double FrontDistance = 32, Level = 3.1;

    // Natalini's Waagstraat complex and the postwar north wall of the Grote Markt
    private static readonly V2[] Natalini = [new(36.84, 98.37), new(99.61, 75.19), new(124.7, 138.2), new(130.22, 169.32), new(112.35, 179.68), new(74.25, 179.29), new(19.79, 97.64)];
    private static readonly V2[] Postwar = [new(19.03, -10.06), new(214.43, -13.26), new(216.32, 41.07), new(117.25, 50.74), new(20.28, 66.43)];

    private static bool Inside(double px, double py, IReadOnlyList<V2> poly) => CityPlan.PointInPoly(px, py, poly);

    private static double PolyDistance(double x, double y, V2[] poly)
    {
        if (Inside(x, y, poly)) return 0;
        var best = double.PositiveInfinity;
        for (var i = 0; i < poly.Length; i++)
        {
            V2 a = poly[i], b = poly[(i + 1) % poly.Length];
            double dx = b.X - a.X, dy = b.Y - a.Y;
            var t = Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / (dx * dx + dy * dy)));
            best = Math.Min(best, Jm.Hypot(x - a.X - dx * t, y - a.Y - dy * t));
        }
        return best;
    }

    private static double SquareDistance(double x, double y) => Math.Min(PolyDistance(x, y, Squares[0]), Math.Min(PolyDistance(x, y, Squares[1]), PolyDistance(x, y, Squares[2])));

    private static double SquareDistance(MapEdge e) => SquareDistance((e.A.X + e.B.X) / 2, (e.A.Y + e.B.Y) / 2);

    /// <summary>A building of the map tiles as the builders read it.</summary>
    private sealed record Building(string? Name, string? Markt, string? Type, double H, V2 Centre, V2 Seed, List<V2> Ring);

    private static Building Read(JsonElement input)
    {
        var b = input.GetProperty("b");
        string? Text(string name) => b.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String && v.GetString() is { Length: > 0 } s ? s : null;
        var bounds = b.GetProperty("bounds");
        V2 centre = new((bounds[0].GetDouble() + bounds[2].GetDouble()) / 2, (bounds[1].GetDouble() + bounds[3].GetDouble()) / 2);
        var seed = b.TryGetProperty("sd", out var sd) && sd.ValueKind == JsonValueKind.Array ? new V2(sd[0].GetDouble(), sd[1].GetDouble()) : centre;
        var ring = input.GetProperty("ring").EnumerateArray().Select(q => new V2(q[0].GetDouble(), q[1].GetDouble())).ToList();
        return new(Text("name"), Text("markt"), Text("type"), b.GetProperty("h").GetDouble(), centre, seed, ring);
    }

    private static Framing.Model Build(JsonElement input)
    {
        var b = Read(input);
        Action<GeoBuilder, Building>? own = b.Name switch
        {
            "Het Groot Handelshuis" => TradeHouse,
            "Kiosk Grote Markt" => Kiosk,
            "Van Gend & Loos" => VanGendLoos,
            "Mutua Fides" => MutuaFides,
            "Merckt" => Merckt,
            "Korenbeurs" or "Calmershuis" => throw new NotSupportedException(b.Name + " is a hero model"),
            _ => null,
        };
        var model = new Framing.Model();
        double cx = b.Ring.Aggregate(0.0, (s, q) => s + q.X) / b.Ring.Count, cy = b.Ring.Aggregate(0.0, (s, q) => s + q.Y) / b.Ring.Count;
        if (own is not null)
        {
            var builder = new GeoBuilder(6);
            own(builder, b);
            Add(model, builder, 6, cx, cy);
        }
        else
        {
            var (shell, detail) = Facade(b);
            Add(model, shell, 5, cx, cy, FacadeGroup);
            Add(model, detail, 5, cx, cy, FacadeGroup);
        }
        return model;
    }

    // a geometry of the game (float positions, byte colours) read back and moved to the middle of the ring
    // MarketFacades numbers glass before brick, Colour.Pack and the named buildings the other way round
    private static int FacadeGroup(int group) => group switch { 1 => 2, 2 => 1, _ => group };

    private static void Add(Framing.Model model, GeoBuilder builder, int groups, double cx, double cy, Func<int, int>? surface = null)
    {
        for (var g = 0; g < groups; g++)
            foreach (var t in builder.Triangles(g))
            {
                foreach (var p in (ReadOnlySpan<V3>)[t.A, t.B, t.C])
                {
                    model.Pos.Add((float)((float)p.X - cx));
                    model.Pos.Add((float)p.Y);
                    model.Pos.Add((float)((float)p.Z - cy));
                }
                model.Col.Add(Colour.Pack(Colour.Stored(t.Colour), surface?.Invoke(g) ?? g));
            }
    }
}
