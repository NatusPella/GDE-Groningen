using System.Numerics;
using Gde.Baker;
using Gde.World;

namespace Gde.Tests;

/// <summary>The bank of a raised road is a shell: wherever it ends something has to close it, or you look in under the asphalt.</summary>
public static class EmbankmentEndTests
{
    private const double X0 = 330, Y0 = 75;
    private const float High = 5;

    private static List<Vector3> Triangles(params (long Gid, double Width, Point[] Points, double[] Z, double[] Structure)[] roads)
    {
        var table = new Table(roads.Length);
        void Set(string key, Func<(long Gid, double Width, Point[] Points, double[] Z, double[] Structure), object> value) => table.Columns[key] = [.. roads.Select(value)];
        Set("pts", r => r.Points.Select(p => new Point(X0 + p.X, Y0 + p.Y)).ToArray());
        Set("gid", r => (double)r.Gid);
        Set("cat", _ => "major");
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
}
