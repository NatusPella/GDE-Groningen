using System.Numerics;
using Gde.World;

namespace Gde.Tests;

public static class OccluderTests
{
    [Test]
    public static void AnOccluderStaysSmallEnoughForOneWorker()
    {
        var vertices = new Vector3[3000];
        for (var i = 0; i < vertices.Length; i++) vertices[i] = new(i, 0, 0);
        var indices = Enumerable.Range(0, 3000).ToArray();
        var pieces = Occluders.Pieces(vertices, indices).ToList();
        Check.That(pieces.Count == 3 && pieces.All(p => p.Vertices.Length <= Occluders.MostVertices), "too large a piece");
        Check.Equal(3000, pieces.Sum(p => p.Indices.Length));
        Check.That(pieces.SelectMany(p => p.Indices.Select(i => p.Vertices[i])).SequenceEqual(vertices), "the walls changed");
    }

    private static BakedMesh Mesh(params Vector3[] corners) => new()
    {
        Kind = MeshKind.BuildingNear, Positions = [.. corners], Indices = [.. Enumerable.Range(0, corners.Length)],
    };

    [Test]
    public static void OnlyLargeUprightFacesHide()
    {
        var walls = Occluders.Walls(Mesh(
            // a wall of 6 by 3 m
            new(0, 0, 0), new(6, 0, 0), new(6, 3, 0),
            // a roof of the same size, and a window sill
            new(0, 3, 0), new(6, 3, 0), new(6, 3, 3),
            new(0, 1, 0), new(1, 1, 0), new(1, 1.2f, 0)))!.Value;
        Check.Equal(3, walls.Vertices.Length);
        Check.Equal(3, walls.Indices.Length);
        Check.Equal(new Vector3(6, 3, 0), walls.Vertices[walls.Indices[2]]);
    }

    [Test]
    public static void AWallOfAHallHidesNothing()
    {
        // a room of 4 by 2 m whose long axis points along +Z, with a wall on its edge and one well away from it
        var mesh = Mesh(
            new(1, 0, -2), new(1, 0, 2), new(1, 3, 2),
            new(8, 0, -2), new(8, 0, 2), new(8, 3, 2));
        var walls = Occluders.Walls(mesh, [new Occluders.Hollow(0, 0, 0, 1, 2, 1)])!.Value;
        Check.Equal(3, walls.Vertices.Length);
        Check.Equal(8f, walls.Vertices[0].X);
    }

    [Test]
    public static void AMeshWithoutWallsGivesNone() =>
        Check.That(Occluders.Walls(Mesh(new(0, 0, 0), new(6, 0, 0), new(6, 0, 6))) is null, "a floor hides nothing");
}
