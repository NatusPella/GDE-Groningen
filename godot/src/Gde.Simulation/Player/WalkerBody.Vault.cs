using Gde.Vehicles;

namespace Gde.Moves;

/// <summary>
/// Over and onto things in the street (game/js/vaultkit.js): jump at a fence, a bollard or a bench to swing over
/// it, or at a hay bale or a play tower to climb on top and stand there. Per player, like all walking.
/// </summary>
public sealed partial class WalkerBody
{
    /// <summary>Metres above the feet: below the first a plain jump clears it, above the last nobody gets up.</summary>
    public const double VaultMinHeight = 0.6, VaultMaxHeight = 1.3, LedgeMaxHeight = 2.2, VaultDrop = 2.5;
    private const double VaultSeconds = 0.55;
    private const int VaultSamples = 12;

    private Obstacle _ledge;
    private bool _onLedge, _toLedge;

    /// <summary>Standing on a bale, a skip or a play tower.</summary>
    public bool OnLedge => _onLedge && !_toLedge;

    // the low walls of the ground first, then the things in the street
    private bool Solid(double x, double y, double radius, out Obstacle found, out bool flat)
    {
        Span<Obstacle> near = stackalloc Obstacle[24];
        foreach (var source in ground.LowWalls)
            foreach (ref readonly var w in near[..source.Walls(x, y, radius + 1.5, near)])
                if (w.Top > Z + 0.3 && Distance(w, x, y) <= w.Radius + radius)
                {
                    (found, flat) = (w, w.Radius > 0);
                    return true;
                }
        if (Props is not null) return Props.Solid(x, y, radius, Z, out found, out flat);
        (found, flat) = (default, false);
        return false;
    }

    private static double Distance(in Obstacle w, double x, double y)
    {
        double dx = w.Bx - w.Ax, dy = w.By - w.Ay, length = dx * dx + dy * dy;
        var t = length <= 0 ? 0 : Math.Clamp(((x - w.Ax) * dx + (y - w.Ay) * dy) / length, 0, 1);
        double ex = x - w.Ax - dx * t, ey = y - w.Ay - dy * t;
        return Math.Sqrt(ex * ex + ey * ey);
    }

    private bool VaultAhead(in WalkInput input, IReadOnlyList<Vehicle> vehicles)
    {
        if (input.Open) return false;
        var reach = VaultReach + (input.Sprint && input.Pace > 0 ? VaultRunReach : 0);
        double fx = Math.Sin(Facing), fy = Math.Cos(Facing);
        for (var d = 0.0; d <= reach; d += 0.1)
        {
            if (!Solid(X + fx * d, Y + fy * d, OnFoot.Radius * 0.6, out var thing, out var flat)) continue;
            var height = thing.Top - Z;
            if (height < VaultMinHeight || height > LedgeMaxHeight) return false;
            // the far side of it
            var far = d;
            while (far < d + 5 && Solid(X + fx * far, Y + fy * far, 0.05, out _, out _)) far += 0.1;
            var over = far + OnFoot.Radius + 0.3;
            double tx = X + fx * over, ty = Y + fy * over;
            if (height <= VaultMaxHeight && Lands(tx, ty, height, vehicles, out var floor))
            {
                _pole.Clear();
                for (var i = 0; i <= VaultSamples; i++)
                {
                    var u = (double)i / VaultSamples;
                    _pole.Add((X + (tx - X) * u, Y + (ty - Y) * u, Z + (floor - Z) * u + (height + 0.15) * Math.Sin(Math.PI * u)));
                }
                (_poleTime, _poleSeconds, _poleBase) = (0, VaultSeconds, Math.Min(Z, floor));
                stance.Reset();
                return true;
            }
            if (!flat) return false;
            // up onto it: from the middle a bit towards the side you came from
            double dx = thing.Bx - thing.Ax, dy = thing.By - thing.Ay, length = dx * dx + dy * dy;
            var t = length <= 0 ? 0 : Math.Clamp(((X - thing.Ax) * dx + (Y - thing.Ay) * dy) / length, 0, 1);
            double mx = thing.Ax + dx * t, my = thing.Ay + dy * t, away = Math.Sqrt((X - mx) * (X - mx) + (Y - my) * (Y - my));
            var inner = away < 1e-4 ? 0 : Math.Max(0, thing.Radius - 0.45) / away;
            (_ledge, _onLedge, _toLedge, _climbTime) = (thing, true, true, 0);
            (_fromX, _fromY, _toX, _toY) = (X, Y, mx + (X - mx) * inner, my + (Y - my) * inner);
            return true;
        }
        return false;
    }

    // where a vault would come down: open, dry ground that is not far below
    private bool Lands(double x, double y, double height, IReadOnlyList<Vehicle> vehicles, out double floor)
    {
        floor = ground.GroundHeight(x, y, Z + height);
        if (ground.InBuilding(x, y) || !ground.Clear(X, Y, x, y) || ground.IsDeepWater(x, y)) return false;
        if (Z - floor > VaultDrop || floor - Z > PoleVault.StepUpMax) return false;
        if (Solid(x, y, OnFoot.Radius - 0.05, out _, out _)) return false;
        foreach (var v in vehicles)
        {
            var (along, across) = Local(v, x, y);
            if (Math.Abs(v.Z - floor) < 2 && Math.Abs(along) < v.Spec.Length / 2 + OnFoot.Radius && Math.Abs(across) < v.Spec.Width / 2 + OnFoot.Radius) return false;
        }
        return true;
    }

    private void ClimbLedge(double delta)
    {
        var k = Math.Min(1, (_climbTime += delta) / RoofClimbTime);
        var e = k * k * (3 - 2 * k);
        (X, Y) = (_fromX + (_toX - _fromX) * e, _fromY + (_toY - _fromY) * e);
        stance.Perch((_ledge.Top - Z) * Math.Sin(Math.Min(1, k * 1.4) * Math.PI / 2));
        if (k >= 1) _toLedge = false;
    }

    private double PerchedLedge(double delta, in WalkInput input)
    {
        if (input.Pace > 0)
        {
            (X, Y) = (X + Math.Sin(input.Angle) * RoofWalk * delta, Y + Math.Cos(input.Angle) * RoofWalk * delta);
            Speed = RoofWalk;
        }
        stance.Perch(_ledge.Top - Z);
        var off = Distance(_ledge, X, Y) > _ledge.Radius + 0.1;
        if (!off && !input.Jump) return 0;
        _onLedge = false;
        if (input.Jump) stance.Hop(HopSpeed);
        var next = ground.GroundHeight(X, Y, _ledge.Top);
        stance.Drop(Z - next);
        if (next > Z) stance.Sink(next - Z);
        Z = next;
        return stance.Step(delta, false);
    }
}
