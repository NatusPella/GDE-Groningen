using Gde.Core;
using Gde.Moves;

namespace Gde.Vehicles;

/// <summary>Getting out: onto a free spot beside the vehicle, never through a wall or into another vehicle.</summary>
public sealed partial class VehicleSystem
{
    private const double LateMoveSeconds = 1.5;

    // who just got out and where to; nothing of this is saved
    private readonly Dictionary<PlayerId, (EntityId Vehicle, WorldPos Spot, long Until)> _left = [];

    private void Exit(PlayerId id, SimContext context)
    {
        if (context.Find(id) is not { } player || VehicleOf(id) is not { } v) return;
        if (v.Spec.Flies && !v.OnGround && !v.Wrecked) { Refuse(id, "airborne", context); return; }
        if (Math.Abs(v.Speed) > ExitSpeed) { Refuse(id, "moving", context); return; }
        var seat = v.SeatOf(id);
        // out of a car in the water there is only the water to step into
        if (v.Sink != SinkPhase.None) { IntoTheWater(v, seat, player, context); return; }
        double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading), side = v.Spec.Radius + 0.7, end = v.Spec.Length / 2 + 0.7;
        var near = v.Spec.Heavy || Boarding.KindOf(v.Spec) == BoardKind.Slide ? -1 : Boarding.Door(v.Spec, seat).Side;
        // beside one's own door
        var door = Boarding.Door(v.Spec, seat).Along;
        for (var attempt = 0; attempt < 4; attempt++)
        {
            // own door, the other one, behind, in front
            // the airliner has one door, and one is down its stairs
            double lateral = attempt < 2 ? (attempt == 0 ? near : -near) * (v.Spec.Heavy ? v.Spec.Radius + Boarding.StairRun : side) : 0, along = attempt < 2 ? door : attempt == 2 ? -end : end;
            double x = v.X + c * along - s * lateral, y = v.Y + s * along + c * lateral;
            if (Blocked(v, x, y)) continue;
            v.Occupants[seat] = null;
            if (seat == 0) v.Input = default;
            player.Position = new WorldPos(x, y, v.Spec.Family == VehicleFamily.Boat ? v.Z : world.GroundHeight(x, y, v.Z));
            _left[id] = (v.Id, player.Position, context.Tick + (long)(LateMoveSeconds / Simulation.TickSeconds));
            context.Publish(new VehicleExited(id, v.Id));
            Rack(v);
            return;
        }
        Refuse(id, "blocked", context);
    }

    // parked bikes are vehicles like any other: saved, and seen by everyone in the session
    private void Rack(Vehicle v)
    {
        if (v.Spec.Family != VehicleFamily.Bicycle || v.Driver is not null || world.Dock(v.X, v.Y, v.Z) is not { } dock) return;
        if (_vehicles.Any(o => o != v && Math.Abs(o.X - dock.X) < 0.3 && Math.Abs(o.Y - dock.Y) < 0.3 && Math.Abs(o.Z - dock.Z) < 1)) return;
        (v.X, v.Y, v.Z, v.Heading) = (dock.X, dock.Y, dock.Z, dock.Heading);
        v.Speed = v.DriftX = v.DriftY = v.Spin = 0;
    }

    /// <summary>
    /// A guest still sends the position of its car until it hears that it is out: such a late move
    /// does not put the player back inside the vehicle.
    /// </summary>
    private void Settle(MoveCommand move, SimContext context)
    {
        if (!_left.TryGetValue(move.Player, out var left)) return;
        if (context.Tick > left.Until || left.Until - context.Tick > LateMoveSeconds / Simulation.TickSeconds || Find(left.Vehicle) is not { } v || v.SeatOf(move.Player) >= 0) { _left.Remove(move.Player); return; }
        if (Gap(v, move.Position) < 0.15 && context.Find(move.Player) is { } player) player.Position = left.Spot;
    }

    /// <returns>Whether nobody fits on a spot beside this vehicle: a wall, a post or another vehicle.</returns>
    public bool Blocked(in BoardVehicle vehicle, WorldPos spot) =>
        Blocked(vehicle.Id, vehicle.Position, spot.X, spot.Y);

    private bool Blocked(Vehicle from, double x, double y) => Blocked(from.Id.Value, new WorldPos(from.X, from.Y, from.Z), x, y);

    private bool Blocked(long self, WorldPos from, double x, double y)
    {
        var z = from.Height;
        var spot = new WorldPos(x, y, z);
        for (var i = 0; i < _vehicles.Count; i++)
            if (_vehicles[i].Id.Value != self && Math.Abs(_vehicles[i].Z - z) < 2 && Gap(_vehicles[i], spot) < OnFoot.Radius) return true;
        Span<Obstacle> found = stackalloc Obstacle[64];
        double dx = x - from.X, dy = y - from.Y;
        var n = world.Obstacles((x + from.X) / 2, (y + from.Y) / 2, Math.Max(1, Math.Sqrt(dx * dx + dy * dy)), found);
        for (var i = 0; i < n; i++)
        {
            var o = found[i];
            if (o.Top <= z + 0.5) continue;
            double ex = o.Bx - o.Ax, ey = o.By - o.Ay, l2 = ex * ex + ey * ey;
            var t = l2 > 1e-12 ? Math.Clamp(((x - o.Ax) * ex + (y - o.Ay) * ey) / l2, 0, 1) : 0;
            double px = x - o.Ax - ex * t, py = y - o.Ay - ey * t;
            if (Math.Sqrt(px * px + py * py) < o.Radius + 0.35) return true;
            // a wall between the seat and the spot
            if (o.Radius == 0 && Crosses(from.X, from.Y, x, y, o)) return true;
        }
        return false;
    }

    private static bool Crosses(double ax, double ay, double bx, double by, in Obstacle o)
    {
        static double Side(double ax, double ay, double bx, double by, double px, double py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
        return Side(ax, ay, bx, by, o.Ax, o.Ay) * Side(ax, ay, bx, by, o.Bx, o.By) < 0
            && Side(o.Ax, o.Ay, o.Bx, o.By, ax, ay) * Side(o.Ax, o.Ay, o.Bx, o.By, bx, by) < 0;
    }
}
