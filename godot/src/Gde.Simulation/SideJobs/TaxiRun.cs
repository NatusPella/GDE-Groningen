using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Grunn Taxi: fetch a customer, stop next to them, bring them whole (and on time) to their address.</summary>
public sealed class TaxiRun(SideJobDef def) : JobRun(def)
{
    public const double PickupRadius = 8, StopSpeed = 1.5, DropRadius = 8;

    private Fare _fare = null!;
    private WorldPos _from, _to;
    private bool _riding, _vomited;
    private double _comfort, _boarding, _distance, _hitWait;

    public Fare Fare => _fare;
    public double Comfort => _comfort;
    public bool Riding => _riding;
    public WorldPos From => _from;
    public WorldPos To => _to;

    protected override void Start(RunContext c)
    {
        var fares = c.Data.Routes.Fares;
        var here = c.Round == 0 ? Def.Start : c.LeaderPosition;
        // one of the three nearest customers, never the same one twice in a row
        var ordered = fares.Where(f => f != _fare).OrderBy(f => Point(c, f.From).DistanceTo(here)).Take(3).ToArray();
        _fare = ordered[c.Random.Below(ordered.Length)];
        _from = Point(c, _fare.From);
        _to = Point(c, _fare.To[c.Random.Below(_fare.To.Length)]);
        (_riding, _vomited, _comfort, _boarding, _hitWait) = (false, false, 100, 0, 0);
        _distance = _from.DistanceTo(_to);
    }

    private static WorldPos Point(RunContext c, string id)
    {
        var p = c.Data.Place(id);
        return new WorldPos(p.X, p.Y);
    }

    /// <summary>Seconds for the ride: a careful customer gets a slower clock, a streak a tighter one.</summary>
    public static double RideTime(Fare fare, double distance, int streak, int level)
    {
        var speed = fare.Careful ? 9.0 : fare.Rush ? 12.0 : 10.0;
        var tight = (1 - 0.03 * Math.Min(streak, 8)) * (1 - 0.02 * (level - 1));
        return (distance * 1.4 / speed + 30) * Math.Max(0.7, tight);
    }

    protected override void Tick(RunContext c)
    {
        _hitWait -= c.Delta;
        if (!_riding)
        {
            if (!c.Near(_from, PickupRadius) || c.Speed >= StopSpeed) { _boarding = 0; return; }
            if ((_boarding += c.Delta) < 1.5) return;
            _riding = true;
            TimeLeft = RideTime(_fare, _distance, c.Streak, c.Level);
            c.Say(new TextKey($"sidejobs.fare.{_fare.Id}.board"));
            return;
        }
        if (_hitWait <= 0 && (c.Bump > 0 || c.Brake > 8))
        {
            _hitWait = 1;
            _comfort = Math.Max(0, _comfort - (_fare.Careful ? 25 : 14));
            c.Say(Texts.TaxiBump);
        }
        var limit = _fare.Careful ? 14 : _fare.Rush ? 30 : 22;
        if (c.Speed > limit) _comfort = Math.Max(0, _comfort - (_fare.Careful ? 10 : 6) * c.Delta);
        if (_fare.Drunk && !_vomited && _comfort < 35) { _vomited = true; c.Say(Texts.TaxiSick); c.Sim.Publish(new Gde.Progress.AchievementEarned(c.Leader, "sj_kots")); }
        if (!c.Near(_to, DropRadius) || c.Speed >= StopSpeed) return;
        var tip = _comfort >= 80 ? 8 + c.Random.NextDouble() * 6 : _comfort >= 60 ? 4 + c.Random.NextDouble() * 4 : _comfort >= 40 ? 1 + c.Random.NextDouble() * 3 : 0;
        var pay = Math.Max(5, 12 + _distance / 35 + (_fare.Rush ? 10 : 0) - (_vomited ? 25 : 0));
        c.Say(new TextKey($"sidejobs.fare.{_fare.Id}.done"));
        Complete(pay, tip + HelpTip, _comfort >= 80, _comfort >= 80 ? Texts.TaxiHappy : _comfort < 40 ? Texts.TaxiPale : Texts.Done);
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Goal = _riding ? Texts.TaxiDrop : Texts.TaxiPickup;
        view.Marker = _riding ? _to : _from;
        (view.AtMarker, view.Aboard) = _riding ? (SideJobLoad.None, SideJobLoad.Person) : (SideJobLoad.Person, SideJobLoad.None);
        (view.Done, view.Total, view.Quality) = (_riding ? 1 : 0, 2, _riding ? _comfort / 100 : null);
        view.Prompt = new TextKey($"sidejobs.fare.{_fare.Id}.who");
    }
}
