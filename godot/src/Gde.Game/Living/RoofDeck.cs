using Gde.World;
using Godot;

namespace Gde.Game.Living;

/// <summary>
/// What stands on the roof of the home tower: the hatch house where the stairs come out, the helicopter deck with its
/// circle and H, and a parapet round the edge. Built once the player comes near; the same on every screen.
/// </summary>
public sealed partial class RoofDeck(Func<(double X, double Y)> origin, Func<double> roof, Func<(double X, double Y)> focus) : Node3D
{
    private const double See = 500;
    private bool _built;
    private double _roof;

    public override void _Process(double delta)
    {
        var (cx, cy) = HomeFootprint.Centre;
        var (fx, fy) = focus();
        var near = Math.Abs(fx - cx) < See && Math.Abs(fy - cy) < See;
        Visible = near;
        if (!near) return;
        if (!_built) Build();
        var (ox, oy) = origin();
        Position = new Vector3((float)(cx - ox), (float)_roof, (float)(cy - oy));
    }

    private MeshInstance3D Piece(Mesh mesh, Material material, Vector3 at)
    {
        var piece = new MeshInstance3D { Mesh = mesh, Position = at, MaterialOverride = material };
        AddChild(piece);
        return piece;
    }

    private static StandardMaterial3D Matte(string colour) => new() { AlbedoColor = new Color(colour), Roughness = 0.9f };

    private void Build()
    {
        _built = true;
        _roof = roof();
        var (cx, cy) = HomeFootprint.Centre;
        Vector3 On((double X, double Y) spot, double up) => new((float)(spot.X - cx), (float)up, (float)(spot.Y - cy));
        var wall = Matte("b9b3a6");
        var dark = Matte("4a4e52");
        var paint = Matte("e8e4d8");

        // the parapet round the edge, also while the baked tower is still the old one
        var ring = HomeFootprint.TowerRing;
        for (var i = 0; i < ring.Length; i++)
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Length]);
            double dx = b.X - a.X, dy = b.Y - a.Y, length = Math.Sqrt(dx * dx + dy * dy);
            var rail = Piece(new BoxMesh { Size = new Vector3((float)length, (float)HomeFootprint.Parapet, 0.25f) }, wall, On(((a.X + b.X) / 2, (a.Y + b.Y) / 2), HomeFootprint.Parapet / 2));
            rail.Rotation = new Vector3(0, (float)-Math.Atan2(dy, dx), 0);
        }

        var deck = HomeFootprint.Deck;
        var radius = (float)HomeFootprint.DeckRadius;
        Piece(new CylinderMesh { TopRadius = radius, BottomRadius = radius, Height = 0.04f, RadialSegments = 32 }, dark, On(deck, 0.03));
        Piece(new TorusMesh { InnerRadius = radius - 0.7f, OuterRadius = radius - 0.35f, Rings = 48, RingSegments = 4 }, Matte("f0c030"), On(deck, 0.06)).Scale = new Vector3(1, 0.1f, 1);
        foreach (var side in (ReadOnlySpan<double>)[-1.4, 1.4])
            Piece(new BoxMesh { Size = new Vector3(0.6f, 0.02f, 4.4f) }, paint, On((deck.X + side, deck.Y), 0.07));
        Piece(new BoxMesh { Size = new Vector3(2.2f, 0.02f, 0.6f) }, paint, On(deck, 0.07));

        var hatch = HomeFootprint.Hatch;
        float wide = (float)HomeFootprint.HatchWide, deep = (float)HomeFootprint.HatchDeep, high = (float)HomeFootprint.HatchHigh;
        Piece(new BoxMesh { Size = new Vector3(wide, high, deep) }, wall, On(hatch, high / 2));
        // the camera stays out of it: right after the stairs it would otherwise look from inside the hatch house
        var solid = new StaticBody3D { Position = On(hatch, high / 2) };
        solid.AddChild(new CollisionShape3D { Shape = new BoxShape3D { Size = new Vector3(wide, high, deep) } });
        AddChild(solid);
        Piece(new BoxMesh { Size = new Vector3(wide + 0.3f, 0.15f, deep + 0.3f) }, dark, On(hatch, high + 0.07));
        Piece(new BoxMesh { Size = new Vector3(1.1f, 2.1f, 0.06f) }, Matte("8a4a32"), On((hatch.X, hatch.Y - deep / 2), 1.05));
        Piece(new BoxMesh { Size = new Vector3(0.08f, 0.14f, 0.06f) }, paint, On((hatch.X + 0.35, hatch.Y - deep / 2 - 0.05), 1.05));
    }
}
