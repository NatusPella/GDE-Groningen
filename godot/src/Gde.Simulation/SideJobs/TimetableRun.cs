using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Stads- and streekbus: stop at every halt, not too early, not too hard on the brakes. Pays only who is aboard.</summary>
public sealed class TimetableRun(SideJobDef def) : JobRun(def)
{
    public const double StopRadius = 9, StopSpeed = 0.8, Dwell = 2, EarlyOk = 12, MaxHold = 30, LateOk = 10, LateFail = 75, Cruise = 8.5, LegExtra = 12, SlamSpeed = 3;

    private int _next, _onTime, _early;
    // at a halt: nobody gets on or off while the doors are shut
    private bool _atStop, _doors, _kneel;
    private double _clock, _due, _comfort, _dwell, _hold, _lateMax, _hitWait;

    public int Next => _next;
    public double Comfort => _comfort;
    public bool Doors => _doors;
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
        (_atStop, _doors, _kneel) = (false, false, false);
        Schedule(c);
    }

    /// <summary>
    /// The action button at a halt opens and shuts the doors, choice 1 lets the bus kneel (game/js/busbestuur.js).
    /// The first two of the shift drive it together (driver and helper); the others can only ask for the next halt.
    /// </summary>
    public override void Act(RunContext c, PlayerId player, int choice)
    {
        var role = c.Members.IndexOf(player);
        if (role > 1)
        {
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
        (_hold, _dwell, _atStop) = (0, 0, false);
        _next++;
        var n = Stops(c).Length;
        if (_next <= n) { Schedule(c); return; }
        var clean = _onTime >= n && _lateMax <= LateOk && _early == 0;
        // the line service is paid for the planned time, less for late stops and a rough ride (game/js/lijnloon.js)
        var pay = Def.Id == "lijn" ? _due * 0.2 * (0.4 + 0.6 * _onTime / n) * (0.7 + 0.3 * _comfort / 100) : n * 11 + _onTime * 5;
        Complete(pay, (_comfort >= 80 ? 15 : _comfort >= 50 ? 5 : 0) + HelpTip, clean, clean ? Texts.BusClean : Texts.Done);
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
        for (var k = 1; k <= 2 && _next + k <= n; k++)
        {
            var s = Stops(c)[(_next + k) % n];
            view.Dots.Add(new SideJobMarker(new WorldPos(s.X, s.Y), new TextKey($"sidejobs.stop.{s.Id}")));
        }
        (view.Done, view.Total, view.Quality, view.Value) = (_next - 1, n, _comfort / 100, _hold > 0 ? _hold : _due - _clock);
    }
}
