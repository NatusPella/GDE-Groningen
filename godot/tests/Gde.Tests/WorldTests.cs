using System.Numerics;
using Gde.World;

namespace Gde.Tests;

public static class WorldTests
{
    [Test]
    public static void BakedTileRoundTripKeepsTrianglesAndInstances()
    {
        var mesh = new BakedMesh { Kind = MeshKind.Ground };
        Vector3[] points = [new(0, 0, 0), new(10, -2, 0), new(10, 3, 10), new(0, 0, 0), new(10, 3, 10), new(0, 1, 250)];
        foreach (var p in points)
        {
            mesh.Positions.Add(p);
            mesh.Normals.Add(Vector3.UnitY);
            mesh.Colors.Add(0x8c123456);
            mesh.Uvs.Add(new Vector2(p.X, p.Z));
        }
        var cell = new BakedCell { X = 2, Y = 3, Meshes = [mesh] };
        cell.Instances[InstanceKind.Bench] = [new Instance(1, 2, 3, 4, 5)];
        var path = Path.GetTempFileName();
        try
        {
            BakedTileFile.Write(path, [cell]);
            var read = BakedTileFile.Read(path).Single();
            var m = read.Meshes.Single();
            Check.Equal(4, m.Positions.Count, "shared vertices are stored once");
            Check.Equal(points.Length, m.Indices.Count);
            for (var i = 0; i < points.Length; i++)
            {
                var at = m.Indices[i];
                Check.That(Vector3.Distance(points[i], m.Positions[at]) < 0.01f, $"position {i} moved");
                Check.That(Vector2.Distance(new(points[i].X, points[i].Z), m.Uvs[at]) < 0.01f, $"uv {i} moved");
                Check.That(Vector3.Distance(Vector3.UnitY, m.Normals[at]) < 0.02f, "normal turned");
                Check.Equal(0x8c123456u, m.Colors[at]);
            }
            Check.Equal(new Instance(1, 2, 3, 4, 5), read.Instances[InstanceKind.Bench].Single());
        }
        finally { File.Delete(path); }
    }

    [Test]
    public static void RecycledTileMeshesReadTheSameAgain()
    {
        var mesh = new BakedMesh { Kind = MeshKind.BuildingDetail };
        foreach (var p in (Vector3[])[new(0, 0, 0), new(1, 0, 0), new(1, 1, 0)])
        {
            mesh.Positions.Add(p);
            mesh.Normals.Add(Vector3.UnitZ);
            mesh.Colors.Add(7);
            mesh.Uvs.Add(Vector2.One);
            mesh.Trims.Add(FacadeTrim.Pack(0.5f, 0.5f, 1, 2));
        }
        var plain = new BakedMesh { Kind = MeshKind.Collision };
        plain.Positions.AddRange(mesh.Positions);
        var path = Path.GetTempFileName();
        try
        {
            BakedTileFile.Write(path, [new BakedCell { Meshes = [mesh, plain] }]);
            for (var time = 0; time < 3; time++)
            {
                var cells = BakedTileFile.Read(path);
                var (first, second) = (cells[0].Meshes[0], cells[0].Meshes[1]);
                Check.Equal(MeshKind.BuildingDetail, first.Kind);
                Check.Equal((3, 3, 3, 3, 3, 3), (first.Positions.Count, first.Normals.Count, first.Colors.Count, first.Uvs.Count, first.Trims.Count, first.Indices.Count));
                Check.Equal(MeshKind.Collision, second.Kind);
                Check.Equal((3, 0, 0, 0), (second.Positions.Count, second.Normals.Count, second.Colors.Count, second.Trims.Count));
                BakedTileFile.Recycle(cells);
            }
        }
        finally { File.Delete(path); }
    }

    // fresh lists for every tile that streamed in were gigabytes of garbage on a drive
    [Test]
    public static void ACellReadAgainTakesTheListsOfTheLastRead()
    {
        const int triangles = 20_000;
        var mesh = new BakedMesh { Kind = MeshKind.BuildingDetail };
        for (var i = 0; i < 3 * triangles; i++)
        {
            mesh.Positions.Add(new(i % 250, i % 3, i / 250));
            mesh.Normals.Add(Vector3.UnitY);
            mesh.Colors.Add(0xff123456);
            mesh.Uvs.Add(new(i % 7, i % 5));
        }
        var path = Path.GetTempFileName();
        try
        {
            BakedTileFile.Write(path, [new BakedCell { Meshes = [mesh] }, new BakedCell { X = 1, Meshes = [mesh] }]);
            void ReadAll()
            {
                foreach (var cell in BakedTileFile.Cells(path))
                {
                    Check.Equal(3 * triangles, cell.Meshes.Single().Indices.Count);
                    BakedTileFile.Recycle(cell);
                }
            }
            var again = Check.Allocated(ReadAll);
            Check.That(again < 3 * triangles * 24, $"a second read allocates {again} bytes");
        }
        finally { File.Delete(path); }
    }

    [Test]
    public static void BakedTileRoundTripKeepsFacadeTrim()
    {
        var trim = FacadeTrim.Pack(0.5f, 0.5625f, 3, 9);
        var mesh = new BakedMesh { Kind = MeshKind.BuildingDetail };
        Vector3[] points = [new(0, 0, 0), new(1, 0, 0), new(1, 1, 0)];
        foreach (var p in points)
        {
            mesh.Positions.Add(p);
            mesh.Normals.Add(Vector3.UnitZ);
            mesh.Colors.Add(1);
            mesh.Uvs.Add(Vector2.Zero);
            mesh.Trims.Add(trim);
        }
        var path = Path.GetTempFileName();
        try
        {
            BakedTileFile.Write(path, [new BakedCell { Meshes = [mesh] }]);
            var read = BakedTileFile.Read(path).Single().Meshes.Single();
            Check.Equal(MeshKind.BuildingDetail, read.Kind);
            Check.That(read.Trims.Count == 3 && read.Trims.All(t => t == trim), "trim lost");
            Check.Equal(8 | (9 << 4) | (3 << 8) | (9 << 12), trim);
        }
        finally { File.Delete(path); }
    }

    [Test]
    public static void BakedTileRoundTripKeepsSigns()
    {
        var cell = new BakedCell { X = 1, Y = 2 };
        var sign = new BakedSign(1, 2, 3, 0.5f, 0.26f, 2.4f, 0x123456, "Bakkerij de Gouden Korst");
        cell.Signs.Add(sign);
        var path = Path.GetTempFileName();
        try
        {
            BakedTileFile.Write(path, [cell]);
            Check.Equal(sign, BakedTileFile.Read(path).Single().Signs.Single());
        }
        finally { File.Delete(path); }
    }

    /// <summary>A bake from before the signs stays readable.</summary>
    [Test]
    public static void BakedTileWithoutSignsStillReads()
    {
        var path = Path.GetTempFileName();
        try
        {
            using (var file = File.Create(path))
            {
                file.Write("GTL2"u8);
                using var w = new BinaryWriter(new System.IO.Compression.BrotliStream(file, System.IO.Compression.CompressionLevel.Fastest));
                // one empty cell: x, y, no meshes, no instances
                foreach (var v in (int[])[1, 4, 5, 0, 0]) w.Write(v);
            }
            var cell = BakedTileFile.Read(path).Single();
            Check.Equal(4, cell.X);
            Check.Equal(0, cell.Signs.Count);
        }
        finally { File.Delete(path); }
    }

    [Test]
    public static void CarvingTakesTheHoleArea()
    {
        var holes = new TriangleSet();
        // two triangles that together cover the square from 2 to 6, and one of them twice
        holes.Add(new(2, 2), new(6, 2), new(6, 6));
        holes.Add(new(2, 2), new(6, 6), new(2, 6));
        holes.Add(new(2, 2), new(6, 2), new(6, 6));
        var left = holes.Carve([new(0, 0), new(10, 0), new(10, 10), new(0, 10)]).Sum(p => Polygons.Area(p));
        Check.That(Math.Abs(left - 84) < 0.01f, $"expected 84 m2, got {left}");
        Check.That(holes.Contains(new(3, 3)) && !holes.Contains(new(8, 8)), "contains");
    }

    [Test]
    public static void TriangulationCoversAConcaveRing()
    {
        Vector2[] ring = [new(0, 0), new(0, 10), new(10, 10), new(10, 5), new(5, 5), new(5, 0)];
        var area = Polygons.Triangulate(ring).Sum(t => Polygons.Area([t.A, t.B, t.C]));
        Check.That(Math.Abs(area - 75) < 0.01f, $"expected 75 m2, got {area}");
    }

    [Test]
    public static void TerrainIsBilinearAndFlatOutside()
    {
        var terrain = new TerrainRaster(2, 2, 10, 100, 200, [0, 4, 2, float.NaN]);
        Check.Equal(2f, terrain.Sample(110, 205));
        Check.Equal(1f, terrain.Sample(105, 210));
        Check.Equal(0f, terrain.Sample(50, 50));
    }

    [Test]
    public static void SurfaceHeightIgnoresTheRoadOverhead()
    {
        Vector3[] triangles = [new(0, -3, 0), new(10, -3, 0), new(0, -3, 10), new(0, 6, 0), new(10, 6, 0), new(0, 6, 10)];
        Check.That(SurfaceHeight.TryAt(triangles, 2, 2, -3, 1, out var low) && low == -3, "stays below");
        Check.That(SurfaceHeight.TryAt(triangles, 2, 2, 5.5f, 1, out var high) && high == 6, "stays above");
        Check.That(!SurfaceHeight.TryAt(triangles, 20, 2, 0, 1, out _), "nothing outside");
    }

    [Test]
    public static void EveryRoadProfileFitsItsRoad()
    {
        const int heights = 10;
        var world = Check.World();
        using var index = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(world, "index.json")));
        var profiles = 0;
        foreach (var tile in index.RootElement.GetProperty("tiles").EnumerateObject())
        {
            var v = tile.Value;
            var pack = index.RootElement.GetProperty("packs").GetProperty(v.GetProperty("pack").GetString()!).GetProperty("file").GetString()!;
            var blob = new byte[v.GetProperty("len").GetInt32()];
            using (var f = File.OpenRead(Path.Combine(world, pack)))
            {
                f.Position = v.GetProperty("off").GetInt64();
                f.ReadExactly(blob);
            }
            var tables = Gdt.ReadTile(blob);
            if (!tables.TryGetValue(heights, out var h)) continue;
            var roads = tables[Gdt.Roads];
            var lengths = new HashSet<(double, int)>();
            for (var r = 0; r < roads.Rows; r++) lengths.Add((roads.Number("gid", r, -1), roads.Points("pts", r).Length));
            for (var r = 0; r < h.Rows; r++, profiles++)
                Check.That(h.Get("z", r) is double[] z && lengths.Contains((h.Number("gid", r, -2), z.Length)), $"profile {r} of tile {tile.Name} fits no road");
        }
        Check.That(profiles > 100, "no road profiles found");
    }
}
