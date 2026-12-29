using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Decor;

/// <summary>The moored pancake ship off the quay of the pancake game (game/js/pannenkoekenschip.js).</summary>
public partial class PancakeBoat(GameSession session, Func<(double X, double Y)> origin, Func<(double X, double Y)> focus) : Node3D
{
    private const double QuayX = 1135.9, QuayY = 59.5, Offshore = 5.2, Length = 24, Beam = 6, Reach = 400;
    private bool _built;
    private double _x, _y;

    public override void _Process(double delta)
    {
        if (_built)
        {
            var (ox, oy) = origin();
            Position = new Vector3((float)(_x - ox), Position.Y, (float)(_y - oy));
            return;
        }
        var near = focus();
        if (session.World.Terrain is not { } terrain || Math.Abs(near.X - QuayX) > Reach || Math.Abs(near.Y - QuayY) > Reach) return;
        // the hull lies where the whole of it has water under it, along the quay
        for (var step = 0; step < 32 && !_built; step++)
        {
            var into = step * Math.Tau / 32;
            double ux = Math.Cos(into), uy = Math.Sin(into), x = QuayX + ux * Offshore, y = QuayY + uy * Offshore;
            var floats = true;
            foreach (var (along, across) in (ReadOnlySpan<(double, double)>)[(0, 0), (0.5, 0), (-0.5, 0), (0.4, 0.4), (-0.4, -0.4), (0.4, -0.4), (-0.4, 0.4)])
                floats &= terrain.IsWater(x - uy * along * Length + ux * across * Beam, y + ux * along * Length + uy * across * Beam);
            if (!floats) continue;
            (_built, _x, _y) = (true, x, y);
            Position = new Vector3(0, (float)terrain.TerrainHeight(x, y), 0);
            Rotation = new Vector3(0, (float)-Math.Atan2(ux, -uy), 0);
            Build();
        }
    }

    private void Build()
    {
        Block(new((float)Length - 3, 1.6f, (float)Beam), new(-1, 0.3f, 0), "2f4a5c");
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
            Block(new(2.7f, 1.6f, (float)Beam * 0.4f), new((float)Length / 2 - 1.3f, 0.3f, side * (float)Beam * 0.3f), "2f4a5c").Rotation = new Vector3(0, side * 0.45f, 0);
        Block(new((float)Length - 2.4f, 0.08f, (float)Beam - 0.5f), new(0, 1.13f, 0), "8a6a48");
        Block(new((float)Length - 3, 0.18f, (float)Beam + 0.05f), new(0, 0.82f, 0), "e8b84a");
        Block(new(13, 2.3f, 4.2f), new(-2, 2.3f, 0), "e9e2d2");
        Block(new(13.6f, 0.3f, 4.8f), new(-2, 3.6f, 0), "b5442f");
        Block(new(11.5f, 0.9f, 4.25f), new(-2, 2.45f, 0), "ffd98a", true);
        Block(new(0.12f, 2.4f, 0.12f), new(8, 2.3f, 0), "3a3a3a");
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
            AddChild(new WorldSign
            {
                Text = "Het Pannenkoekenschip", FontSize = 64, PixelSize = 0.01f, DoubleSided = false, Modulate = new Color("f4f0e8"),
                Position = new Vector3(-1, 0.4f, side * ((float)Beam / 2 + 0.03f)), Rotation = new Vector3(0, side > 0 ? 0 : Mathf.Pi, 0),
            });
    }

    private MeshInstance3D Block(Vector3 size, Vector3 at, string hex, bool lit = false)
    {
        var block = new MeshInstance3D
        {
            Mesh = new BoxMesh
            {
                Size = size,
                Material = new StandardMaterial3D { AlbedoColor = new Color(hex), Roughness = 0.7f, EmissionEnabled = lit, Emission = new Color(hex), EmissionEnergyMultiplier = 0.4f },
            },
            Position = at,
        };
        AddChild(block);
        return block;
    }
}
