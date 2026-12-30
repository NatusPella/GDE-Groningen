using Gde.Core;

namespace Gde.Pedestrians;

public sealed partial class PedestrianSystem
{
    private const double WitnessRadius = 45;
    private const double WeatherCooldown = 75;
    private const double PoliceShotHeard = 35, CrowdHears = 70, CrowdLooksSeconds = 3.5;

    private PlayerId _callPlayer;
    private CrimeKind _callKind;
    private WorldPos _callWhere;
    private int _caller = -1;
    private long _callerId;

    private SkyKind _sky;
    private bool _skySeen;
    private long _weatherQuietUntil, _weatherAt;
    private LineGroup? _weatherLine;
    private long _greetGapUntil;

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case PedestrianDisturbance d:
                Disturb(d.Kind, d.Where, d.Radius, context);
                break;
            case PedestrianImpact hit:
                Impact(hit, context);
                break;
            // a police shot is heard like any other
            case Gde.Police.PoliceShotFired shot:
                Disturb(DisturbanceKind.Gunshot, shot.From, PoliceShotHeard, context);
                break;
            case CrimeCommitted crime:
                Crime(crime, context);
                break;
            case CrowdRequested crowd:
                GatherCrowd(crowd, context);
                break;
            case CrowdCheered cheered:
                CheerCrowd(cheered.Key, context);
                break;
            case CrowdDismissed gone:
                DismissCrowd(gone.Key);
                break;
        }
    }

    private void Disturb(DisturbanceKind kind, WorldPos where, double radius, SimContext context)
    {
        int screams = 0, filming = 0;
        for (var i = 0; i < _high; i++)
            if (_alive[i] && _mood[i] == Mood.Film)
                filming++;
        for (var i = 0; i < _high; i++)
        {
            if (!_alive[i] || _mood[i] is Mood.Down or Mood.Call) continue;
            var d = Math.Sqrt(Sq(_x[i] - where.X) + Sq(_y[i] - where.Y));
            var onlooker = _role[i] == Role.Vignette && _vignette[i] >= CrowdSpot(0);
            // the public of a game or a race looks up from further away and stays where it is (game/js/menigtopkijken.js)
            if (onlooker && kind is DisturbanceKind.Gunshot or DisturbanceKind.Explosion)
            {
                if (d > CrowdHears) continue;
                Face(i, where.X, where.Y);
                _until[i] = context.Tick + Ticks(CrowdLooksSeconds);
                continue;
            }
            if (d > radius) continue;
            var roll = context.Random.NextDouble();
            switch (kind)
            {
                case DisturbanceKind.Crash:
                    if (d < radius * 0.4 || roll < 0.35) Flee(i, where.X, where.Y, context);
                    else React(i, Mood.Gawk, Pose.None, where.X, where.Y, 2 + roll * 3, context);
                    break;
                case DisturbanceKind.Theft:
                    if (d >= 12 || roll >= 0.5) break;
                    React(i, Mood.Angry, Pose.Angry, where.X, where.Y, 2.2, context);
                    if (roll < 0.25) Say(i, LineGroup.Theft, context);
                    break;
                default:
                    if (roll < 0.2 && d > 10 && filming < 3)
                    {
                        filming++;
                        React(i, Mood.Film, Pose.Phone, where.X, where.Y, 6 + roll * 25, context);
                        if (filming == 1) Say(i, LineGroup.Film, context, 3);
                    }
                    else if (roll < 0.42 && d < 28)
                    {
                        React(i, Mood.Cower, Pose.Crouch, where.X, where.Y, 2.5 + context.Random.NextDouble() * 3.5, context);
                        if (screams++ < 2) Say(i, LineGroup.Scream, context, 2);
                    }
                    else
                    {
                        Flee(i, where.X, where.Y, context);
                        if (d < 30 && screams++ < 3) Say(i, LineGroup.Scream, context, 2);
                    }
                    break;
            }
        }
    }

    private void React(int i, Mood mood, Pose pose, double x, double y, double seconds, SimContext context)
    {
        Leave(i);
        (_mood[i], _pose[i], _threatX[i], _threatY[i]) = (mood, pose, x, y);
        _until[i] = context.Tick + Ticks(seconds);
        _speed[i] = 0;
    }

    /// <summary>Breaks a walker out of a vignette, group or pair.</summary>
    private void Leave(int i)
    {
        if (_role[i] == Role.Walker) return;
        _role[i] = Role.Walker;
        _vignette[i] = -1;
        _leader[i] = -1;
        if (_edge[i] < 0 || Sq(_net.X(_net.From(_edge[i])) - _x[i]) + Sq(_net.Y(_net.From(_edge[i])) - _y[i]) > 400) Rejoin(i);
    }

    private void Flee(int i, double x, double y, SimContext context)
    {
        Leave(i);
        (_mood[i], _pose[i], _threatX[i], _threatY[i]) = (Mood.Flee, Pose.None, x, y);
        _until[i] = context.Tick + Ticks(6 + context.Random.NextDouble() * 4);
        _pathLength[i] = 0;
        _goal[i] = -1;
        if (_edge[i] < 0) Rejoin(i);
        if (_edge[i] < 0) return;
        // turn around when the current way leads towards the trouble
        var e = _edge[i];
        double ax = _net.X(_net.From(e)), ay = _net.Y(_net.From(e)), bx = _net.X(_net.To(e)), by = _net.Y(_net.To(e));
        if (_net.Twin(e) >= 0 && Sq(bx - x) + Sq(by - y) < Sq(ax - x) + Sq(ay - y))
            (_edge[i], _along[i]) = (_net.Twin(e), Math.Max(0, _net.Length(e) - _along[i]));
    }

    /// <summary>
    /// Somebody who got out of a vehicle in a hurry: a walker at that spot with the look they had inside, running from
    /// the threat. False when the street is full.
    /// </summary>
    public bool Bail(double x, double y, double heading, int look, WorldPos threat, SimContext context)
    {
        var i = Allocate();
        if (i < 0) return false;
        Dress(i, AgeGroup.Adult, Role.Walker, x, y, context);
        (_look[i], _x[i], _y[i], _heading[i]) = (look, x, y, heading);
        Flee(i, threat.X, threat.Y, context);
        return true;
    }

    private void Impact(PedestrianImpact hit, SimContext context)
    {
        var i = Find(hit.Target);
        if (i < 0 || _mood[i] == Mood.Down) return;
        if (hit.Speed < 4)
        {
            Flee(i, hit.From.X, hit.From.Y, context);
            Say(i, LineGroup.Hurt, context);
            return;
        }
        React(i, Mood.Down, Pose.Down, hit.From.X, hit.From.Y, 4 + Math.Min(12, hit.Speed * 0.6), context);
        Disturb(DisturbanceKind.Crash, new WorldPos(_x[i], _y[i]), 14, context);
    }

    private void Crime(CrimeCommitted crime, SimContext context)
    {
        var kind = crime.Kind switch
        {
            CrimeKind.Assault => DisturbanceKind.Assault,
            CrimeKind.Collision => DisturbanceKind.Crash,
            CrimeKind.Speeding => (DisturbanceKind?)null,
            _ => DisturbanceKind.Theft,
        };
        if (kind is null) return;
        Disturb(kind.Value, crime.Where, kind == DisturbanceKind.Theft ? 12 : 25, context);
        // bumping into a lamp post or a parked car startles people, but nobody phones it in (pedestrians.js: crime false)
        if (crime.Kind == CrimeKind.Collision) return;
        if (_caller >= 0 && _alive[_caller] && _id[_caller] == _callerId && _mood[_caller] == Mood.Call) return;

        var best = -1;
        var bestD = WitnessRadius * WitnessRadius;
        for (var i = 0; i < _high; i++)
        {
            if (!_alive[i] || _mood[i] is Mood.Down or Mood.Flee or Mood.Cower) continue;
            var d = Sq(_x[i] - crime.Where.X) + Sq(_y[i] - crime.Where.Y);
            if (d < bestD) (best, bestD) = (i, d);
        }
        if (best < 0) return;
        React(best, Mood.Call, Pose.Call, crime.Where.X, crime.Where.Y, 7 + context.Random.NextDouble() * 4, context);
        (_caller, _callerId, _callPlayer, _callKind, _callWhere) = (best, _id[best], crime.Player, crime.Kind, crime.Where);
    }

    private void FinishCall(int i, SimContext context)
    {
        if (i == _caller && _id[i] == _callerId)
        {
            context.Publish(new WitnessReported(_callPlayer, _callKind, _callWhere));
            _caller = -1;
        }
        Calm(i);
    }

    // bumping, rushing past and greeting (pedestrians.js checkBump, pedgreet.js)
    private void NoticePlayers(int i, SimContext context)
    {
        var p = NearestPlayer(_x[i], _y[i], out var d);
        if (p < 0 || context.Tick < _bumpAt[i]) return;
        if (d < 0.8)
        {
            _bumpAt[i] = context.Tick + Ticks(6);
            if (_ps[p] >= ShoveSpeed)
            {
                Deed(new PlayerId(_pid[p]), -1, context);
                _bumpAt[i] = context.Tick + Ticks(8);
            }
            if (context.Random.NextDouble() < 0.35) return;
            Say(i, LineGroup.Bump, context);
            React(i, Mood.Angry, Pose.Angry, _px[p], _py[p], 1.6, context);
        }
        else if (d < 1.75 && _ps[p] >= 5.5)
        {
            _bumpAt[i] = context.Tick + Ticks(14);
            if (context.Random.NextDouble() < 0.6) Say(i, LineGroup.SprintPass, context, 2);
        }
        else if (d is >= 2.2 and <= 7 && _ps[p] <= 4.5 && context.Tick >= _greetGapUntil && context.Tick >= _greetAt[i] && (context.Tick + i) % 15 == 0)
        {
            var id = new PlayerId(_pid[p]);
            var weight = Acquaintances.GreetWeight(StandingOf(i, id)) * (_environment.Wanted(id) ? 0.6 : 1);
            if (context.Random.NextDouble() >= 0.16 * weight) return;
            _greetGapUntil = context.Tick + Ticks(7);
            _greetAt[i] = context.Tick + Ticks(90);
            Face(i, _px[p], _py[p]);
            if (_mood[i] == Mood.Stand) _pose[i] = Pose.Wave;
            else Stand(i, Pose.Wave, 1.2, context);
            if (GreetAsGroup(i, id, context) is { } called)
            {
                if (_resident[i] >= 0) _known!.Note(id, Meeting(_resident[i]), _environment.Day);
                Say(i, called, context, ResidentLineSeconds);
            }
            else if (context.Find(id) is { } player && !_environment.Wanted(id) && GreetAsResident(i, player, context, false)) { }
            else if (context.Random.NextDouble() < 0.45) Say(i, LineGroup.Greet, context, 2.2);
        }
    }

    private const double HornReach = 16, HornCone = 0.35, HornCooldown = 8;
    private long _hornGapUntil;

    // stepping aside for vehicles, horns and near misses (hornreact.js, trafficreact.js)
    private void Avoid(int i, SimContext context)
    {
        for (var v = 0; v < _vehicleCount; v++)
        {
            ref readonly var car = ref _vehicles[v];
            double dx = _x[i] - car.X, dy = _y[i] - car.Y;
            if (Math.Abs(dx) > 30 || Math.Abs(dy) > 30) continue;
            double fx = Math.Cos(car.Heading), fy = Math.Sin(car.Heading);
            double ahead = dx * fx + dy * fy, lateral = dy * fx - dx * fy;
            var speed = Math.Abs(car.Speed);
            var side = lateral >= 0 ? 1 : -1;
            var inPath = ahead > 0 && ahead < car.HalfLength + 2.5 + speed * 1.1 && Math.Abs(lateral) < car.HalfWidth + 1.2;
            if (car.OffRoad && speed > 2.5 && inPath)
            {
                if (context.Random.NextDouble() < 0.25) Say(i, LineGroup.Sidewalk, context, 2);
                Flee(i, car.X, car.Y, context);
                return;
            }
            if (inPath && (speed > 0.3 || car.Horn))
            {
                double sx = -fy * side, sy = fx * side, step = 3.2 * context.Delta;
                _pushX[i] = Math.Clamp(_pushX[i] + sx * step, -2.5, 2.5);
                _pushY[i] = Math.Clamp(_pushY[i] + sy * step, -2.5, 2.5);
                _x[i] += sx * step;
                _y[i] += sy * step;
                if (car.Horn && context.Tick >= _bumpAt[i])
                {
                    _bumpAt[i] = context.Tick + Ticks(6);
                    Say(i, LineGroup.Horn, context, 2.2);
                }
                return;
            }
            // further ahead in a narrow cone somebody looks round and grumbles back (pedhorn.js)
            if (car.Horn && ahead >= 3 && context.Tick >= _bumpAt[i] && context.Tick >= _hornGapUntil && _mood[i] == Mood.Walk)
            {
                var distance = Math.Sqrt(dx * dx + dy * dy);
                if (distance <= HornReach && Math.Abs(lateral) / distance <= HornCone)
                {
                    _bumpAt[i] = context.Tick + Ticks(HornCooldown);
                    if (context.Random.NextDouble() < 0.55)
                    {
                        _hornGapUntil = context.Tick + Ticks(2.5);
                        React(i, Mood.Angry, Pose.Angry, car.X, car.Y, 1.6, context);
                        Say(i, LineGroup.Horn, context, 2.2);
                        return;
                    }
                }
            }
            if (speed > 9 && Math.Abs(ahead) <= car.HalfLength + 1 && Math.Abs(lateral) > car.HalfWidth + 0.25 && Math.Abs(lateral) <= car.HalfWidth + 1.6 && context.Tick >= _bumpAt[i])
            {
                _bumpAt[i] = context.Tick + Ticks(6);
                if (context.Random.NextDouble() < 0.6) Say(i, LineGroup.Car, context);
                React(i, Mood.Gawk, Pose.Angry, car.X, car.Y, 2, context);
                return;
            }
        }
    }

    // a walker or two remarks on a change in the weather, a few seconds after it (weatherreaction.js)
    private void ReadWeather(SimContext context)
    {
        var sky = _environment.Sky;
        if (!_skySeen) (_sky, _skySeen) = (sky, true);
        if (sky != _sky)
        {
            var h = Rhythm.Normalise(_environment.Hour);
            LineGroup? line = sky switch
            {
                SkyKind.Rain when _sky != SkyKind.Thunder => LineGroup.Rain,
                SkyKind.Thunder => LineGroup.Thunder,
                SkyKind.Fog => LineGroup.Fog,
                SkyKind.Clear when _sky is SkyKind.Rain or SkyKind.Thunder or SkyKind.Fog && h is >= 8 and < 20 => LineGroup.Clearing,
                _ => null,
            };
            _sky = sky;
            _weatherLine = context.Tick >= _weatherQuietUntil ? line : null;
            _weatherAt = context.Tick + Ticks(3 + context.Random.NextDouble() * 5);
        }
        if (_weatherLine is not { } group || context.Tick < _weatherAt) return;
        var said = 0;
        for (var i = 0; i < _high && said < 2; i++)
        {
            if (!_alive[i] || _mood[i] is not (Mood.Walk or Mood.Stand)) continue;
            NearestPlayer(_x[i], _y[i], out var d);
            if (d > 16) continue;
            Say(i, group, context, 3 + said++);
        }
        if (said == 0) _weatherAt = context.Tick + Ticks(2);
        else (_weatherLine, _weatherQuietUntil) = (null, context.Tick + Ticks(WeatherCooldown));
    }
}
