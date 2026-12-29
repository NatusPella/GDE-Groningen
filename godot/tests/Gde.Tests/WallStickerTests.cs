using System.Numerics;
using Gde.World;

namespace Gde.Tests;

/// <summary>Stickers sit on the facade that is drawn, or not at all.</summary>
public static class WallStickerTests
{
    // a wall in the plane z, ten metres wide and three high, facing -z or +z
    private static BakedMesh Wall(float z, float towards)
    {
        var mesh = new BakedMesh { Kind = MeshKind.BuildingNear };
        mesh.Positions.AddRange([new(0, 0, z), new(10, 0, z), new(10, 3, z), new(0, 3, z)]);
        for (var i = 0; i < 4; i++) mesh.Normals.Add(new Vector3(0, 0, towards));
        mesh.Indices.AddRange([0, 1, 2, 0, 2, 3]);
        return mesh;
    }

    // faces -z: the x axis of the sticker after the yaw
    private static Instance Sticker(float x, float z) => new(x, 1.5f, z, 2, MathF.PI / 2);

    [Test]
    public static void AStickerBehindOrBeforeTheFacadeComesOntoIt()
    {
        var settled = WallStickers.Settle([Sticker(2, 6), Sticker(3, 4.2f)], [Wall(5, -1)]);
        Check.Equal(2, settled.Length);
        foreach (var s in settled) Check.That(Math.Abs(s.Z - 5) < 0.001f, $"on the wall, z {s.Z}");
    }

    [Test]
    public static void AStickerWithoutAWallIsLeftOut()
    {
        Check.Equal(0, WallStickers.Settle([Sticker(2, 9)], [Wall(5, -1)]).Length);
        Check.Equal(0, WallStickers.Settle([Sticker(20, 5)], [Wall(5, -1)]).Length);
        // the back of a wall holds nothing
        Check.Equal(0, WallStickers.Settle([Sticker(2, 5)], [Wall(5, 1)]).Length);
    }

    [Test]
    public static void TheOutermostFacadeWinsWhateverTheOrder()
    {
        BakedMesh[] walls = [Wall(5.5f, -1), Wall(4.8f, -1)];
        var first = WallStickers.Settle([Sticker(2, 5)], walls);
        var second = WallStickers.Settle([Sticker(2, 5)], walls.Reverse());
        Check.That(Math.Abs(first[0].Z - 4.8f) < 0.001f, $"street side, z {first[0].Z}");
        Check.Equal(first[0], second[0]);
    }
}
