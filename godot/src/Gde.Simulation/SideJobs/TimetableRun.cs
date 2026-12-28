using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Stads- and streekbus: stop at every halt, not too early, not too hard on the brakes. Pays only who is aboard.</summary>
public sealed class TimetableRun(SideJobDef def) : JobRun(def)
{
    public const double StopRadius = 9, StopSpeed = 0.8, Dwell = 2, EarlyOk = 12, MaxHold = 30, LateOk = 10, LateFail = 75, Cruise = 8.5, LegExtra = 12, SlamSpeed = 3;
    /// <summary>The front door stands at the pole when the middle of the bus stopped this far past it (busstop.js).</summary>
    public const double DoorAhead = 3, DoorMargin = 2, DoorBonus = 4, HappeningChance = 0.35;
    private static readonly int[] MedalAt = [55, 75, 92];
    private static readonly string[] Happenings = ["tas", "ijsje", "fiets", "ventilator", "telefoon", "hond", "student", "dankjewel"];

    private int _next, _onTime, _early;
    // at a halt: nobody gets on or off while the doors are shut
    private bool _atStop, _doors, _kneel, _asked;
    private double _clock, _due, _comfort, _dwell, _hold, _lateMax, _hitWait;
    private int _bumps, _sinceHappening, _happened, _grades, _graded, _judged;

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

    public bool Kneeling => _kneel;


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
        (_atStop, _doors, _kneel, _asked) = (false, false, false, false);
        (_bumps, _sinceHappening, _happened, _grades, _graded, _judged) = (0, 1, 0, 0, 0, 0);
        Schedule(c);
    }

    public bool DoorsOpen => _doors;

    /// <summary>
    /// The action button at a halt opens and shuts the doors, choice 1 lets the bus kneel (game/js/busbestuur.js).
    /// The first two of the shift drive it together (driver and helper); the others can only ask for the next halt.
    /// </summary>
    public override void Act(RunContext c, PlayerId player, int choice)
    {
        var role = c.Members.IndexOf(player);
        if (role > 1)
        {
            _asked = true;
            c.Say(Texts.BusStopAsked);
            return;
        }
        if (role < 0 || c.Speed >= StopSpeed) return;
        if (choice == 1)
        {
            _kneel = !_kneel;
            c.Say(_kneel ? Texts.BusKneel : Texts.BusRise);
        }
        else if (_atStop) _doors = !_doors;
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
        if (_kneel && c.Speed > 2) _kneel = false;
        // driving off with the doors open: they slam shut
        if (_doors && c.Speed > SlamSpeed)
        {
            _doors = false;
            _comfort = Math.Max(0, _comfort - 10);
            c.Say(Texts.BusDoors);
        }
        if (_hold > 0)
        {
            _hold -= c.Delta;
            if (c.Speed > 1.5) { _early++; c.Say(Texts.BusEarly); Depart(c); }
            else if (_hold <= 0 || _due - _clock <= EarlyOk) Depart(c);
            return;
        }
        if (late > LateFail && !_atStop) { Fail(Texts.BusLate); return; }
        if (!_atStop)
        {
            if (c.LeaderPosition.DistanceTo(at) >= StopRadius || c.Speed >= StopSpeed) return;
            (_atStop, _dwell) = (true, Dwell);
            c.Say(new TextKey($"sidejobs.stop.{stop.Id}"));
            // the verdict counts once per halt, also when the bus rolled off and came back
            if (_judged == _next) return;
            _judged = _next;
            Arrive(c, stop, late);
            return;
        }
        if (_dwell > 0)
        {
            // gone before everybody was aboard: the halt does not count yet
            if (c.Speed > 1.5) { _atStop = false; return; }
            if (!_doors || (_dwell -= c.Delta * (_kneel ? 1.5 : 1)) > 0) return;
            _lateMax = Math.Max(_lateMax, late);
            if (late <= LateOk) _onTime++;
        }
        if (_doors) return;
        var early = _due - _clock - EarlyOk;
        if (early > 1) { _atStop = false; _hold = Math.Min(early, MaxHold); }
        else Depart(c);
    }

    private void Depart(RunContext c)
    {
        if (_due - _clock > EarlyOk) _clock = _due - EarlyOk;
        (_hold, _dwell, _atStop, _asked) = (0, 0, false, false);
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
    protected override bool CanHelp(RunContext c, PlayerId helper) => _doors && _dwell > 0.2 && HelperNear(c, helper, c.LeaderPosition);
    protected override void ApplyHelp(RunContext c, PlayerId helper) => _dwell = 0.2;

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        var n = Stops(c).Length;
        var stop = Stop(c);
        view.Goal = _hold > 0 ? Texts.BusHold : !_atStop ? Texts.BusNext : _dwell <= 0 ? Texts.BusClose : _doors ? Texts.BusBoarding : Texts.BusOpen;
        view.Prompt = new TextKey($"sidejobs.stop.{stop.Id}");
        view.Marker = new WorldPos(stop.X, stop.Y);
        // the controls of the bus and who is aboard (busbestuurhud.js, coopbus.js), the same for every member
        view.Facts.Add(_doors ? Texts.BusDoorsOpen : Texts.BusDoorsShut);
        if (_kneel) view.Facts.Add(Texts.BusKneeling);
        if (_asked) view.Facts.Add(Texts.BusStopSign);
        if (c.Members.Count > 1) view.Facts.Add(c.Members.IndexOf(player) switch { 0 => Texts.BusRoleDriver, 1 => Texts.BusRoleHelper, _ => Texts.BusRoleRider });
        for (var k = 1; k <= 2 && _next + k <= n; k++)
        {
            var s = Stops(c)[(_next + k) % n];
            view.Dots.Add(new SideJobMarker(new WorldPos(s.X, s.Y), new TextKey($"sidejobs.stop.{s.Id}")));
        }
        (view.Done, view.Total, view.Quality, view.Value) = (_next - 1, n, _comfort / 100, _hold > 0 ? _hold : _due - _clock);
    }
}
