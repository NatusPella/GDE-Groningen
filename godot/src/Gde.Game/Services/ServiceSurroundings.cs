using Gde.Core;
using Gde.Environment;
using Gde.Police;
using Gde.Services;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Game.Services;

/// <summary>What the services know about the rest of the game.</summary>
public sealed class ServiceSurroundings(
    IClock clock, WeatherSystem weather, Simulation simulation, VehicleSystem vehicles, PoliceSystem police, StorySystem story,
    GameWorld world, ServiceGeography geography) : ClockSurroundings(clock, weather)
{
    private const double SpotMin = 35, SpotMax = 75;

    // hearts of the regions in world metres (game/js/regioleven.js STREKEN)
    private static readonly (double X, double Y, double Reach, string Area)[] Regions =
    [
        (21455, -12366, 9000, "hogeland"), (20597, 10696, 11000, "veen"), (32569, 7095, 9000, "veen"), (-10944, 5676, 11000, "west"),
        (5324, -20182, 11000, "hogeland"), (32385, 28250, 13000, "veen"), (-16574, -15952, 10000, "kust"), (834, -10087, 9000, "hogeland"),
    ];

    private readonly List<ServiceGeography.Segment> _near = [];

    /// <summary>More reasons to leave a player alone: dialogue, an activity, a call, a respawn.</summary>
    public Func<PlayerId, bool>? AlsoBusy { get; set; }

    /// <summary>True when a camera of this game can see the point; spots out of view are preferred.</summary>
    public Func<WorldPos, bool>? InView { get; set; }

    public override bool Busy(PlayerId player) =>
        police.Status(player).Stars > 0 || story.MissionOf(player) is not null || story.ActivityOf(player) is not null || AlsoBusy?.Invoke(player) == true;

    public override double Speed(PlayerId player) => vehicles.VehicleOf(player) is { } v ? Math.Abs(v.Speed) : 0;

    public override bool Swimming(PlayerId player) =>
        vehicles.VehicleOf(player) is null && simulation.Find(player) is { } p && geography.InWater(p.Position.X, p.Position.Y);

    public override bool SirenVehicle(PlayerId player) =>
        vehicles.VehicleOf(player) is { Spec.Id: "politie" or "ambulance" } v && v.Driver == player;

    public override bool InWater(double x, double y) => geography.InWater(x, y);

    public override string? Area(WorldPos where)
    {
        string? area = null;
        var best = double.PositiveInfinity;
        foreach (var region in Regions)
        {
            var (dx, dy) = (region.X - where.X, region.Y - where.Y);
            var d = Math.Sqrt(dx * dx + dy * dy);
            if (d <= region.Reach && d < best) (best, area) = (d, region.Area);
        }
        return area;
    }

    public override bool TryFindSpot(SpotKind kind, WorldPos near, DeterministicRandom random, out WorldPos spot, out double angle)
    {
        geography.SegmentsNear(near, SpotMax, _near);
        var square = kind is SpotKind.Square or SpotKind.Park;
        for (var attempt = 0; attempt < 24 && _near.Count > 0; attempt++)
        {
            var segment = _near[random.Below(_near.Count)];
            var t = random.NextDouble();
            var side = random.NextDouble() < 0.5 ? 1 : -1;
            if (kind == SpotKind.Car && !segment.Car) continue;
            // squares and parks: first try away from the car roads
            if (square && segment.Car && attempt < 12) continue;
            var (a, b) = (segment.A, segment.B);
            var direction = Math.Atan2(b.Y - a.Y, b.X - a.X);
            var on = new WorldPos(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t);
            var off = kind == SpotKind.Car ? 3.0 : segment.Car ? 4.8 : square ? 2.0 : 0.8;
            var at = new WorldPos(on.X - Math.Sin(direction) * off * side, on.Y + Math.Cos(direction) * off * side);
            var d = at.DistanceTo(near);
            if (d is < SpotMin or > SpotMax || !Free(on, at, kind == SpotKind.Car ? 2 : 3.5)) continue;
            // nothing pops up in front of your nose
            if (attempt < 20 && InView?.Invoke(at) == true && world.Clear(near.X, near.Y, at.X, at.Y)) continue;
            (spot, angle) = (at, Math.Atan2(on.Y - at.Y, on.X - at.X));
            return true;
        }
        (spot, angle) = (default, 0);
        return false;
    }

    private bool Free(WorldPos road, WorldPos at, double roadGap)
    {
        if (!world.Clear(road.X, road.Y, at.X, at.Y) || geography.InWater(at.X, at.Y)) return false;
        for (var i = 0; i < 4; i++)
        {
            var (dx, dy) = (i < 2 ? (i * 2 - 1) * 2.5 : 0, i < 2 ? 0 : (i * 2 - 5) * 2.5);
            if (!world.Clear(at.X, at.Y, at.X + dx, at.Y + dy) || geography.InWater(at.X + dx, at.Y + dy)) return false;
        }
        foreach (var s in _near)
        {
            if (!s.Car) continue;
            var (vx, vy) = (s.B.X - s.A.X, s.B.Y - s.A.Y);
            var t = Math.Clamp(((at.X - s.A.X) * vx + (at.Y - s.A.Y) * vy) / Math.Max(vx * vx + vy * vy, 1e-9), 0, 1);
            var (dx, dy) = (s.A.X + vx * t - at.X, s.A.Y + vy * t - at.Y);
            if (dx * dx + dy * dy < roadGap * roadGap) return false;
        }
        return true;
    }
}
