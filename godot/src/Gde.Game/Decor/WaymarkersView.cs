using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Decor;

/// <summary>What the markers follow: the goal of this player and how they travel now.</summary>
public readonly record struct Way(double GoalX, double GoalY, double X, double Y, double Height, bool Flying, string? GetOff, double StationX, double StationY);

/// <summary>
/// Markers of the way that depend on how you travel (waymarkers3d.js): rings in the air with a beam to the ground and a
/// landing pad when flying, and a sign at the station to get out at when on the train. Per player, on their own screen.
/// </summary>
public sealed partial class WaymarkersView(Func<(double X, double Y)> origin, Func<double, double, double> ground, Func<Way?> way) : Node3D
{
    private const int Rings = 5;
    private const double RingEvery = 250;

    private readonly Node3D[] _rings = new Node3D[Rings];
    private MeshInstance3D _pad = null!;
    private Label3D _sign = null!;

    private static StandardMaterial3D Glow(Color colour) => new()
    {
        AlbedoColor = colour, Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
    };

    public override void _Ready()
    {
        var ring = Glow(new Color(1f, 0.82f, 0.24f, 0.85f));
        var beam = Glow(new Color(1f, 0.82f, 0.24f, 0.3f));
        var torus = new TorusMesh { InnerRadius = 6.6f, OuterRadius = 7.3f, Rings = 36, RingSegments = 8, Material = ring };
        var pole = new CylinderMesh { TopRadius = 0.5f, BottomRadius = 0.5f, Height = 1, RadialSegments = 8, Material = beam };
        for (var i = 0; i < Rings; i++)
        {
            AddChild(_rings[i] = new Node3D { Visible = false });
            _rings[i].AddChild(new MeshInstance3D { Name = "ring", Mesh = torus, Rotation = new Vector3(Mathf.Pi / 2, 0, 0) });
            _rings[i].AddChild(new MeshInstance3D { Name = "pole", Mesh = pole });
        }
        AddChild(_pad = new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 7, BottomRadius = 7, Height = 0.05f, Material = beam }, Visible = false });
        AddChild(_sign = new WorldSign { FontSize = 72, PixelSize = 0.012f, OutlineSize = 24, OutlineModulate = new Color(0.18f, 0.37f, 0.66f), Billboard = BaseMaterial3D.BillboardModeEnum.FixedY, Visible = false });
    }

    public override void _Process(double delta)
    {
        var now = way();
        var (ox, oy) = origin();
        Vector3 At(double x, double y, double height) => new((float)(x - ox), (float)height, (float)(y - oy));
        _sign.Visible = now is { GetOff: not null };
        if (now is { GetOff: { } text } train)
        {
            _sign.Text = text;
            _sign.Position = At(train.StationX, train.StationY, ground(train.StationX, train.StationY) + 4.5);
        }
        double dx = (now?.GoalX ?? 0) - (now?.X ?? 0), dy = (now?.GoalY ?? 0) - (now?.Y ?? 0), far = Math.Sqrt(dx * dx + dy * dy);
        var flying = now is { Flying: true } && far > 10;
        _pad.Visible = flying;
        for (var i = 0; i < Rings; i++)
        {
            // anchored at the goal, not at the player: the rings stand still while you fly towards them
            var left = flying ? (Math.Floor(far / RingEvery) - i) * RingEvery : 0;
            _rings[i].Visible = flying && left > 0;
            if (!_rings[i].Visible) continue;
            var f = now!.Value;
            double x = f.GoalX - dx / far * left, y = f.GoalY - dy / far * left, floor = ground(x, y);
            var height = Math.Max(30, f.Height - floor);
            _rings[i].Position = At(x, y, floor + height);
            _rings[i].Rotation = new Vector3(0, (float)Math.Atan2(dx, dy), 0);
            var pole = _rings[i].GetNode<Node3D>("pole");
            pole.Scale = new Vector3(1, (float)height - 7, 1);
            pole.Position = new Vector3(0, (float)-(height + 7) / 2, 0);
        }
        if (flying) _pad.Position = At(now!.Value.GoalX, now.Value.GoalY, ground(now.Value.GoalX, now.Value.GoalY) + 0.15);
    }
}
