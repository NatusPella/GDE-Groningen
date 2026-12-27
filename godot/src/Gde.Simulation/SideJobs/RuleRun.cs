using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Puts one of the ten rule sets of <see cref="JobRules"/> in the world: the goals, the input and the pictures.</summary>
public sealed class RuleRun(SideJobDef def) : JobRun(def)
{
    public const double ReachVehicle = 12, LeaveRange = 45, HarbourRange = 30, RepeatAfter = 2;

    private JobRules _rules = null!;
    private RunContext _context = null!;
    private readonly List<WorldPos> _targets = [];
    private WorldPos? _call;
    private bool _act;
    private double _actDistance, _since;
    private RuleEvent _said;

    public JobRules Rules => _rules;
    public WorldPos? Target => Def.Id == "strandpost" ? _call : _targets.Count > 0 ? _targets[Math.Min(_rules.At, _targets.Count - 1)] : null;
    private bool Post => Def.Id is "kermisdraai" or "brugdienst";

    protected override void Start(RunContext c)
    {
        _context = c;
        _rules = JobRules.Create(Def.Id, c.Level, () => _context.Random.NextDouble());
        (_call, _act, _since, _actDistance) = (null, false, RepeatAfter, 99);
        _targets.Clear();
        var rules = Def.Rules!;
        var from = c.Round == 0 ? Def.Start : c.LeaderPosition;
        if (rules.Points is { } points)
        {
            // a ferry goes to the pier furthest from where the boat is
            var far = points.Select(p => new WorldPos(p[0], p[1])).MaxBy(p => p.DistanceTo(from));
            _targets.Add(far);
        }
        else if (rules.Dist is { } dist && Def.Id != "strandpost")
            for (var i = 0; i < _rules.Total; i++)
            {
                var (min, max) = (dist[0], dist[1]);
                if (_rules is NightTaxiRules taxi && i == 1) (min, max) = (taxi.TripLength * 0.9, taxi.TripLength * 1.1);
                from = c.World.StreetPoint(from, min, max, c.Random);
                _targets.Add(from);
            }
        if (rules.Time > 0) TimeLeft = rules.Time + rules.TimePerStage * _rules.Total;
    }

    private HelpInput HelpInputOf(RunContext c, PlayerId helper)
    {
        var at = c.Position(helper);
        var beside = Post ? Def.Start : c.LeaderPosition;
        return new HelpInput(Post ? 0 : c.Speed, Target is { } t ? at.DistanceTo(t) : 99, at.DistanceTo(beside));
    }

    protected override bool CanHelp(RunContext c, PlayerId helper)
    {
        var h = HelpInputOf(c, helper);
        // whoever helps rides along, stands at the post or is with the one who needs help
        return (h.Naast <= ReachVehicle || Def.Id == "strandpost" && h.DoelDist < 4) && _rules.CanHelp(h);
    }

    protected override void ApplyHelp(RunContext c, PlayerId helper)
    {
        var (ok, text) = _rules.Help(HelpInputOf(c, helper));
        if (!ok) return;
        c.Say(text);
        if (Def.Id == "strandpost") _call = null;
    }

    public override void Act(RunContext c, PlayerId player, int choice)
    {
        if (Outcome is not null) return;
        if (Def.Id == "brugdienst" && !c.Near(Def.Start, LeaveRange)) return;
        if (Def.Id == "strandpost")
        {
            if (_call is not { } call) return;
            _actDistance = c.Position(player).DistanceTo(call);
        }
        _act = true;
    }

    protected override void Tick(RunContext c)
    {
        _context = c;
        _since += c.Delta;
        if (Post && !c.Near(Def.Start, LeaveRange)) { Fail(JobRules.Lit("je_liep_bij_je_post_weg")); return; }
        var distance = 99.0;
        if (Target is { } target)
        {
            distance = c.LeaderPosition.DistanceTo(target);
            // a second courier counts at the door
            if (Def.Id == "fietssoep")
                for (var i = 1; i < c.Members.Count; i++) distance = Math.Min(distance, c.Position(c.Members[i]).DistanceTo(target));
        }
        if (_act && Def.Id == "strandpost") distance = _actDistance;
        var input = Post ? new RuleInput(Act: _act)
            : new RuleInput(c.Speed, c.Brake, c.Turn, distance, Math.Min(1, c.Bump), _act, Def.Id == "veerdienst" && distance < HarbourRange);
        _act = false;
        _rules.Step(input, c.Delta);
        foreach (var e in _rules.Events)
        {
            if (e == RuleEvent.Oproep) _call = c.World.StreetPoint(Def.Start, Def.Rules!.Dist![0], Def.Rules.Dist[1], c.Random);
            if (e is RuleEvent.Geholpen or RuleEvent.Gemist) _call = null;
            if (e == RuleEvent.Fail) { Fail(_rules.Why); return; }
            if (e == RuleEvent.Done)
            {
                var r = _rules.Result();
                if (r.Failed) Fail(r.Text);
                else Complete(r.Base, r.Tip, r.Flawless, r.Text, value: r.Value);
                return;
            }
            // what goes wrong every tick is said once in a while
            if (MessageOf(e) is { } message && (e != _said || _since >= RepeatAfter))
            {
                (_said, _since) = (e, 0);
                c.Say(message);
            }
        }
    }

    private TextKey? MessageOf(RuleEvent e) => e switch
    {
        RuleEvent.Knoei => JobRules.Lit("pas_op_je_knoeit_soep"),
        RuleEvent.Drop => Texts.Delivered,
        RuleEvent.BaalWeg => JobRules.Lit("een_baal_is_van_de_wagen_gegleden"),
        RuleEvent.Aangehaakt => JobRules.Lit("aangehaakt_sleep_rustig_naar_de_garage"),
        RuleEvent.Tehard => JobRules.Lit("rustig_rijden_de_studenten_zitten_in_de"),
        RuleEvent.Hardremmen => JobRules.Lit("zachter_remmen"),
        RuleEvent.Halte => JobRules.Lit(_rules.At >= _rules.Total ? "iedereen_uitgestapt_bij_de_campus" : "studenten_ingestapt"),
        RuleEvent.Boerderij => JobRules.Lit("melk_geladen"),
        RuleEvent.Ingestapt => JobRules.Lit("de_klant_stapt_in_de_meter_loopt"),
        RuleEvent.HarbourSpeed => JobRules.Lit("in_de_haven_stapvoets"),
        RuleEvent.Oproep => JobRules.Lit("oproep_een_zwemmer_roept_om_hulp_rij"),
        RuleEvent.Geholpen => JobRules.Lit("geholpen_goed_gedaan"),
        RuleEvent.Gemist => JobRules.Lit("te_laat_de_zwemmer_redde_zich_zelf"),
        RuleEvent.Goed => JobRules.Lit("precies_op_tijd"),
        RuleEvent.Fout => JobRules.Lit("te_vroeg_of_te_laat_de_rij"),
        RuleEvent.Rit => JobRules.Lit("een_rit_erop_volgende_groep"),
        _ => null,
    };

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        (view.Done, view.Total) = (_rules.At, _rules.Total);
        var labels = Def.Rules!.Labels;
        if (labels is { Length: > 0 }) view.Goal = new TextKey(labels[Math.Min(_rules.At, labels.Length - 1)]);
        view.Marker = Target;
        for (var i = _rules.At + 1; i < _targets.Count && view.Dots.Count < 5; i++)
            view.Dots.Add(new SideJobMarker(_targets[i], new TextKey(labels![Math.Min(i, labels.Length - 1)])));
        switch (_rules)
        {
            case SoupRules s:
                view.Quality = 1 - s.Spill / s.MaxSpill;
                view.Aboard = SideJobLoad.Crates;
                break;
            case NightTaxiRules t:
                view.Quality = t.Patience;
                (view.AtMarker, view.Aboard) = t.Picked ? (SideJobLoad.None, SideJobLoad.Person) : (SideJobLoad.Person, SideJobLoad.None);
                view.Goal = JobRules.Lit(t.Picked ? "naar_het_doel" : "haal_de_klant_op");
                view.Value = t.Fare;
                break;
            case FerryRules f:
                view.TimeLeft = Math.Max(0, f.Budget - f.Time);
                break;
            case BaleRules b:
                view.Quality = b.Bales / 10.0;
                view.Aboard = SideJobLoad.Crates;
                break;
            case SalvageRules s:
                view.Quality = 1 - Math.Min(1, s.Damage);
                if (!s.Hooked) view.Goal = JobRules.Lit("naar_het_wrak");
                break;
            case StudentBusRules s:
                view.Quality = s.Points / 10;
                (view.AtMarker, view.Aboard) = (SideJobLoad.Person, _rules.At > 0 ? SideJobLoad.Person : SideJobLoad.None);
                break;
            case MilkRules m:
                view.Value = m.Temperature;
                view.Aboard = _rules.At > 0 ? SideJobLoad.Crates : SideJobLoad.None;
                break;
            case FairRules f:
                var length = FairRules.Length(f.Phase);
                (view.Meter, view.MeterFrom, view.MeterTo) = (f.Clock / length, f.From / length, Math.Min(1, (f.From + f.Span) / length));
                view.Quality = f.Happy;
                view.Goal = new TextKey("sidejobs.ui.fair." + f.Phase.ToString().ToLowerInvariant());
                view.Marker = c.Near(Def.Start, 10) ? null : Def.Start;
                break;
            case BeachRules b:
                view.Goal = JobRules.Lit(_call is null ? "patrouilleer_langs_het_strand" : "naar_de_zwemmer_space_fluiten");
                view.TimeLeft = b.Call;
                break;
            case BridgeRules b:
                view.Goal = JobRules.Lit(b.Open ? "de_brug_staat_open_boten_varen_door" : "de_brug_ligt_dicht_autos_rijden_over");
                (view.Value, view.Target, view.Done, view.TimeLeft) = (b.Boats, Math.Floor(b.Cars), b.Passed, BridgeRules.Length - b.Shift);
                view.Marker = c.Near(Def.Start, 10) ? null : Def.Start;
                break;
        }
    }
}
