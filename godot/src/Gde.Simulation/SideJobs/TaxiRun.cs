using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Grunn Taxi: fetch a customer, stop next to them, bring them whole (and on time) to their address.</summary>
public sealed class TaxiRun(SideJobDef def) : JobRun(def)
{
    public const double PickupRadius = 8, StopSpeed = 1.5, DropRadius = 8, ReturnChance = 0.3;
    public const int Offers = 3, Regulars = 3;

    /// <summary>A ride over quiet streets pays a little more (game/js/taximijlpalen.js).</summary>
    public const double ShortcutMetres = 400, ShortcutShare = 0.6, ShortcutBonus = 4;

    private double _mainMetres, _quietMetres;
    private Fare _fare = null!;
    private WorldPos _from, _to;
    private bool _riding, _vomited;
    private double _comfort, _boarding, _distance, _hitWait;
    // the offer of the dispatcher and the customers who were happy, both of this shift
    private readonly Fare[] _offer = new Fare[Offers];
    private readonly List<Fare> _regulars = [];
    private int _offered, _choice;
    private Fare? _returning;

    public Fare Fare => _fare;
    public double Comfort => _comfort;
    public bool Riding => _riding;
    public WorldPos From => _from;
    public WorldPos To => _to;

    /// <summary>The customers on offer; the first is the returning one or the nearest.</summary>
    public int OfferCount => _offered;
    public bool Returning => _returning is not null && _fare == _returning;

    protected override void Start(RunContext c)
    {
        var here = c.Round == 0 ? Def.Start : c.LeaderPosition;
        var last = _fare;
        _returning = null;
        if (_regulars.Count > 0 && c.Random.NextDouble() < ReturnChance)
        {
            var pick = _regulars[c.Random.Below(_regulars.Count)];
            if (pick != last) _returning = pick;
        }
        _offered = 0;
        if (_returning is not null) _offer[_offered++] = _returning;
        foreach (var f in c.Data.Routes.Fares.Where(f => f != last && f != _returning).OrderBy(f => Point(c, f.From).DistanceTo(here)))
        {
            if (_offered == Offers) break;
            _offer[_offered++] = f;
        }
        _choice = 0;
        Take(c, _offer[0]);
    }

    private void Take(RunContext c, Fare fare)
    {
        _fare = fare;
        _from = Point(c, fare.From);
        _to = Point(c, fare.To[c.Random.Below(fare.To.Length)]);
        (_riding, _vomited, _comfort, _boarding, _hitWait) = (false, false, 100, 0, 0);
        (_mainMetres, _quietMetres) = (0, 0);
        _distance = _from.DistanceTo(_to);
    }

    /// <summary>Another customer from the offer, while on the way to the pickup.</summary>
    public override void Adjust(RunContext c, PlayerId player, int direction)
    {
        if (_riding || Outcome is not null || player != c.Leader || _offered < 2) return;
        _choice = (_choice + (direction < 0 ? _offered - 1 : 1)) % _offered;
        Take(c, _offer[_choice]);
    }

    private static WorldPos Point(RunContext c, string id)
    {
        var p = c.Data.Place(id);
        return new WorldPos(p.X, p.Y);
    }

    /// <summary>Seconds for the ride: a careful customer gets a slower clock, a streak a tighter one (game/js/taxistatus.js).</summary>
    public static double RideTime(Fare fare, double distance, int streak, int level)
    {
        var speed = fare.Rush ? 14.0 : fare.Careful ? 7.5 : 11.0;
        var tight = (1 - 0.03 * Math.Min(streak, 8)) * (1 - 0.03 * (Math.Max(1, level) - 1));
        return Math.Max(35, (distance * 1.45 / speed + (fare.Rush ? 10 : 28)) * tight);
    }

    private void Remember(Fare fare, double comfort)
    {
        _regulars.Remove(fare);
        if (comfort >= 80) _regulars.Add(fare);
        if (_regulars.Count > Regulars) _regulars.RemoveAt(0);
    }

    public static double Shortcut(double main, double quiet) =>
        main + quiet >= ShortcutMetres && quiet / (main + quiet) >= ShortcutShare ? ShortcutBonus : 0;

    /// <summary>A shiny car of your own: up to 80 percent more tip, and always a few euros (tuningpurpose.js).</summary>
    public static double ShowroomTip(double tip, double flash)
    {
        flash = Math.Clamp(flash, 0, 1);
        return flash <= 0 ? tip : Math.Round(tip * (1 + 0.8 * flash) + 10 * flash);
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
        var metres = c.Speed * c.Delta;
        if (c.World.MajorRoad(c.LeaderPosition.X, c.LeaderPosition.Y)) _mainMetres += metres;
        else _quietMetres += metres;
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
        var tip = _comfort >= 80 ? 8 + c.Random.NextDouble() * 8 : _comfort >= 50 ? 2 + c.Random.NextDouble() * 4 : 0;
        Remember(_fare, _comfort);
        tip = ShowroomTip(tip, c.World.Showroom(c.Leader));
        var pay = Math.Max(5, 12 + _distance / 35 + (_fare.Rush ? 10 : 0) - (_vomited ? 25 : 0));
        c.Say(new TextKey($"sidejobs.fare.{_fare.Id}.done"));
        var bonus = Shortcut(_mainMetres, _quietMetres);
        if (bonus > 0) c.Say(Texts.TaxiShortcut);
        pay += bonus;
        Complete(pay, tip + HelpTip, _comfort >= 80 && !_vomited, _comfort >= 80 ? Texts.TaxiHappy : _comfort < 40 ? Texts.TaxiPale : Texts.Done);
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Goal = _riding ? Texts.TaxiDrop : Texts.TaxiPickup;
        view.Marker = _riding ? _to : _from;
        (view.AtMarker, view.Aboard) = _riding ? (SideJobLoad.None, SideJobLoad.Person) : (SideJobLoad.Person, SideJobLoad.None);
        (view.Done, view.Total, view.Quality) = (_riding ? 1 : 0, 2, _riding ? _comfort / 100 : null);
        view.Prompt = new TextKey($"sidejobs.fare.{_fare.Id}.who");
        // the running tip: what the customer would give now (game/js/taxiklanten.js)
        if (_riding) view.Facts.Add(_comfort >= 80 ? Texts.TaxiTipBig : _comfort >= 50 ? Texts.TaxiTipSmall : Texts.TaxiTipNone);
        if (_riding || player != c.Leader) return;
        if (Returning) view.Facts.Add(Texts.TaxiRegular);
        if (_offered > 1) view.Facts.Add(Texts.TaxiOther);
    }
}
