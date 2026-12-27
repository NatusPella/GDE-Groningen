using Gde.Core;

namespace Gde.SideJobs;

/// <summary>
/// A round of legs: drive, sail or walk to a point, sometimes stand still there, while a quality meter wears down.
/// Covers most rides, boats and errands; the numbers are in jobs.json.
/// </summary>
public class RideRun(SideJobDef def) : JobRun(def)
{
    protected readonly record struct Leg(StageDef Stage, WorldPos Target);

    private readonly List<Leg> _legs = [];
    private int _at, _missed;
    private double _quality, _dwell, _window, _metres, _overtime;

    protected RideDef Ride => Def.Ride!;
    protected IReadOnlyList<Leg> Legs => _legs;
    /// <summary>The leg at hand; equal to the number of legs once the round is done.</summary>
    protected int At => _at;
    protected double Dwell { get => _dwell; set => _dwell = value; }
    /// <summary>Metres of the legs after the first.</summary>
    protected double Metres => _metres;
    public double Quality { get => _quality; protected set => _quality = value; }
    public WorldPos? Target => _at < _legs.Count ? _legs[_at].Target : null;

    protected override void Start(RunContext c)
    {
        _legs.Clear();
        (_at, _missed, _quality, _dwell, _metres, _overtime) = (0, 0, 100, 0, 0, 0);
        var from = c.Round == 0 ? Def.Start : c.LeaderPosition;
        var path = 0.0;
        foreach (var s in Ride.Stages)
        {
            var count = CountOf(c, s);
            for (var i = 0; i < count; i++)
            {
                var target = s.Start ? Def.Start
                    : s.At is { } at ? new WorldPos(at[0], at[1])
                    : c.World.StreetPoint(from, s.Dist![0], s.Dist[1], c.Random);
                path += from.DistanceTo(target);
                if (_legs.Count > 0) _metres += from.DistanceTo(target);
                _legs.Add(new Leg(s, target));
                from = target;
            }
        }
        _window = WindowOf(c, _legs[0].Stage);
        TimeLeft = Clock(c, path);
    }

    protected virtual int CountOf(RunContext c, StageDef s) => s.Count + (int)Math.Round(c.LevelPart * s.PerLevel);

    /// <summary>The time limit of a round, null without one.</summary>
    protected virtual double? Clock(RunContext c, double path) =>
        Ride.Time > 0 || Ride.TimePerStage > 0 || Ride.TimeSpeed > 0
            ? Ride.Time - Ride.TimePerLevel * c.LevelPart + Ride.TimePerStage * _legs.Count + (Ride.TimeSpeed > 0 ? path / Ride.TimeSpeed : 0)
            : null;

    private static double WindowOf(RunContext c, StageDef s) => s.Window - s.WindowPerLevel * c.LevelPart;

    protected override void Tick(RunContext c)
    {
        Wear(c);
        if (Outcome is not null) return;
        var leg = _legs[_at];
        var s = leg.Stage;
        var there = c.Near(leg.Target, s.Radius) && (s.Stop <= 0 || c.Speed <= s.Stop) && May(c);
        if (s.Window > 0 && _dwell == 0)
        {
            _window -= c.Delta;
            if (_window <= 0 && !there)
            {
                c.Say(Texts.SpotMissed);
                if (++_missed >= 2) Fail(Texts.TooManyMissed);
                else Next(c);
                return;
            }
        }
        if (!there) { _dwell = 0; return; }
        _dwell += c.Delta;
        if (_dwell + 1e-9 < s.Seconds) return;
        c.Say(Texts.StageDone, _at + 1);
        // a fresh cooling element at every door
        _quality = Math.Min(100, _quality + (Ride.Wear?.Refill ?? 0));
        Arrived(c, _at);
        Next(c);
    }

    /// <summary>Extra condition for standing at a leg.</summary>
    protected virtual bool May(RunContext c) => true;
    protected virtual void Arrived(RunContext c, int leg) { }

    protected virtual void Wear(RunContext c)
    {
        if (Ride.Wear is not { } w) return;
        var limit = w.Limit - w.LimitPerLevel * c.LevelPart;
        if (w.ComplaintSeconds > 0)
        {
            // only speeding counts: three complaints and the round is off
            _overtime = limit > 0 && c.Speed > limit ? _overtime + c.Delta : Math.Max(0, _overtime - c.Delta);
            if (_overtime >= w.ComplaintSeconds) { _overtime = 0; _quality -= 100.0 / 3; }
        }
        else if (w.Limit > 0 && c.Speed > limit) _quality -= w.PerSecondFast * c.Delta;
        if (w.Brake > 0 && c.Brake > w.Brake) _quality -= w.PerBrake * c.Delta;
        if (w.Turn > 0 && c.Turn > w.Turn) _quality -= w.PerTurn * c.Delta;
        _quality -= w.PerBump * c.Bump + w.PerSecond * c.Delta;
        _quality = Math.Max(0, _quality);
        if (_quality <= w.FailAt + 1e-9) Fail(Texts.Ruined);
    }

    private void Next(RunContext c)
    {
        _dwell = 0;
        if (++_at < _legs.Count) { _window = WindowOf(c, _legs[_at].Stage); return; }
        Finished(c);
    }

    protected int HelperTip => HelpTip;

    protected virtual void Finished(RunContext c)
    {
        var p = Ride.Pay;
        var done = _legs.Count - _missed;
        var q = _quality / 100;
        var timeShare = TimeLeft is { } t && TimeBudget > 0 ? Math.Clamp(t / TimeBudget, 0, 1) : 0;
        var pay = p.Base + p.PerStage * done + p.PerQuality * q + p.PerMetre * _metres + p.PerTimeLeft * timeShare;
        if (p.QualityFactor > 0) pay *= 1 - p.QualityFactor + p.QualityFactor * q;
        var tip = 0.0;
        foreach (var tier in p.Tips ?? [])
            if (_quality > tier.Above) { tip = tier.Tip; break; }
        if (_missed > 0) tip = 0;
        tip += p.TipPerQuality * q + (TimeLeft is { } left && left > 20 ? p.TipPerTimeLeft * left : 0) + HelpTip;
        var flawless = _missed == 0 && _quality > p.FlawlessAt;
        Complete(pay, tip, flawless, flawless ? Texts.DoneClean : Texts.Done);
    }

    /// <summary>The quality meter on screen, null when the ride has none.</summary>
    protected virtual double? Shown => Ride.Wear is null ? null : _quality / 100;

    // the helper speeds up the stop at hand, or steadies the load
    protected override bool CanHelp(RunContext c, PlayerId helper) => Target is { } t && c.Speed <= 1.5 && HelperNear(c, helper, t);

    protected override void ApplyHelp(RunContext c, PlayerId helper)
    {
        var s = _legs[_at].Stage;
        _dwell += s.Seconds / 2;
        _quality = Math.Min(100, _quality + 5);
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        (view.Done, view.Total, view.Quality) = (_at, _legs.Count, Shown);
        if (_at >= _legs.Count) return;
        var leg = _legs[_at];
        view.Goal = new TextKey(leg.Stage.Label);
        view.Marker = leg.Target;
        // a bus takes people along, the other rides take goods
        var load = Def.Vehicle is "stadsbus" or "midibus" ? SideJobLoad.Person : Def.Vehicle is "bakwagen" or "tankwagen" or "klusbus" or "bezorgbus" or "pakezel" or "bakfiets" or "transportfiets" or "fatbike" ? SideJobLoad.Crates : SideJobLoad.None;
        (view.AtMarker, view.Aboard) = (load, _at > 0 ? load : SideJobLoad.None);
        for (var i = _at + 1; i < _legs.Count && view.Dots.Count < 5; i++) view.Dots.Add(new SideJobMarker(_legs[i].Target, new TextKey(_legs[i].Stage.Label)));
    }
}
