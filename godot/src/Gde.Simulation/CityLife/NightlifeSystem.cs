using Gde.Core;
using Gde.Pedestrians;

namespace Gde.CityLife;

public readonly record struct Venue(VenueKind Kind, double X, double Y);

/// <summary>
/// Groups of people at the doors of the open places near the players. The walkers belong to the world of the host and
/// guests see them in the snapshot; the music is each screen's own.
/// </summary>
public sealed class NightlifeSystem(Action<double, double, List<Venue>> near, Func<double, double, bool> canStand, Func<double> wet, Func<int> weekday) : ISystem
{
    // between two shares of the state to guests, so an event of this system never holds one back
    private const int CheckTicks = 60, CheckAt = 47;
    private const double Keep = 150, ShortStay = 180;

    private sealed record Group(Venue Venue, long Until);

    private readonly Dictionary<string, Group> _groups = [];
    private readonly List<Venue> _found = [];
    private readonly List<string> _ended = [];

    public string Key => "citylife.nightlife";
    public int Groups => _groups.Count;

    public void Tick(SimContext context)
    {
        if (context.Tick % CheckTicks != CheckAt || context.Clock is not { } clock) return;
        var day = weekday();
        _ended.Clear();
        foreach (var (key, group) in _groups)
            if (context.Tick >= group.Until || Nightlife.Crowd(group.Venue.Kind, clock.Hour, day, wet()) <= 0.05 || !Near(context, group.Venue))
                _ended.Add(key);
        foreach (var key in _ended)
        {
            _groups.Remove(key);
            context.Publish(new CrowdDismissed(key));
        }
        var players = context.Players;
        for (var i = 0; i < players.Count && _groups.Count < Nightlife.MaxGroups; i++)
        {
            if (players[i].Connected) Gather(players[i].Position, clock.Hour, day, context);
        }
    }

    private static bool Near(SimContext context, Venue venue)
    {
        foreach (var p in context.Players)
            if (p.Connected && Math.Abs(p.Position.X - venue.X) < Keep && Math.Abs(p.Position.Y - venue.Y) < Keep) return true;
        return false;
    }

    // the busiest door in reach that has nobody yet, not right in somebody's face
    private void Gather(WorldPos at, double hour, int day, SimContext context)
    {
        _found.Clear();
        near(at.X, at.Y, _found);
        Venue best = default;
        double crowd = 0.05, distance = 0;
        foreach (var v in _found)
        {
            var d = Math.Sqrt((v.X - at.X) * (v.X - at.X) + (v.Y - at.Y) * (v.Y - at.Y));
            if (d < Nightlife.MinDistance || d > Nightlife.MaxDistance) continue;
            var c = Nightlife.Crowd(v.Kind, hour, day, wet());
            if (c < crowd || (c == crowd && d >= distance) || Taken(v)) continue;
            (best, crowd, distance) = (v, c, d);
        }
        if (distance == 0) return;
        for (var attempt = 0; attempt < 10; attempt++)
        {
            var angle = context.Random.NextDouble() * Math.PI * 2;
            var r = best.Kind == VenueKind.Church ? 9 + context.Random.NextDouble() * 12 : 3 + context.Random.NextDouble() * 9;
            double x = best.X + Math.Cos(angle) * r, y = best.Y + Math.Sin(angle) * r;
            if (!canStand(x, y)) continue;
            var key = $"venue:{best.X:0}:{best.Y:0}";
            _groups[key] = new Group(best, context.Tick + (long)((120 + context.Random.NextDouble() * (ShortStay - 120)) / Simulation.TickSeconds));
            context.Publish(new CrowdRequested(key, new WorldPos(x, y), 0.8, Nightlife.GroupSize(crowd, context.Random.NextDouble()), Small: true));
            return;
        }
    }

    private bool Taken(Venue venue)
    {
        foreach (var group in _groups.Values)
            if (Math.Abs(group.Venue.X - venue.X) < 16 && Math.Abs(group.Venue.Y - venue.Y) < 16) return true;
        return false;
    }

    public void Reset() => _groups.Clear();
}
