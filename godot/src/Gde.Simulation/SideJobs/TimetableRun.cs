using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Stads- and streekbus: stop at every halt, not too early, not too hard on the brakes. Pays only who is aboard.</summary>
public sealed class TimetableRun(SideJobDef def) : JobRun(def)
{
    public const double StopRadius = 9, StopSpeed = 0.8, Dwell = 2, EarlyOk = 12, MaxHold = 30, LateOk = 10, LateFail = 75, Cruise = 8.5, LegExtra = 12;
    /// <summary>The front door stands at the pole when the middle of the bus stopped this far past it (busstop.js).</summary>
    public const double DoorAhead = 3, DoorMargin = 2, DoorBonus = 4, HappeningChance = 0.35;
    private static readonly int[] MedalAt = [55, 75, 92];
    private static readonly string[] Happenings = ["tas", "ijsje", "fiets", "ventilator", "telefoon", "hond", "student", "dankjewel"];

    private int _next, _onTime, _early;
    private double _clock, _due, _comfort, _dwell, _hold, _lateMax, _hitWait;
    private int _bumps, _sinceHappening, _happened, _grades, _graded;

    public int Next => _next;
    public double Comfort => _comfort;
    /// <summary>The average verdict of the stops so far, 1 to 5; 0 before the first.</summary>
    public double Grade => _graded == 0 ? 0 : (double)_grades / _graded;

    /// <summary>The verdict of one stop (busservice.js halteOordeel): 1 to 5.</summary>
    public static int Verdict(double late, bool door)
    {
        var grade = late < -EarlyOk ? 2 : late > LateOk ? late > 40 ? 1 : 2 : Math.Abs(late) <= 4 ? 5 : 4;
        return door && grade < 5 ? grade + 1 : grade;
    }

    /// <summary>How far the front door is from the pole, for a bus at this place heading this way.</summary>
    public static double DoorError(WorldPos bus, double heading, WorldPos pole) =>
        Math.Abs((pole.X - bus.X) * Math.Cos(heading) + (pole.Y - bus.Y) * Math.Sin(heading) + DoorAhead);

    /// <summary>Points to a medal, 0 to 3: on time (55), content passengers (30) and a smooth ride (15).</summary>
    public static int Medal(double onTime, double comfort, int bumps)
    {
        var points = Math.Round(55 * onTime + 30 * comfort / 100 + 15 * Math.Max(0, 1 - bumps * 0.12));
        return MedalAt.Count(at => points >= at);
    }

    // multiplayer: the verdicts, the result and the happenings reach every member of the shift; the door is the leader's bus
    private void Arrive(RunContext c, NamedPoint stop, double late)
    {
        var heading = c.Sim.Find(c.Leader)?.Heading ?? 0;
        var door = DoorError(c.LeaderPosition, heading, new WorldPos(stop.X, stop.Y)) <= DoorMargin;
        if (door) _comfort = Math.Min(100, _comfort + DoorBonus);
        var grade = Verdict(late, door);
        _grades += grade;
        _graded++;
        var key = late < -EarlyOk ? "early" : late > LateOk ? grade == 1 ? "waylate" : "late" : door ? "door" : grade == 5 ? "neat" : "ontime";
        c.Say(new TextKey($"sidejobs.verdict.{key}"), of: new TextKey($"sidejobs.stop.{stop.Id}"));
    }

    // at most one per stop, never two stops in a row and never the same twice in a round (busvoorval.js)
    private void Happening(RunContext c)
    {
        if (++_sinceHappening < 2 || c.Random.NextDouble() >= HappeningChance) return;
        var free = Happenings.Length - System.Numerics.BitOperations.PopCount((uint)_happened);
        if (free == 0) return;
        var pick = (int)(c.Random.NextDouble() * free);
        for (var i = 0; i < Happenings.Length; i++)
        {
            if ((_happened & (1 << i)) != 0 || pick-- > 0) continue;
            _happened |= 1 << i;
            _sinceHappening = 0;
            c.Say(new TextKey($"sidejobs.happening.{Happenings[i]}"));
            return;
        }
    }

    private static NamedPoint[] Stops(RunContext c) => c.Data.Routes.BusStops;
    private NamedPoint Stop(RunContext c) => Stops(c)[_next % Stops(c).Length];

    private void Schedule(RunContext c)
    {
        var slack = Math.Max(1, 1.15 - 0.02 * Math.Min(c.Streak, 5) - 0.02 * (c.Level - 1));
        _due += (c.Data.Routes.BusLegs[(_next - 1) % Stops(c).Length] / Cruise + LegExtra) * slack;
    }

    protected override void Start(RunContext c)
    {
        (_next, _onTime, _early, _clock, _due, _comfort, _dwell, _hold, _lateMax, _hitWait) = (1, 0, 0, 0, 0, 100, 0, 0, 0, 0);
        (_bumps, _sinceHappening, _happened, _grades, _graded) = (0, 1, 0, 0, 0);
        Schedule(c);
    }

    protected override void Tick(RunContext c)
    {
        _clock += c.Delta;
        _hitWait -= c.Delta;
        if (_hitWait <= 0 && (c.Bump > 0 || c.Brake > 6))
        {
            _hitWait = 1.2;
            _bumps++;
            _comfort = Math.Max(0, _comfort - 12);
            c.Say(Texts.BusBump);
        }
        var stop = Stop(c);
        var at = new WorldPos(stop.X, stop.Y);
        var late = _clock - _due;
        if (_hold > 0)
        {
            _hold -= c.Delta;
            if (c.Speed > 1.5) { _early++; c.Say(Texts.BusEarly); Depart(c); }
            else if (_hold <= 0 || _due - _clock <= EarlyOk) Depart(c);
            return;
        }
        if (late > LateFail && _dwell <= 0) { Fail(Texts.BusLate); return; }
        var there = c.LeaderPosition.DistanceTo(at) < StopRadius && c.Speed < StopSpeed;
        if (_dwell <= 0)
        {
            if (!there) return;
            _dwell = Dwell;
            _lateMax = Math.Max(_lateMax, late);
            if (late <= LateOk) _onTime++;
            Arrive(c, stop, late);
            return;
        }
        if (c.Speed > 1.5) { _dwell = 0; _comfort = Math.Max(0, _comfort - 10); c.Say(Texts.BusDoors); return; }
        if ((_dwell -= c.Delta) > 0) return;
        var early = _due - _clock - EarlyOk;
        if (early > 1) _hold = Math.Min(early, MaxHold);
        else Depart(c);
    }

    private void Depart(RunContext c)
    {
        if (_due - _clock > EarlyOk) _clock = _due - EarlyOk;
        (_hold, _dwell) = (0, 0);
        _next++;
        var n = Stops(c).Length;
        if (_next <= n)
        {
            Schedule(c);
            Happening(c);
            return;
        }
        var clean = _onTime >= n && _lateMax <= LateOk && _early == 0;
        // the line service is paid for the planned time, less for late stops and a rough ride (game/js/lijnloon.js)
        var pay = Def.Id == "lijn" ? _due * 0.2 * (0.4 + 0.6 * _onTime / n) * (0.7 + 0.3 * _comfort / 100) : n * 11 + _onTime * 5;
        Complete(pay, (_comfort >= 80 ? 15 : _comfort >= 50 ? 5 : 0) + HelpTip, clean, clean ? Texts.BusClean : Texts.BusResult, value: _onTime,
            of: new TextKey($"sidejobs.medal.{Medal((double)_onTime / n, _comfort, _bumps)}"));
    }

    // the helper gets the travellers aboard at a halt with the doors open
    protected override bool CanHelp(RunContext c, PlayerId helper) => _dwell > 0.2 && HelperNear(c, helper, c.LeaderPosition);
    protected override void ApplyHelp(RunContext c, PlayerId helper) => _dwell = 0.2;

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        var n = Stops(c).Length;
        var stop = Stop(c);
        view.Goal = _hold > 0 ? Texts.BusHold : _dwell > 0 ? Texts.BusBoarding : Texts.BusNext;
        view.Prompt = new TextKey($"sidejobs.stop.{stop.Id}");
        view.Marker = new WorldPos(stop.X, stop.Y);
        for (var k = 1; k <= 2 && _next + k <= n; k++)
        {
            var s = Stops(c)[(_next + k) % n];
            view.Dots.Add(new SideJobMarker(new WorldPos(s.X, s.Y), new TextKey($"sidejobs.stop.{s.Id}")));
        }
        (view.Done, view.Total, view.Quality, view.Value) = (_next - 1, n, _comfort / 100, _hold > 0 ? _hold : _due - _clock);
    }
}
