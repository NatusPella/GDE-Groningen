using System.Numerics;
using Gde.World;

namespace Gde.Tests;

public static class CoplanarFaceTests
{
    private static void Quad(BakedMesh mesh, float x, float size, float z, uint color)
    {
        var from = mesh.Positions.Count;
        mesh.Positions.AddRange([new(x, 0, z), new(x + size, 0, z), new(x + size, size, z), new(x, size, z)]);
        for (var i = 0; i < 4; i++)
        {
            mesh.Normals.Add(Vector3.UnitZ);
            mesh.Colors.Add(color);
        }
        // clockwise seen from +Z, as Godot wants a front face
        mesh.Indices.AddRange([from, from + 2, from + 1, from, from + 3, from + 2]);
    }

    /// <summary>#917: a door flat on a wall comes off the wall, towards the street; the wall stays.</summary>
    [Test]
    public static void ADoorFlatOnAWallIsLifted()
    {
        var wall = new BakedMesh { Kind = MeshKind.BuildingNear };
        Quad(wall, 0, 8, 2, 1);
        var door = new BakedMesh { Kind = MeshKind.BuildingDetail };
        Quad(door, 3, 1, 2.001f, 2);
        Check.Equal(2, CoplanarFaces.Separate([wall, door]), "lifted");
        Check.That(door.Indices.All(i => door.Positions[i].Z > 2.001f + CoplanarFaces.Lift / 2), "the door still lies in the wall");
        Check.That(wall.Indices.All(i => wall.Positions[i].Z == 2), "the wall moved");
        Check.That(door.Positions.Count == door.Colors.Count && door.Positions.Count == door.Normals.Count, "vertex data out of step");
    }

    [Test]
    public static void NeighboursAndOneColourStay()
    {
        var mesh = new BakedMesh { Kind = MeshKind.BuildingNear };
        Quad(mesh, 0, 4, 0, 1);
        Quad(mesh, 4, 4, 0, 2);
        Quad(mesh, 1, 2, 0, 1);
        Quad(mesh, 1, 2, 0.05f, 3);
        Check.Equal(0, CoplanarFaces.Separate([mesh]), "lifted");
    }
}
