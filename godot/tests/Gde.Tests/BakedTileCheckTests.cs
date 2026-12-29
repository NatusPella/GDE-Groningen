using System.Numerics;
using Gde.World;

namespace Gde.Tests;

public static class BakedTileCheckTests
{
    private static BakedMesh Triangle(MeshKind kind = MeshKind.Ground) => new()
    {
        Kind = kind, Positions = [Vector3.Zero, Vector3.UnitX, Vector3.UnitZ], Normals = [Vector3.UnitY, Vector3.UnitY, Vector3.UnitY],
        Colors = [1, 1, 1], Uvs = [Vector2.Zero, Vector2.UnitX, Vector2.UnitY], Indices = [0, 1, 2],
    };

    [Test]
    public static void AGoodCellStaysAsItIs()
    {
        var cell = new BakedCell { Meshes = [Triangle()] };
        cell.Instances[InstanceKind.Lamp] = [new Instance(1, 0, 1, 1, 0)];
        Check.Equal(0, BakedTileCheck.Clean(cell).Count);
        Check.Equal(1, cell.Meshes.Count);
        Check.Equal(1, cell.Instances[InstanceKind.Lamp].Count);
    }

    [Test]
    public static void BadMeshesAreTakenOutAndNamed()
    {
        var outside = Triangle();
        outside.Indices[2] = 3;
        var negative = Triangle();
        negative.Indices[0] = -1;
        var half = Triangle();
        half.Indices.RemoveAt(2);
        var short_ = Triangle();
        short_.Uvs.RemoveAt(2);
        var nan = Triangle();
        nan.Positions[1] = new Vector3(float.NaN, 0, 0);
        var trims = Triangle();
        trims.Trims.Add(1);
        var good = Triangle(MeshKind.Water);
        var cell = new BakedCell { X = 2, Y = 3, Meshes = [outside, negative, half, good, short_, nan, trims] };

        var problems = BakedTileCheck.Clean(cell);

        Check.Equal(6, problems.Count);
        Check.That(problems.All(p => p.StartsWith("cell 2,3 mesh Ground")), string.Join("; ", problems));
        Check.That(cell.Meshes.Single() == good, "the good mesh stays");
    }

    [Test]
    public static void InstancesThatAreNotFiniteAreTakenOut()
    {
        var cell = new BakedCell();
        cell.Instances[InstanceKind.Lamp] = [new Instance(1, 0, 1, 1, 0), new Instance(float.PositiveInfinity, 0, 0, 1, 0), new Instance(0, 0, 0, float.NaN, 0)];
        Check.Equal(1, BakedTileCheck.Clean(cell).Count);
        Check.Equal(1, cell.Instances[InstanceKind.Lamp].Count);
    }

    // the tiles of a real bake, for when a build of the game falls over in the upload
    [Test]
    public static void EveryBakedTilePasses()
    {
        var directory = Environment.GetEnvironmentVariable("GDE_BAKED") is { Length: > 0 } set ? set : throw new Skip("GDE_BAKED not set");
        var problems = new List<string>();
        var files = Directory.GetFiles(directory, "*.gtl", SearchOption.AllDirectories);
        foreach (var file in files)
            foreach (var cell in BakedTileFile.Read(file))
                problems.AddRange(BakedTileCheck.Clean(cell).Select(p => $"{Path.GetRelativePath(directory, file)}: {p}"));
        Console.WriteLine($"    {files.Length} tiles checked, {problems.Count} problems");
        Check.That(files.Length > 0 && problems.Count == 0, string.Join("\n", problems.Take(30)));
    }
}
