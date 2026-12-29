using Gde.Core;

namespace Gde.Pedestrians;

public sealed partial class PedestrianSystem
{
    private const double WalkSpeed = 1.3, FleeSpeed = 5.2, FleeSafeRadius = 34;
    private const double FarThink = 80;
    private const int FarStride = 6;
    private const double RouteStopEvery = 75;
    private const double ShelterSpeed = 3.4, ShelterReach = 18, ShadeReach = 7, ShadeSeconds = 14, ShadeAgain = 150;
    private readonly long[] _shadeAt;
    private readonly Gear?[] _gear;
    private readonly bool[] _sheltering;
    private const double KerbSight = 1.6;

    /// <summary>Lights and level crossings; null when nothing makes a walker wait.</summary>
    public IPedestrianGate? Gate { get; set; }

    private int _plansLeft;

    private void Step(int i, SimContext context)
    {
        NearestPlayer(_x[i], _y[i], out var playerDistance);
        // what they came out wearing: the weather of the moment they appeared
        _gear[i] ??= WeatherDress.At(_look[i], _environment.Rain, _environment.Overcast, _environment.Heat);
        var dt = context.Delta;
        // far away walkers who are just walking or standing think a few times a second
        if (playerDistance > FarThink && _mood[i] is Mood.Walk or Mood.Stand)
        {
            if ((context.Tick + i) % FarStride != 0) return;
            dt *= FarStride;
        }
        _speed[i] = 0;
        if (_role[i] == Role.Vignette)
        {
            // an onlooker who looked up turns back to what they came for
            var c = _vignette[i] - CrowdSpot(0);
            if (c >= 0 && _until[i] != 0 && context.Tick > _until[i])
            {
                Face(i, _crowdAt[c].X, _crowdAt[c].Y);
                _until[i] = 0;
            }
            return;
        }

        // somebody who is chased, hurt or filming is not on the way to a chair any more
        if (_mood[i] is not (Mood.Walk or Mood.Stand)) _chair[i] = null;
        switch (_mood[i])
        {
            case Mood.Walk:
                Walk(i, dt, playerDistance, context);
                break;
            case Mood.Flee:
                if (context.Tick > _until[i] && Sq(_x[i] - _threatX[i]) + Sq(_y[i] - _threatY[i]) > FleeSafeRadius * FleeSafeRadius) Calm(i);
                else Follow(i, FleeSpeed * Math.Max(0.7, Math.Min(1.1, _pace[i])), dt, context);
                break;
            case Mood.Stand:
                if (_role[i] is Role.Group or Role.Nightlife) break;
                if (context.Tick > _until[i]) Calm(i);
                break;
            case Mood.Cower:
                if (context.Tick > _until[i]) Flee(i, _threatX[i], _threatY[i], context);
                break;
            case Mood.Down:
                Slide(i, dt);
                if (context.Tick <= _until[i]) break;
                // no lasting loss: somebody else walks in later
                if (_dead[i]) Remove(i);
                else Flee(i, _threatX[i], _threatY[i], context);
                break;
            case Mood.Call:
                Face(i, _threatX[i], _threatY[i]);
                if (playerDistance < CallFleeReach) Flee(i, _x[i] * 2 - _threatX[i], _y[i] * 2 - _threatY[i], context);
                else if (context.Tick > _until[i]) FinishCall(i, context);
                break;
            default: // film, gawk, angry
                Face(i, _threatX[i], _threatY[i]);
                if (context.Tick > _until[i]) Calm(i);
                break;
        }

        if (playerDistance < 8 && _chair[i] is null && _mood[i] is Mood.Walk or Mood.Stand) NoticePlayers(i, context);
        if (_vehicleCount > 0 && _mood[i] is Mood.Walk or Mood.Stand or Mood.Gawk) Avoid(i, context);
    }

    private void Calm(int i)
    {
        _chair[i] = null;
        _mood[i] = _role[i] is Role.Group or Role.Nightlife ? Mood.Stand : Mood.Walk;
        _pose[i] = _mood[i] == Mood.Stand ? Pose.Talk : Pose.None;
        _pathLength[i] = 0;
        if (_edge[i] < 0) Rejoin(i);
    }

    private void Walk(int i, double dt, double playerDistance, SimContext context)
    {
        var environment = _environment;
        var speed = WalkSpeed * _pace[i] * Rhythm.PaceAt(environment.Hour, environment.Day) * (1 + 0.2 * Math.Clamp(environment.Wetness, 0, 1))
            * (1 - 0.2 * Math.Clamp(environment.Heat, 0, 1));
        _pose[i] = Pose.None;
        if (_chair[i] is not null)
        {
            ToChair(i, speed, dt, context);
            return;
        }
        if (_role[i] == Role.Companion)
        {
            var leader = _leader[i];
            if (leader < 0 || !_alive[leader] || _id[leader] != _leaderId[i])
            {
                _role[i] = Role.Walker;
                Rejoin(i);
            }
            else
            {
                double sin = Math.Sin(_heading[leader]), cos = Math.Cos(_heading[leader]);
                MoveTo(i, _x[leader] - sin * _side[i], _y[leader] + cos * _side[i], Math.Max(speed, _speed[leader]) * 1.5, dt);
                if (_speed[i] < 0.1) _heading[i] = _heading[leader];
                _edge[i] = _edge[leader];
                _along[i] = _along[leader];
                if (_mood[leader] == Mood.Stand) _pose[i] = Pose.Talk;
                return;
            }
        }

        if (environment.Rain > WeatherDress.Raining && (_gear[i]!.Value & Gear.Shelters) != 0)
        {
            speed = Math.Max(speed, ShelterSpeed * Math.Min(1.1, _pace[i]));
            if (ToCover(i, speed, ShelterReach, dt)) return;
        }
        // in the heat some stay a while in the shade of a tree on their way
        else if (environment.Heat > 0.4 && WeatherDress.Share(_look[i], 5) < 0.3 && context.Tick >= _shadeAt[i] && ToCover(i, speed, ShadeReach, dt))
        {
            if (_pose[i] == Pose.None) return;
            var stay = ShadeSeconds * (0.5 + context.Random.NextDouble());
            Stand(i, Pose.LookAround, stay, context);
            _shadeAt[i] = _until[i] + Ticks(ShadeAgain);
        }
        if (_sheltering[i])
        {
            _sheltering[i] = false;
            Rejoin(i);
        }

        if (context.Tick >= _stopAt[i])
        {
            _stopAt[i] = context.Tick + Ticks(RouteStopEvery * (0.4 + 1.2 * context.Random.NextDouble()));
            if (TakeSeat(i, context)) return;
            var roll = context.Random.Below(3);
            Stand(i, roll == 0 ? Pose.Phone : roll == 1 ? Pose.LookAround : Pose.Wait, 4 + context.Random.NextDouble() * 6, context);
            return;
        }
        // wait at the kerb for a green man, or for the barriers to go up
        if (Gate is { } gate && gate.MustWait(_x[i], _y[i], _x[i] + Math.Cos(_heading[i]) * KerbSight, _y[i] + Math.Sin(_heading[i]) * KerbSight))
        {
            _pose[i] = Pose.Wait;
            return;
        }
        Follow(i, speed, dt, context);
    }

    // straight to the tree or shelter and stay there; false when there is none near
    private bool ToCover(int i, double speed, double reach, double dt)
    {
        if (!_environment.Cover(_x[i], _y[i], reach, out var cx, out var cy)) return false;
        _sheltering[i] = true;
        // everybody a spot of their own under it
        var angle = WeatherDress.Share(_look[i], 6) * Math.Tau;
        cx += Math.Cos(angle) * 0.9;
        cy += Math.Sin(angle) * 0.9;
        if (Sq(cx - _x[i]) + Sq(cy - _y[i]) > 0.6 * 0.6) MoveTo(i, cx, cy, speed, dt);
        else _pose[i] = Pose.Wait;
        return true;
    }

    private void Stand(int i, Pose pose, double seconds, SimContext context)
    {
        _mood[i] = Mood.Stand;
        _pose[i] = pose;
        _speed[i] = 0;
        _until[i] = context.Tick + Ticks(seconds);
    }

    /// <summary>Walks along the route; plans a new one when there is none.</summary>
    private void Follow(int i, double speed, double dt, SimContext context)
    {
        if (_edge[i] < 0) return;
        _along[i] += speed * dt;
        while (_along[i] >= _net.Length(_edge[i]))
        {
            var rest = _along[i] - _net.Length(_edge[i]);
            var node = _net.To(_edge[i]);
            var next = _mood[i] == Mood.Flee ? Away(i, node) : NextOnRoute(i, node, context);
            if (next < 0)
            {
                _along[i] = _net.Length(_edge[i]);
                break;
            }
            (_edge[i], _along[i]) = (next, rest);
        }
        PlaceOnEdge(i, out var tx, out var ty, out _);
        MoveTo(i, tx + _pushX[i], ty + _pushY[i], speed * 1.6, dt);
        var decay = Math.Max(0, 1 - dt * 1.5);
        _pushX[i] *= decay;
        _pushY[i] *= decay;
    }

    private void PlaceOnEdge(int i, out double x, out double y, out double heading)
    {
        var e = _edge[i];
        var (a, b) = (_net.From(e), _net.To(e));
        double ux = (_net.X(b) - _net.X(a)) / _net.Length(e), uy = (_net.Y(b) - _net.Y(a)) / _net.Length(e);
        var side = _net.Side(e);
        var along = Math.Min(_along[i], _net.Length(e));
        x = _net.X(a) + ux * along - uy * side;
        y = _net.Y(a) + uy * along + ux * side;
        heading = Math.Atan2(uy, ux);
    }

    // eased, so that the change of side at a corner is a few steps and not a jump
    private void MoveTo(int i, double tx, double ty, double maxSpeed, double dt)
    {
        double dx = tx - _x[i], dy = ty - _y[i];
        var d = Math.Sqrt(dx * dx + dy * dy);
        if (d < 1e-4) return;
        var step = Math.Min(d, maxSpeed * dt + 0.01);
        _x[i] += dx / d * step;
        _y[i] += dy / d * step;
        _speed[i] = step / dt;
        // round posts, bins and trunks; where nothing of the world is read (far from every player) nothing is in the way
        if (Props is not null) Props.Push(ref _x[i], ref _y[i], double.NaN, 0.3, _speed[i], true);
        if (step > 0.005) _heading[i] = Math.Atan2(dy, dx);
    }

    private void Face(int i, double x, double y) => _heading[i] = Math.Atan2(y - _y[i], x - _x[i]);

    /// <summary>Puts a walker who left the route (group, companion) back on the nearest way.</summary>
    private void Rejoin(int i)
    {
        var node = _net.NearestNode(_x[i], _y[i], 48);
        if (node < 0) return;
        (_edge[i], _along[i], _pathLength[i]) = (_net.FirstEdge(node), 0, 0);
    }

    private int NextOnRoute(int i, int node, SimContext context)
    {
        if (_pathAt[i] < _pathLength[i])
        {
            var e = _path[i * MaxPath + _pathAt[i]];
            if (_net.From(e) == node)
            {
                _pathAt[i]++;
                return e;
            }
        }
        if (_goal[i] >= 0 && _pathLength[i] > 0 && node == _goal[i])
        {
            _pathLength[i] = 0;
            _goal[i] = -1;
            Arrive(i, context);
            return -1;
        }
        if (_plansLeft <= 0) return -1; // wait a tick at the corner
        _plansLeft--;
        // a long route comes in pieces: keep the goal until it is reached
        if (_goal[i] < 0 || _pathLength[i] < MaxPath) _goal[i] = ResidentGoal(i, node) is >= 0 and var own ? own : PickGoal(node, context);
        var found = _goal[i] < 0 ? 0 : _net.FindPath(node, _goal[i], _path.AsSpan(i * MaxPath, MaxPath));
        (_pathAt[i], _pathLength[i]) = (0, found);
        if (found > 0)
        {
            if (found < MaxPath) _goal[i] = _net.To(_path[i * MaxPath + found - 1]);
            _pathAt[i] = 1;
            return _path[i * MaxPath];
        }
        _goal[i] = -1;
        return _net.FirstEdge(node) < _net.EndEdge(node) ? _net.FirstEdge(node) + context.Random.Below(_net.EndEdge(node) - _net.FirstEdge(node)) : -1;
    }

    // about a third of the walkers goes somewhere close, so that arrivals are seen (dailyrhythm.js destRange)
    private int PickGoal(int node, SimContext context)
    {
        var random = context.Random;
        var near = random.NextDouble() < 0.3;
        for (var attempt = 0; attempt < 4; attempt++)
        {
            if (!_net.TryRandomPoint(_net.X(node), _net.Y(node), near ? 40 : 150, near ? 150 : 450, random, out var edge, out _)) continue;
            return _net.To(edge);
        }
        return -1;
    }

    /// <summary>What someone does at the end of a route (dailyrhythm.js arrivalPlan).</summary>
    private void Arrive(int i, SimContext context)
    {
        var random = context.Random;
        var kind = Rhythm.PickDestination(_environment.Hour, _environment.Day, random.NextDouble());
        var enter = kind switch
        {
            DestinationKind.Work or DestinationKind.School => 0.85,
            DestinationKind.Home => 0.8,
            DestinationKind.Shop => 0.65,
            DestinationKind.Station => 0.5,
            DestinationKind.Food => 0.4,
            DestinationKind.Nightlife => 0.25,
            _ => 0,
        };
        // going indoors only when nobody watches: there are no doors yet
        if (random.NextDouble() < enter && !InSight(_x[i], _y[i]) && _role[i] == Role.Walker)
        {
            NearestPlayer(_x[i], _y[i], out var d);
            if (d > 35)
            {
                Remove(i);
                return;
            }
        }
        if (kind is DestinationKind.Food or DestinationKind.Nightlife && _role[i] == Role.Walker && TakeChair(i, context)) return;
        var phone = random.NextDouble() < 0.4;
        var seconds = kind == DestinationKind.Stop ? 15 + random.NextDouble() * 25 : 4 + random.NextDouble() * 8;
        Stand(i, phone ? Pose.Phone : Pose.Wait, seconds, context);
    }

    /// <summary>The way out of a node that leads furthest from the threat.</summary>
    private int Away(int i, int node)
    {
        var best = -1;
        var bestD = -1.0;
        var back = _net.Twin(_edge[i]);
        for (var e = _net.FirstEdge(node); e < _net.EndEdge(node); e++)
        {
            var to = _net.To(e);
            var d = Sq(_net.X(to) - _threatX[i]) + Sq(_net.Y(to) - _threatY[i]);
            if (e == back) d *= 0.25;
            if (d > bestD) (best, bestD) = (e, d);
        }
        return best;
    }
}
