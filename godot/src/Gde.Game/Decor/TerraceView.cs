using Gde.Game.Services;
using Gde.Pedestrians;
using Godot;

namespace Gde.Game.Decor;

/// <summary>The tables and chairs of the terraces near by, out while the weather allows (game/js/terraceseats.js).</summary>
public sealed partial class TerraceView(
    IReadOnlyList<(double X, double Y, double Angle)> places, Func<(double X, double Y)> origin, Func<double, double, double> ground,
    Func<(double X, double Y)> focus, Func<(double Hour, double Wetness)> moment) : Node3D
{
    private const double See = 90;
    private readonly Dictionary<int, Node3D> _out = [];
    private double _wait;

    public override void _Process(double delta)
    {
        var (ox, oy) = origin();
        if ((_wait -= delta) <= 0)
        {
            _wait = 1;
            var (fx, fy) = focus();
            var (hour, wet) = moment();
            var open = TerraceSeats.Open(hour, wet);
            for (var i = 0; i < places.Count; i++)
            {
                var near = open && Math.Abs(places[i].X - fx) < See && Math.Abs(places[i].Y - fy) < See;
                if (near && !_out.ContainsKey(i)) AddChild(_out[i] = Build(places[i]));
                else if (!near && _out.Remove(i, out var gone)) gone.QueueFree();
            }
        }
        foreach (var (i, node) in _out) node.Position = new Vector3((float)(places[i].X - ox), (float)ground(places[i].X, places[i].Y), (float)(places[i].Y - oy));
    }

    private static Node3D Build((double X, double Y, double Angle) place)
    {
        var root = new Node3D();
        var seats = TerraceSeats.At(place.X, place.Y, place.Angle);
        foreach (var seat in seats)
            root.AddChild(new MeshInstance3D
            {
                Mesh = ServiceMeshes.Get("stoel"), Position = new Vector3((float)(seat.X - place.X), 0, (float)(seat.Y - place.Y)),
                Rotation = new Vector3(0, (float)(Math.PI / 2 - seat.Heading), 0),
            });
        root.AddChild(new MeshInstance3D
        {
            Mesh = ServiceMeshes.Get("terrastafel"),
            Position = new Vector3((float)((seats[0].X + seats[1].X) / 2 - place.X), 0, (float)((seats[0].Y + seats[1].Y) / 2 - place.Y)),
        });
        return root;
    }
}
