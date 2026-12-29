using Gde.Combat;
using Gde.Core;
using Gde.Pedestrians;
using Gde.Vehicles;

namespace Gde.Transit;

/// <summary>
/// What a train does to whatever stands in its way (game/js/railway.js resolveContacts): vehicles are thrown off the track,
/// players on foot and walkers are pushed aside and hurt by a moving train. <paramref name="trackHeight"/> gives the height
/// of the rails, so that nothing under or over them is hit.
/// </summary>
public sealed class TrainContactSystem(TrainSystem trains, VehicleSystem vehicles, PedestrianSystem walkers,
    Func<double, double, double> trackHeight) : ISystem
{
    private const double HalfWidth = 1.45, Piece = 10, HeightReach = 2.5, FootReach = 3.5, Body = 0.35;
    private const double VehicleHurts = 1, PlayerHurts = 1.5, Cooldown = 1.2;

    private readonly Dictionary<PlayerId, long> _hit = [];

    public string Key => "transit.contact";

    public void Tick(SimContext context)
    {
        var all = trains.Trains;
        for (var t = 0; t < all.Length; t++)
        {
            ref readonly var train = ref all[t];
            var half = train.Leg.HalfLength;
            var pieces = (int)Math.Ceiling(2 * half / Piece);
            var length = 2 * half / pieces;
            for (var k = 0; k < pieces; k++)
            {
                var (at, heading) = train.Leg.Path.At(train.Along - half + (k + 0.5) * length);
                if (!Somebody(at, context)) continue;
                Cars(at, heading, length / 2, train.Speed, context);
                Walkers(at, heading, length / 2, train.Speed, context);
            }
        }
    }

    // the walkers live around the players, and a far train hits no driven car
    private static bool Somebody(WorldPos at, SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && Math.Abs(players[i].Position.X - at.X) < 300 && Math.Abs(players[i].Position.Y - at.Y) < 300) return true;
        return false;
    }

    private void Cars(WorldPos at, double heading, double halfLength, double speed, SimContext context)
    {
        double dx = Math.Cos(heading), dy = Math.Sin(heading);
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
        {
            var v = list[i];
            var reach = halfLength + v.Spec.Length + HalfWidth;
            if (v.Spec.Family == VehicleFamily.Boat || v.Sink != SinkPhase.None || Math.Abs(v.X - at.X) > reach || Math.Abs(v.Y - at.Y) > reach) continue;
            if (Math.Abs(v.Z - trackHeight(at.X, at.Y)) > HeightReach) continue;
            var radius = v.Spec.Width / 2;
            var off = Math.Max(0, v.Spec.Length / 2 - radius);
            double fx = Math.Cos(v.Heading), fy = Math.Sin(v.Heading);
            foreach (var end in (ReadOnlySpan<int>)[0, 1, -1])
            {
                if (!Out(v.X + fx * off * end, v.Y + fy * off * end, radius, at, dx, dy, halfLength, out var nx, out var ny, out var depth)) continue;
                v.X += nx * depth;
                v.Y += ny * depth;
                if (speed >= VehicleHurts && v.HitCooldown <= 0)
                {
                    // flung ahead and to the side it was on
                    var side = (v.Y - at.Y) * dx - (v.X - at.X) * dy >= 0 ? 1 : -1;
                    var away = 3 + speed * 0.35;
                    vehicles.Struck(v, dx * speed * 0.8 - dy * side * away, dy * speed * 0.8 + dx * side * away, side * 2.5, 35 + speed * 5, Cooldown, context);
                }
                break;
            }
        }
    }

    private void Walkers(WorldPos at, double heading, double halfLength, double speed, SimContext context)
    {
        double dx = Math.Cos(heading), dy = Math.Sin(heading);
        var height = trackHeight(at.X, at.Y);
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var p = players[i];
            var from = p.Position;
            if (!p.Connected || Math.Abs(from.X - at.X) > halfLength + 4 || Math.Abs(from.Y - at.Y) > halfLength + 4) continue;
            if (vehicles.VehicleOf(p.Id) is not null || trains.Rider(p.Id) is not null || Math.Abs(from.Height - height) > FootReach) continue;
            if (!Out(from.X, from.Y, Body, at, dx, dy, halfLength, out var nx, out var ny, out var depth)) continue;
            p.Position = new WorldPos(from.X + nx * depth, from.Y + ny * depth, from.Height);
            if (speed < PlayerHurts || context.Tick - _hit.GetValueOrDefault(p.Id, long.MinValue / 2) < Cooldown / context.Delta) continue;
            _hit[p.Id] = context.Tick;
            context.Publish(new DamagePlayer(p.Id, 25 + speed * 3.5, DamageKind.Vehicle));
            context.Publish(new TransitRefused(p.Id, new TextKey("transit.train.hit")));
        }
        walkers.Strike(at, heading, halfLength, HalfWidth, speed, context);
    }

    // a circle against the box of one piece of train: the shortest way out
    private static bool Out(double x, double y, double radius, WorldPos at, double dx, double dy, double halfLength,
        out double nx, out double ny, out double depth)
    {
        double along = (x - at.X) * dx + (y - at.Y) * dy, across = (y - at.Y) * dx - (x - at.X) * dy;
        var inside = HalfWidth + radius - Math.Abs(across);
        (nx, ny, depth) = (0, 0, 0);
        if (Math.Abs(along) > halfLength + radius || inside <= 0) return false;
        var side = across >= 0 ? 1 : -1;
        (nx, ny, depth) = (-dy * side, dx * side, inside);
        return true;
    }
}
