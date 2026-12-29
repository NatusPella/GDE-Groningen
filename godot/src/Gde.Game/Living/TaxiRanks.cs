using Gde.Game.Ui;
using Gde.Places;
using Godot;

namespace Gde.Game.Living;

/// <summary>
/// A post with a yellow TAXI board at every real taxi rank nearby (game/js/taxirank.js). A small fixed pool follows the
/// player. Multiplayer: every player sees the signs on their own screen and travels for themselves.
/// </summary>
public sealed partial class TaxiRanks(SiteIndex sites, Func<(double X, double Y)> origin, Func<double, double, double> ground,
    Func<(double X, double Y)> focus) : Node3D
{
    public const double Reach = 2.6, See = 220;
    private const int Pool = 8;
    private readonly Node3D[] _signs = new Node3D[Pool];
    private readonly int[] _found = new int[Pool];
    private double _wait;

    public override void _Ready()
    {
        var post = new BoxMesh { Size = new Vector3(0.09f, 2.7f, 0.09f), Material = new StandardMaterial3D { AlbedoColor = new Color("6a7078") } };
        var board = new BoxMesh { Size = new Vector3(0.72f, 0.36f, 0.06f), Material = new StandardMaterial3D { AlbedoColor = new Color("f9c80e") } };
        for (var i = 0; i < Pool; i++)
        {
            var sign = _signs[i] = new Node3D { Visible = false };
            sign.AddChild(new MeshInstance3D { Mesh = post, Position = new Vector3(0, 1.35f, 0) });
            sign.AddChild(new MeshInstance3D { Mesh = board, Position = new Vector3(0, 2.5f, 0) });
            foreach (var side in (ReadOnlySpan<float>)[1f, -1f])
                sign.AddChild(new WorldSign
                {
                    Text = "TAXI", Font = Ui.UiTheme.RoadSign, PixelSize = 0.004f, FontSize = 64, Modulate = new Color("1d1b17"), OutlineSize = 0, DoubleSided = false,
                    Position = new Vector3(0, 2.5f, 0.035f * side), RotationDegrees = new Vector3(0, side > 0 ? 0 : 180, 0),
                });
            AddChild(sign);
        }
    }

    public override void _Process(double delta)
    {
        var (ox, oy) = origin();
        if ((_wait -= delta) <= 0)
        {
            _wait = 0.7;
            var (x, y) = focus();
            var count = sites.Query(x - See, y - See, x + See, y + See, SiteSet.Of(SiteKind.Taxi), _found);
            for (var i = 0; i < Pool; i++) _signs[i].Visible = i < count;
        }
        for (var i = 0; i < Pool; i++)
        {
            if (!_signs[i].Visible) continue;
            var site = sites[_found[i]];
            _signs[i].Position = new Vector3((float)(site.X - ox), (float)ground(site.X, site.Y), (float)(site.Y - oy));
        }
    }
}
