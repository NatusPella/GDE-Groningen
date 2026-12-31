using Gde.Game.Services;
using Gde.Pedestrians;
using Godot;

namespace Gde.Game.Decor;

/// <summary>
/// The stalls, parasols and crates that go with the daily events in the city (game/js/worldlife3d.js). They follow from
/// the day, the hour and the weather, like the people around them, so every player sees the same.
/// </summary>
public sealed partial class DayEventDecorView(
    Func<(double X, double Y)> origin, Func<double, double, double> ground, Func<(double X, double Y)> focus,
    Func<(int Day, double Hour, double Wetness)> moment) : Node3D
{
    private const double See = 230;
    private static readonly Dictionary<string, (double X, double Y)> Places = new()
    {
        ["vismarkt"] = (21.21, 245.59), ["grotemarkt"] = (162.77, 76.17), ["nieuwemarkt"] = (290, 74), ["plantsoen"] = (120.88, -725.14),
    };

    // what stands there: prop, offset from the event and turn
    private static readonly Dictionary<string, (string Prop, float X, float Y, float Turn)[]> Sets = new()
    {
        ["markt"] =
        [
            ("kraam", -12, -7, 0), ("kraam", -4, -7, 0), ("kraam", 4, -7, 0), ("kraam", 12, -7, 0), ("kraam", -12, 7, Mathf.Pi),
            ("kraam", -4, 7, Mathf.Pi), ("kraam", 4, 7, Mathf.Pi), ("kraam", 12, 7, Mathf.Pi), ("kist", -8, -5, 0.3f), ("kist", 9, 5, -0.4f),
        ],
        ["artiest"] = [("kist", 1.2f, 0.4f, 0.2f)],
        ["studentenfeest"] = [("barbecue", 2, 1, 0), ("kist", -2, 1.5f, 0.5f), ("kist", -2.6f, 0.4f, 0), ("parasol", 4, -3, 0), ("vlaggetjes", -5, -4, 0)],
        ["kermis"] = [("kraam", -8, -6, 0), ("kraam", 8, -6, 0), ("kraam", 0, 9, Mathf.Pi), ("parasol", -9, 6, 0), ("vlaggetjes", 9, 6, 0), ("vlaggetjes", -12, 0, 0)],
    };

    // the cloths of the stalls, as on the stalls of the tiles
    private static readonly Color[] Cloths = [new("8f2f2a"), new("2f5a3f"), new("23428a"), new("c99a3a")];

    private readonly Dictionary<string, Node3D> _out = [];
    private double _wait;

    public override void _Process(double delta)
    {
        var (ox, oy) = origin();
        if ((_wait -= delta) <= 0)
        {
            _wait = 1;
            var (fx, fy) = focus();
            var (day, hour, wet) = moment();
            foreach (var e in DayEvents.All)
            {
                if (!Sets.TryGetValue(e.Id, out var set) || !Places.TryGetValue(e.Place, out var place)) continue;
                var on = Math.Abs(place.X - fx) < See && Math.Abs(place.Y - fy) < See && DayEvents.Count(e, day, hour, wet) > 0;
                if (on && !_out.ContainsKey(e.Id))
                {
                    var root = new Node3D();
                    var stalls = 0;
                    foreach (var (prop, x, y, turn) in set)
                        root.AddChild(new MeshInstance3D
                        {
                            Mesh = ServiceMeshes.Get(prop, prop == "kraam" ? Cloths[stalls++ * 3 % 4] : new Color(prop == "parasol" ? "c8102e" : "1e9e56")), Position = new Vector3(x, 0, y), Rotation = new Vector3(0, turn, 0),
                        });
                    AddChild(_out[e.Id] = root);
                }
                else if (!on && _out.Remove(e.Id, out var gone)) gone.QueueFree();
            }
        }
        foreach (var e in DayEvents.All)
            if (_out.TryGetValue(e.Id, out var node))
            {
                var (x, y) = Places[e.Place];
                (x, y) = (x + e.Dx, y + e.Dy);
                node.Position = new Vector3((float)(x - ox), (float)ground(x, y), (float)(y - oy));
            }
    }
}
