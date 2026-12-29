using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Living;

/// <summary>
/// The open air pool "Het Natte Papier" (game/js/zwembad.js): tiles, basin, water, lane ropes, start blocks, a
/// lifeguard chair and its sign, built once the player comes near. The same pool on every screen.
/// </summary>
public sealed partial class OpenAirPool(Func<(double X, double Y)> origin, Func<double, double, double> ground, Func<(double X, double Y)> focus) : Node3D
{
    private const double X = 415, Y = 1794.5, See = 380;
    private const float Length = 25, Width = 12.5f, Water = 0.82f;
    private const int Lanes = 5;
    private bool _built;

    public override void _Process(double delta)
    {
        var (fx, fy) = focus();
        var near = Math.Abs(fx - X) < See && Math.Abs(fy - Y) < See;
        Visible = near;
        if (!near) return;
        if (!_built) Build();
        var (ox, oy) = origin();
        Position = new Vector3((float)(X - ox), (float)ground(X, Y) + 0.02f, (float)(Y - oy));
    }

    private void Box(Color colour, Vector3 size, Vector3 at) => AddChild(new MeshInstance3D
    {
        Mesh = new BoxMesh
        {
            Size = size,
            Material = new StandardMaterial3D
            {
                AlbedoColor = colour, Roughness = 0.85f,
                Transparency = colour.A < 1 ? BaseMaterial3D.TransparencyEnum.Alpha : BaseMaterial3D.TransparencyEnum.Disabled,
            },
        },
        Position = at,
    });

    private void Build()
    {
        _built = true;
        Color tiles = new("d7d1c0"), wall = new("e9eef0"), rope = new("e8523a"), block = new("f2f0e6"), chair = new("f0c030");
        Box(tiles, new(Length + 12, 0.06f, Width + 14), Vector3.Zero);
        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
        {
            Box(wall, new(Length + 1, Water + 0.18f, 0.5f), new(0, (Water + 0.18f) / 2, side * (Width / 2 + 0.25f)));
            Box(wall, new(0.5f, Water + 0.18f, Width), new(side * (Length / 2 + 0.25f), (Water + 0.18f) / 2, 0));
        }
        Box(new("4a8ca8"), new(Length, 0.04f, Width), new(0, 0.05f, 0));
        Box(new(0.25f, 0.65f, 0.85f, 0.65f), new(Length, 0.02f, Width), new(0, Water, 0));
        for (var i = 1; i < Lanes; i++) Box(rope, new(Length - 0.4f, 0.08f, 0.08f), new(0, Water + 0.02f, -Width / 2 + i * Width / Lanes));
        for (var i = 0; i < Lanes; i++) Box(block, new(0.9f, 0.8f, 0.7f), new(-Length / 2 - 0.9f, 0.92f, -Width / 2 + (i + 0.5f) * Width / Lanes));
        Box(chair, new(0.9f, 0.12f, 0.9f), new(0, 1.5f, 10.4f));
        foreach (var dx in (ReadOnlySpan<float>)[-0.4f, 0.4f])
        foreach (var dz in (ReadOnlySpan<float>)[-0.4f, 0.4f]) Box(chair, new(0.08f, 1.5f, 0.08f), new(dx, 0.75f, 10.4f + dz));
        foreach (var post in (ReadOnlySpan<float>)[-1.9f, 1.9f]) Box(new("4a4e52"), new(0.1f, 2.6f, 0.1f), new(-Length / 2 - 4 + post, 1.3f, 8.8f));
        Box(new("2f9fd0"), new(4.2f, 1.4f, 0.08f), new(-Length / 2 - 4, 2.6f, 8.8f));
        AddChild(new WorldSign
        {
            Text = "ZWEMBAD\nHet Natte Papier", PixelSize = 0.008f, FontSize = 56, DoubleSided = false,
            Position = new Vector3(-Length / 2 - 4, 2.6f, 8.85f),
        });
    }
}
