using Gde.Core;

namespace Gde.Transit;

/// <summary>
/// Pleasure boats of others on the water network (game/js/vehicle/boatwater.js): each has its own stretch of water, sails
/// to the end, lies moored there for a while and comes back. They follow from the clock, so every player sees the same
/// boats without a message.
/// </summary>
public sealed class PleasureBoats
{
    public const double Speed = 3.2, Moored = 90;
    private const double Shortest = 150;
    private static readonly string[] Models = ["kajuitboot", "speedboot", "roeiboot", "zeilboot", "rubberboot"];
    private readonly List<Route> _stretches = [];

    public PleasureBoats(string vaarnet)
    {
        var (nodes, edges) = TourBoat.Graph(vaarnet);
        for (var a = 0; a < nodes.Length; a++)
            foreach (var (to, length, points) in edges[a])
            {
                // each way once, and only every third long one has a boat
                if (to <= a || length < Shortest || (a * 31 + to) % 3 != 0) continue;
                _stretches.Add(new Route([nodes[a], .. points, nodes[to]]));
            }
    }

    public int Count => _stretches.Count;

    /// <summary>The boats within reach of a place at this moment, at most as many as asked.</summary>
    public void Near(double seconds, double x, double y, double reach, int most, List<(int Id, string Model, WorldPos At, double Heading)> into)
    {
        into.Clear();
        for (var i = 0; i < _stretches.Count && into.Count < most; i++)
        {
            var route = _stretches[i];
            var (start, _) = route.At(0, 9);
            if (Math.Abs(start.X - x) > reach + route.Length || Math.Abs(start.Y - y) > reach + route.Length) continue;
            var (at, heading) = At(i, seconds);
            if (Math.Abs(at.X - x) < reach && Math.Abs(at.Y - y) < reach) into.Add((i, Models[i % Models.Length], at, heading));
        }
    }

    public (WorldPos At, double Heading) At(int boat, double seconds)
    {
        var route = _stretches[boat];
        var sail = route.Length / Speed;
        var period = 2 * (sail + Moored);
        var t = (seconds + boat * 97.0) % period;
        var back = t >= sail + Moored;
        if (back) t -= sail + Moored;
        var far = Math.Min(t, sail) * Speed;
        var (at, heading) = route.At(back ? route.Length - far : far, 9);
        return (at, back ? heading + Math.PI : heading);
    }
}
