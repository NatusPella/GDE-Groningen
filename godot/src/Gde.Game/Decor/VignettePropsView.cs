using Gde.Game.Services;
using Gde.Pedestrians;
using Godot;

namespace Gde.Game.Decor;

/// <summary>
/// The things that go with the living scenes (vignetten3d.js): the blanket, the disposable barbecue, the guitar case,
/// the café tables, stalls and suitcases. Which scene is there follows from day, hour and weather, the same on every screen.
/// </summary>
public sealed partial class VignettePropsView(
    Func<(double X, double Y)> origin, Func<double, double, double> ground, Func<(double X, double Y)> focus,
    Func<(int Day, double Hour, double Wetness)> moment) : Node3D
{
    private static readonly Dictionary<string, (string Prop, double X, double Y, float Turn)[]> Sets = new()
    {
        ["picnic_guitar"] = [("deken", 0, 0, 0), ("barbecue", 3.4, 1.2, 0.6f)],
        ["pond_feeding"] = [("bank", -3.2, 0.8, 0)],
        ["path_busker"] = [("gitaarkoffer", 0.9, 0, Mathf.Pi / 2)],
        ["terrace"] = [("terrastafel", 0, 0, 0), ("terrastafel", 0, 3.2, 0)],
        ["market_stalls"] = [("kraampje", 0, -1.6, 0), ("kraampje", 0, 1.6, 0)],
        ["fish_haggle"] = [("kraampje", 0, 0, 0)],
        ["travellers"] = [("rolkoffer", 0.3, -0.5, 0.2f), ("rolkoffer", 0.4, 1.2, 0.6f), ("rolkoffer", 2.4, 0.2, 0)],
        ["boat_watchers"] = [("paaltje", 0.6, -1.6, 0), ("paaltje", 0.6, 1.6, 0)],
    };

    private readonly Node3D?[] _spots = new Node3D?[Vignettes.Spots.Length];
    private readonly int[] _shown = [.. Enumerable.Repeat(-1, Vignettes.Spots.Length)];
    private double _wait;

    public override void _Process(double delta)
    {
        if ((_wait -= delta) <= 0)
        {
            _wait = 1;
            Choose();
        }
        var (ox, oy) = origin();
        for (var i = 0; i < _spots.Length; i++)
            if (_spots[i] is { } root)
                root.Position = new Vector3((float)(Vignettes.Spots[i].X - ox), 0, (float)(Vignettes.Spots[i].Y - oy));
    }

    private void Choose()
    {
        var (fx, fy) = focus();
        var (day, hour, wet) = moment();
        for (var i = 0; i < _spots.Length; i++)
        {
            var (_, x, y) = Vignettes.Spots[i];
            var near = Math.Abs(x - fx) < Vignettes.ActivateRadius && Math.Abs(y - fy) < Vignettes.ActivateRadius;
            var wanted = near ? Vignettes.At(i, day, hour, wet) : -1;
            if (wanted == _shown[i]) continue;
            _shown[i] = wanted;
            _spots[i]?.QueueFree();
            _spots[i] = null;
            if (wanted < 0 || !Sets.TryGetValue(Vignettes.Catalogue[wanted].Id, out var props)) continue;
            AddChild(_spots[i] = new Node3D());
            foreach (var (prop, dx, dy, turn) in props)
                _spots[i]!.AddChild(new MeshInstance3D
                {
                    Mesh = ServiceMeshes.Get(prop, new Color("c0392b")),
                    Position = new Vector3((float)dx, (float)ground(x + dx, y + dy), (float)dy),
                    Rotation = new Vector3(0, -turn, 0),
                });
        }
    }
}
