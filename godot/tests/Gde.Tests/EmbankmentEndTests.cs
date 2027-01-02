using System.Numerics;
using Gde.Baker;
using Gde.World;

namespace Gde.Tests;

/// <summary>The bank of a raised road is a shell: wherever it ends something has to close it, or you look in under the asphalt.</summary>
public static class EmbankmentEndTests
{
    private const double X0 = 330, Y0 = 75;
    private const float High = 5;

    private static List<Vector3> Triangles(params (long Gid, double Width, Point[] Points, double[] Z, double[] Structure)[] roads) => TrianglesWith(null, roads);

    private static List<Vector3> TrianglesWith(Dictionary<long, string>? categories, params (long Gid, double Width, Point[] Points, double[] Z, double[] Structure)[] roads)
    {
        var table = new Table(roads.Length);
        void Set(string key, Func<(long Gid, double Width, Point[] Points, double[] Z, double[] Structure), object> value) => table.Columns[key] = [.. roads.Select(value)];
        Set("pts", r => r.Points.Select(p => new Point(X0 + p.X, Y0 + p.Y)).ToArray());
        Set("gid", r => (double)r.Gid);
        Set("cat", r => categories?.GetValueOrDefault(r.Gid) ?? "major");
        Set("type", _ => "primary");
        Set("name", _ => "Testweg");
        Set("width", r => r.Width);
        Set("lanes", _ => 2.0);
        var heights = roads.ToDictionary(r => r.Gid, r => new Profile(r.Z, r.Structure));
        var baker = new TileBaker(X0, Y0, null, heights, null!, null!, null!, null!, new Dictionary<(int, int), TerrainRaster>()) { NeighbourTile = (_, _) => true };
        baker.ReadRoads(table);
        baker.Roads();
        return [.. baker.Cells.SelectMany(c => c.Meshes.SelectMany(m => m.Positions))];
    }

    // does a ray from a spot meet a triangle within a length, whichever way that faces
    private static bool Blocked(List<Vector3> mesh, Vector3 from, Vector3 way, float length)
    {
        for (var i = 0; i + 2 < mesh.Count; i += 3)
        {
            Vector3 a = mesh[i], e1 = mesh[i + 1] - a, e2 = mesh[i + 2] - a, p = Vector3.Cross(way, e2);
            var det = Vector3.Dot(e1, p);
            if (MathF.Abs(det) < 1e-7f) continue;
            var s = from - a;
            var u = Vector3.Dot(s, p) / det;
            var q = Vector3.Cross(s, e1);
            var v = Vector3.Dot(way, q) / det;
            var t = Vector3.Dot(e2, q) / det;
            if (u >= 0 && v >= 0 && u + v <= 1 && t > 0 && t < length) return true;
        }
        return false;
    }

    [Test]
    public static void AnAbutmentClosesTheBankWhereTheDeckBegins()
    {
        // within one road, and where a bridge of its own takes over
        var one = Triangles((1, 10, [new(400, 500), new(500, 500), new(600, 500)], [High, High, High], [Profile.Embankment, Profile.Deck]));
        var two = Triangles((1, 10, [new(400, 500), new(500, 500)], [High, High], [Profile.Embankment]), (2, 10, [new(500, 500), new(600, 500)], [High, High], [Profile.Deck]));
        foreach (var mesh in new[] { one, two })
            // under the deck, looking at the bank: the middle, the sides and the slopes beside them
            foreach (var (y, height) in new[] { (500f, 1f), (500, 4), (496, 2), (504.5f, 2), (493, 2), (507, 2) })
                Check.That(Blocked(mesh, new(502, height, y), -Vector3.UnitX, 4), $"you look into the bank at {y}, height {height}");
    }

    [Test]
    public static void ABankThatRunsOnGetsNoWall()
    {
        var mesh = Triangles((1, 10, [new(400, 500), new(500, 500)], [High, High], [Profile.Embankment]), (2, 10, [new(500, 500), new(600, 500)], [High, High], [Profile.Embankment]));
        Check.That(!Blocked(mesh, new(520, 2, 500), -Vector3.UnitX, 40), "a wall inside the bank");
        for (var x = 410f; x < 590; x += 3)
            Check.That(Blocked(mesh, new(x, 2, 520), -Vector3.UnitZ, 20), $"a hole in the bank at {x}");
    }

    [Test]
    public static void ASlipRoadKeepsItsBankUpToTheRoadItJoins()
    {
        // as at the Europaweg: a narrow road and a slip road run together into a wide one
        var mesh = Triangles(
            (1, 10.75, [new(400, 500), new(500, 500)], [High, High], [Profile.Embankment]),
            (2, 7.5, [new(500, 500), new(600, 500)], [High, High], [Profile.Embankment]),
            (3, 4.75, [new(500, 500), new(560, 508)], [High, High], [Profile.Embankment]));
        for (var x = 470f; x < 530; x += 0.5f)
            Check.That(Blocked(mesh, new(x, 2, 545), -Vector3.UnitZ, 45), $"a hole in the bank at {x}");
    }

    [Test]
    public static void NoSlopeHangsOverARoadOrPathThatRunsUnderneath()
    {
        // as at the Zonnelaan: a street and a cycle path cross under a bank at an angle, and slabs of grass hung over them
        var mesh = TrianglesWith(new() { [3] = "cycle" },
            (1, 10, [new(400, 500), new(600, 500)], [High, High], [Profile.Embankment]),
            (2, 7, [new(470, 460), new(530, 540)], [0, 0], [0]),
            (3, 3, [new(420, 470), new(465, 530)], [0, 0], [0]));
        var street = 0;
        var path = 0;
        foreach (var (from, to, half, is_street) in new[] { (new Vector2(470, 460), new Vector2(530, 540), 3f, true), (new Vector2(420, 470), new Vector2(465, 530), 1.3f, false) })
        {
            var side = Vector2.Normalize(new Vector2(-(to - from).Y, (to - from).X));
            for (var t = 0f; t <= 1; t += 0.005f)
                for (var across = -half; across <= half; across += half / 3)
                {
                    var p = Vector2.Lerp(from, to, t) + side * across;
                    // beside the bank road itself, whose own lanes lie on top
                    if (MathF.Abs(p.Y - 500) < 5.4f) continue;
                    if (!Blocked(mesh, new(p.X, 20, p.Y), -Vector3.UnitY, 19.5f)) continue;
                    if (is_street) street++;
                    else path++;
                }
        }
        Check.Equal(0, street);
        Check.Equal(0, path);
        // through the bank: a ceiling over the street and a wall along each side of it, across the width of the top
        var along = Vector2.Normalize(new Vector2(60, 80));
        var beside = new Vector2(-along.Y, along.X);
        for (var y = 496f; y <= 504; y += 2)
        {
            var on = new Vector2(500 + (y - 500) * 0.75f, y);
            Check.That(Blocked(mesh, new(on.X, 2, on.Y), Vector3.UnitY, 4), $"open to the sky inside the bank at {y}");
            foreach (var way in new[] { beside, -beside })
                Check.That(Blocked(mesh, new(on.X, 2, on.Y), new(way.X, 0, way.Y), 7), $"you look into the hollow bank at {y}");
        }
        // and the bank is still there beside them, closed by a wall along the street
        Check.That(Blocked(mesh, new(440 - 12, 2, 520), -Vector3.UnitZ, 20), "no bank away from the crossing");
    }
}
