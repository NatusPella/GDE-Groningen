using Gde.Core;

namespace Gde.SideJobs;

// The ten jobs of game/js/bijbaanregels.js with their own mechanics, one to one. Pure: input in, events out.
// data-src/sidejobs/golden.json holds runs of the JavaScript rules that the tests replay.

public readonly record struct RuleInput(double Speed = 0, double Decel = 0, double Lat = 0, double Dist = 99, double Bump = 0, bool Act = false, bool Harbour = false);

/// <summary>Speed of the vehicle, distance of the helper to the goal and to the vehicle or post.</summary>
public readonly record struct HelpInput(double Speed = 0, double GoalDistance = 99, double Beside = 99);

public enum RuleEvent : byte
{
    Spilled, Drop, Fail, Done, Boarded, HarbourSpeed, BaleLost, Good, Wrong, Ride, Hooked, Call, Answered, Missed, TooFast, HardBrake, Halt, Farm,
    Complaint, Open, Closed, ShipThrough,
}

public readonly record struct RuleResult(int Base, int Tip, bool Flawless, TextKey Text, bool Failed, double Value = 0);

public abstract class JobRules
{
    public const double HelpFee = 4, PostRange = 12;
    public const int HelpTimes = 3;

    private int _helps;
    protected double HelpTip { get; private set; }
    public List<RuleEvent> Events { get; } = [];
    /// <summary>Why the round failed, with the Fail event.</summary>
    public TextKey Why { get; private set; }
    public bool Over { get; private set; }

    /// <summary>Goals in this round and the current one.</summary>
    public virtual int Total => 0;
    public virtual int At => 0;

    public static JobRules Create(string id, int level, Func<double> random)
    {
        var k = Math.Clamp((level - 1) / 4.0, 0, 1);
        return id switch
        {
            "fietssoep" => new SoupRules(k, level),
            "taxinacht" => new NightTaxiRules(k),
            "veerdienst" => new FerryRules(k),
            "balenrit" => new BaleRules(k),
            "kermisdraai" => new FairRules(k),
            "berging" => new SalvageRules(k),
            "strandpost" => new BeachRules(k, random),
            "schoolrit" => new StudentBusRules(k),
            "melkrit" => new MilkRules(k),
            "brugdienst" => new BridgeRules(k, random),
            _ => throw new InvalidDataException($"{id}: no rules"),
        };
    }

    public static bool Known(string id) => id is "fietssoep" or "taxinacht" or "veerdienst" or "balenrit" or "kermisdraai" or "berging" or "strandpost" or "schoolrit" or "melkrit" or "brugdienst";

    public static TextKey Lit(string slug) => new("sidejobs.lit." + slug);

    public void Step(in RuleInput input, double delta)
    {
        Events.Clear();
        if (Over) return;
        Tick(input, double.IsFinite(delta) ? Math.Clamp(delta, 0, 0.25) : 0);
        foreach (var e in Events)
            if (e is RuleEvent.Fail or RuleEvent.Done) Over = true;
    }

    protected abstract void Tick(in RuleInput i, double dt);
    public abstract RuleResult Result();

    /// <summary>Why a helper cannot help now; null when possible. Jobs without help say so with an empty key.</summary>
    public virtual TextKey? CannotHelp(in HelpInput h) => default(TextKey);
    public bool CanHelp(in HelpInput h) => !Over && CannotHelp(h) is null;

    /// <summary>Returns what happened, or why it cannot.</summary>
    public (bool Ok, TextKey Text) Help(in HelpInput h)
    {
        if (Over) return (false, default);
        return CannotHelp(h) is { } why ? (false, why) : (true, Apply());
    }

    protected virtual TextKey Apply() => default;

    protected void Failed(string why)
    {
        Why = Lit(why);
        Events.Add(RuleEvent.Fail);
    }

    protected void Fee()
    {
        if (++_helps <= HelpTimes) HelpTip += HelpFee;
    }

    protected static RuleResult Pay(double pay, double tip, bool flawless, string text, double value = 0) =>
        new(Round(pay), Round(tip), flawless, Lit(text), false, value);

    protected static RuleResult Nothing(string text) => new(0, 0, false, Lit(text), true);

    private static int Round(double v) => (int)Math.Max(0, Math.Floor(v + 0.5));
    protected static int Whole(double v) => (int)Math.Floor(v + 0.5);
}

public sealed class SoupRules(double k, int level) : JobRules
{
    public int Drops { get; } = 3 + Whole(k * 3);
    public double Spill { get; private set; }
    public double MaxSpill { get; } = 3 + (level >= 4 ? 0 : 1);
    private int _done;
    public override int Total => Drops;
    public override int At => _done;

    protected override void Tick(in RuleInput i, double dt)
    {
        if (i.Decel > 3.2 || i.Lat > 4.2) { Spill = Math.Min(MaxSpill, Spill + dt * 1.2); Events.Add(RuleEvent.Spilled); }
        if (Spill >= MaxSpill) { Failed("de_soep_is_leeg"); return; }
        if (i.Dist >= 3) return;
        _done++;
        Events.Add(RuleEvent.Drop);
        if (_done >= Drops) Events.Add(RuleEvent.Done);
    }

    public override RuleResult Result() => _done < Drops ? Nothing("de_soep_is_koud_geworden")
        : Pay(10 + Drops * 7, Math.Max(0, 14 - Spill * 5), Spill < 0.3, Spill < 0.3 ? "geen_druppel_gemorst" : "soep_afgeleverd_met_wat_vlekken");
}

public sealed class NightTaxiRules(double k) : JobRules
{
    public const double Boarding = 8, PerMetre = 0.011;

    public double Fare { get; private set; } = Boarding;
    public double Patience { get; private set; } = 1;
    public double TripLength { get; } = 900 + k * 1200;
    public bool Picked { get; private set; }
    private bool _arrived;
    private double _last = double.PositiveInfinity;
    public override int Total => 2;
    public override int At => Picked ? 1 : 0;

    protected override void Tick(in RuleInput i, double dt)
    {
        if (!Picked)
        {
            if (i.Dist < 8 && i.Speed < 2) { Picked = true; _last = double.PositiveInfinity; Events.Add(RuleEvent.Boarded); }
            return;
        }
        Fare += i.Speed * dt * PerMetre;
        if (i.Speed > 21) Patience -= dt * 0.04;
        if (i.Decel > 4) Patience -= dt * 0.1;
        if (i.Dist > _last + 0.1 && i.Speed > 3) Patience -= dt * 0.03;
        _last = i.Dist;
        Patience = Math.Clamp(Patience, 0, 1);
        if (Patience <= 0) { Failed("de_klant_stapt_boos_uit"); return; }
        if (i.Dist < 6 && i.Speed < 2) { _arrived = true; Events.Add(RuleEvent.Done); }
    }

    public override RuleResult Result() => _arrived
        ? Pay(Fare, Patience * 15, Patience > 0.9, Patience > 0.9 ? "een_prettige_rit_zegt_de_klant" : "aangekomen_de_klant_zucht")
        : Nothing("de_klant_is_weg");
}

public sealed class FerryRules(double k) : JobRules
{
    public double Limit => 2.5;
    public double Budget { get; } = 200 - k * 60;
    public double Time { get; private set; }
    public double Bumps { get; private set; }
    private double _speeding;
    private bool _docked;
    public override int Total => 1;

    protected override void Tick(in RuleInput i, double dt)
    {
        Time += dt;
        if (i.Harbour && i.Speed > Limit) { _speeding += dt; Events.Add(RuleEvent.HarbourSpeed); }
        Bumps += i.Bump;
        if (Time > Budget) { Failed("de_dienstregeling_is_gemist"); return; }
        if (i.Dist < 4 && i.Speed < 1) { _docked = true; Events.Add(RuleEvent.Done); }
    }

    public override RuleResult Result() => _docked
        ? Pay(60 + (1 - Time / Budget) * 40 - _speeding * 2, Bumps < 0.2 ? 20 : 0, _speeding == 0 && Bumps < 0.2, "veilig_aan_de_steiger")
        : Nothing("de_passagiers_staan_nog_aan_de_kant");
}

public sealed class BaleRules(double k) : JobRules
{
    public const double StrapSeconds = 45, StrapFactor = 1.4;

    public int Bales { get; private set; } = 10;
    public double Strap { get; private set; }
    private readonly double _limit = 4.0 - k * 1.2;
    private int _lost;
    private double _shift;
    private bool _dropped;
    public override int Total => 1;

    protected override void Tick(in RuleInput i, double dt)
    {
        var limit = _limit * (Strap > 0 ? StrapFactor : 1);
        Strap = Math.Max(0, Strap - dt);
        if (i.Lat > limit && Bales > 0)
        {
            _shift += dt;
            if (_shift > 0.8) { _shift = 0; Bales--; _lost++; Events.Add(RuleEvent.BaleLost); }
        }
        else _shift = Math.Max(0, _shift - dt);
        if (Bales < 5) { Failed("te_veel_balen_verloren"); return; }
        if (i.Dist < 5) { _dropped = true; Events.Add(RuleEvent.Done); }
    }

    public override RuleResult Result() => _dropped
        ? Pay(Bales * 9, _lost == 0 ? 25 : 0, _lost == 0, _lost == 0 ? "alle_balen_heel" : "0_balen_afgeleverd", Bales)
        : Nothing("de_wagen_is_half_leeg");

    public override TextKey? CannotHelp(in HelpInput h) => h.Speed > 0.8 ? Lit("zet_de_balen_vast_als_de_trekker")
        : Strap > StrapSeconds - 10 ? Lit("de_spanbanden_zitten_nog_strak") : null;

    protected override TextKey Apply()
    {
        (Strap, _shift) = (StrapSeconds, 0);
        return Lit("de_spanbanden_zitten_strak_de_balen_schuiven");
    }
}

public enum FairPhase : byte { Boarding, Turning, Leaving }

/// <summary>
/// Pays about what a taxi does per minute (owner, 29-12): a good press counts, but the phase runs its full length.
/// In the JavaScript game it skips the rest of the phase, which made this pay over 500 euros a minute.
/// </summary>
public sealed class FairRules(double k) : JobRules
{
    public const int PayStart = 3, PayPerRide = 3, TipHappy = 6;
    public FairPhase Phase { get; private set; }
    public double Clock { get; private set; }
    public double From { get; } = 1.2;
    public double Span { get; } = 2.2 - k * 0.8;
    public int Rides { get; private set; }
    public int Target { get; } = 3 + Whole(k * 3);
    public double Happy { get; private set; } = 1;
    private bool _hit;
    private int _tillRide = -1, _misses;
    public override int Total => Target;
    public override int At => Rides;

    public static double Length(FairPhase phase) => phase switch { FairPhase.Boarding => 4, FairPhase.Turning => 5, _ => 3 };

    private void Miss()
    {
        Happy = Math.Clamp(Happy - 0.12, 0, 1);
        _misses++;
        Events.Add(RuleEvent.Wrong);
    }

    protected override void Tick(in RuleInput i, double dt)
    {
        Clock += dt;
        // one good press per phase; after it the button does nothing until the next one
        if (i.Act && !_hit)
        {
            if (Clock >= From && Clock <= Span + From) { _hit = true; Events.Add(RuleEvent.Good); }
            else Miss();
        }
        if (Clock >= Length(Phase))
        {
            if (!_hit) Miss();
            (_hit, Clock) = (false, 0);
            Phase = Phase == FairPhase.Leaving ? FairPhase.Boarding : Phase + 1;
            if (Phase == FairPhase.Boarding)
            {
                Rides++;
                Events.Add(RuleEvent.Ride);
                if (Rides >= Target) Events.Add(RuleEvent.Done);
            }
        }
        Happy = Math.Clamp(Happy - dt * 0.004, 0, 1);
        if (Happy <= 0.05) Failed("de_rij_loopt_weg");
    }

    public override RuleResult Result() => Rides >= Target
        ? Pay(PayStart + Rides * PayPerRide, Happy * TipHappy + HelpTip, _misses == 0, "de_kermis_draait_weer")
        : Nothing("de_rij_is_naar_de_botsautos");

    public override TextKey? CannotHelp(in HelpInput h) => !(h.Beside <= PostRange) ? Lit("kom_bij_de_attractie_staan_om_te")
        : Phase != FairPhase.Boarding ? Lit("help_bij_het_instappen_als_de_volgende")
        : _tillRide == Rides ? Lit("deze_groep_is_al_binnen") : null;

    protected override TextKey Apply()
    {
        _tillRide = Rides;
        Happy = Math.Clamp(Happy + 0.1, 0, 1);
        Fee();
        return Lit("de_tweede_kassa_helpt_de_rij_naar");
    }
}

public sealed class SalvageRules(double k) : JobRules
{
    public bool Hooked { get; private set; }
    public double Damage { get; private set; }
    private readonly double _limit = 14 - k * 3;
    private double _hook;
    private bool _delivered, _together;
    public override int Total => 2;
    public override int At => Hooked ? 1 : 0;

    protected override void Tick(in RuleInput i, double dt)
    {
        if (!Hooked)
        {
            if (i.Dist < 3.5 && i.Speed < 0.6)
            {
                _hook += dt;
                if (_hook >= 2) { Hooked = true; Events.Add(RuleEvent.Hooked); }
            }
            else _hook = 0;
            return;
        }
        if (i.Speed > _limit) Damage += dt * 0.08;
        Damage += i.Bump * 0.5;
        if (Damage >= 1) { Failed("de_auto_is_losgeraakt"); return; }
        if (i.Dist < 5 && i.Speed < 1.5) { _delivered = true; Events.Add(RuleEvent.Done); }
    }

    public override RuleResult Result() => _delivered
        ? Pay(55 + (1 - Damage) * 25, Damage < 0.1 ? 20 : 0, Damage < 0.1, "netjes_afgeleverd_bij_de_garage")
        : Nothing("de_auto_staat_nog_langs_de_weg");

    public override TextKey? CannotHelp(in HelpInput h) => Hooked ? Lit("het_wrak_hangt_er_al_aan")
        : _together ? Lit("je_haakt_al_mee_aan")
        : !(h.GoalDistance < 6) || h.Speed > 0.6 ? Lit("help_bij_het_wrak_met_aanhaken_als") : null;

    protected override TextKey Apply()
    {
        _together = true;
        _hook += 1;
        return Lit("samen_aanhaken_dat_gaat_twee_keer_zo");
    }
}

public sealed class BeachRules : JobRules
{
    private readonly Func<double> _random;
    private readonly double _limit;
    private double _gap;

    public int Calls { get; }
    public int Answered { get; private set; }
    public int Missed { get; private set; }
    /// <summary>Seconds left to answer the running call.</summary>
    public double? Call { get; private set; }
    public override int Total => Calls;
    public override int At => Answered;

    public BeachRules(double k, Func<double> random)
    {
        _random = random;
        Calls = 2 + Whole(k * 3);
        _gap = 8 + random() * 6;
        _limit = 40 - k * 14;
    }

    private void Close()
    {
        Call = null;
        _gap = 6 + _random() * 6;
    }

    protected override void Tick(in RuleInput i, double dt)
    {
        if (Call is not { } left)
        {
            _gap -= dt;
            if (_gap <= 0 && Answered + Missed < Calls) { Call = _limit; Events.Add(RuleEvent.Call); }
        }
        else
        {
            Call = left - dt;
            if (i.Dist < 4 && i.Act) { Answered++; Close(); Events.Add(RuleEvent.Answered); }
            else if (Call <= 0) { Missed++; Close(); Events.Add(RuleEvent.Missed); }
        }
        if (Missed >= 2) Failed("twee_oproepen_gemist");
        else if (Answered + Missed >= Calls && Call is null) Events.Add(RuleEvent.Done);
    }

    public override RuleResult Result() => Missed >= 2 ? Nothing("te_veel_oproepen_gemist")
        : Pay(10 + Answered * 14, (Missed == 0 ? 18 : 0) + HelpTip, Missed == 0, Missed == 0 ? "alle_oproepen_beantwoord" : "dienst_gedraaid_een_oproep_gemist");

    public override TextKey? CannotHelp(in HelpInput h) => Call is null ? Lit("er_is_nu_geen_oproep")
        : !(h.GoalDistance < 4) ? Lit("ga_naar_de_zwemmer_om_te_fluiten") : null;

    protected override TextKey Apply()
    {
        Answered++;
        Close();
        Fee();
        return Lit("de_tweede_strandwacht_fluit_de_zwemmer_is");
    }
}

public sealed class StudentBusRules(double k) : JobRules
{
    public const double BoardSeconds = 3;

    public int Stops { get; } = 3 + Whole(k * 2);
    public double Points { get; private set; } = 10;
    public double Limit { get; } = 13.8 - k * 2.5;
    private int _at, _guided = -1;
    private double _wait, _tips;
    public override int Total => Stops;
    public override int At => _at;

    protected override void Tick(in RuleInput i, double dt)
    {
        if (i.Speed > Limit) { Points -= dt * 0.8; Events.Add(RuleEvent.TooFast); }
        if (i.Decel > 3.5) { Points -= dt * 1.5; Events.Add(RuleEvent.HardBrake); }
        Points = Math.Max(0, Points);
        if (Points <= 0) { Failed("de_campus_belt_dit_gaat_zo_niet"); return; }
        if (!(i.Dist < 4 && i.Speed < 0.4)) { _wait = 0; return; }
        _wait += dt;
        if (_wait < (_guided == _at ? BoardSeconds / 2 : BoardSeconds)) return;
        _wait = 0;
        _at++;
        Events.Add(RuleEvent.Halt);
        if (_at >= Stops) Events.Add(RuleEvent.Done);
    }

    public override RuleResult Result() => _at >= Stops
        ? Pay(20 + Stops * 9, Points * 2 + _tips, Points > 9, Points > 9 ? "alle_studenten_op_tijd_rustig_gereden" : "op_de_campus_aangekomen")
        : Nothing("de_studenten_zijn_te_laat");

    public override TextKey? CannotHelp(in HelpInput h) => _at >= Stops ? Lit("iedereen_is_er_al")
        : _guided == _at ? Lit("je_helpt_de_studenten_al")
        : !(h.GoalDistance < 6) || h.Speed > 0.6 ? Lit("help_bij_de_halte_als_de_bus") : null;

    protected override TextKey Apply()
    {
        _guided = _at;
        _tips += HelpFee;
        return Lit("de_begeleider_helpt_de_studenten_instappen_sneller");
    }
}

public sealed class MilkRules(double k) : JobRules
{
    public const double PumpSeconds = 4;

    public int Farms { get; } = 3 + Whole(k * 2);
    public double Temperature { get; private set; } = 4;
    private readonly double _heat = 0.018 + k * 0.004;
    private int _at, _helpedAt = -1, _litres;
    private double _pump;
    private bool _delivered;
    public override int Total => Farms + 1;
    public override int At => Math.Min(_at, Farms);

    protected override void Tick(in RuleInput i, double dt)
    {
        Temperature += _heat * dt * (1 + _at * 0.2);
        if (Temperature >= 12) { Failed("de_melk_is_warm_geworden"); return; }
        if (_at < Farms)
        {
            if (!(i.Dist < 5 && i.Speed < 0.6)) { _pump = 0; return; }
            _pump += dt * (_helpedAt == _at ? 2 : 1);
            if (_pump < PumpSeconds) return;
            _pump = 0;
            _at++;
            _litres += 1500;
            Events.Add(RuleEvent.Farm);
        }
        else if (i.Dist < 6 && i.Speed < 1) { _delivered = true; Events.Add(RuleEvent.Done); }
    }

    public override RuleResult Result() => _delivered
        ? Pay(_litres / 100.0 * 1.1, Temperature < 7 ? 25 : Temperature < 9 ? 10 : 0, Temperature < 7, Temperature < 7 ? "ijskoud_afgeleverd" : "melk_afgeleverd_net_op_tijd")
        : Nothing("de_melk_is_zuur");

    public override TextKey? CannotHelp(in HelpInput h) => _at >= Farms ? Lit("de_tank_is_vol_naar_de_fabriek")
        : _helpedAt == _at ? Lit("de_slang_zit_er_al_aan")
        : !(h.GoalDistance < 8) || h.Speed > 0.6 ? Lit("help_bij_een_boerderij_als_de_tankwagen") : null;

    protected override TextKey Apply()
    {
        _helpedAt = _at;
        Temperature = Math.Max(4, Temperature - 0.5);
        return Lit("de_slang_zit_vast_het_pompen_gaat");
    }
}

public sealed class BridgeRules(double k, Func<double> random) : JobRules
{
    public const double Length = 90, DirectEvery = 10, PayBase = 6, PayPerShip = 3.5;

    public int Boats { get; private set; }
    public double Cars { get; private set; }
    public bool Open { get; private set; }
    public double Shift { get; private set; }
    public int Passed { get; private set; }
    public int Complaints { get; private set; }
    private readonly double _rate = 0.35 + k * 0.35;
    private double _openTime, _complaintTime, _wait, _directed = -99;

    protected override void Tick(in RuleInput i, double dt)
    {
        Shift += dt;
        if (random() < _rate * 0.12 * dt * 10) Boats++;
        if (random() < _rate * 0.5 * dt * 10) Cars++;
        if (i.Act) { Open = !Open; _openTime = 0; Events.Add(Open ? RuleEvent.Open : RuleEvent.Closed); }
        _openTime += dt;
        if (Cars <= 12) _complaintTime = 0;
        else if (Open) _complaintTime += dt;
        if (_complaintTime >= 8) { _complaintTime = 0; Complaints++; Events.Add(RuleEvent.Complaint); }
        if (Open)
        {
            if (_openTime > 3 && Boats > 0) { Boats--; Passed++; _openTime = 1; Events.Add(RuleEvent.ShipThrough); }
            _wait += (Cars > 0 ? Cars : 0) * dt * 0.02;
        }
        else
        {
            if (Cars > 0) Cars = Math.Max(0, Cars - dt * _rate * 10);
            _wait += Boats * dt * 0.05;
        }
        if (Complaints >= 4) { Failed("te_veel_klachten"); return; }
        if (Shift >= Length) Events.Add(RuleEvent.Done);
    }

    public override RuleResult Result() => Complaints >= 4 ? Nothing("de_gemeente_wil_een_gesprek")
        : Passed == 0 ? Nothing("geen_enkel_schip_doorgelaten_de_schippers_bellen")
        : Pay(PayBase + Passed * PayPerShip, Math.Max(0, 20 - Complaints * 8 - _wait) + HelpTip, Complaints == 0,
            Complaints == 0 ? "geen_klachten_wel_veel_schepen" : "dienst_gedraaid_0_klachten", Complaints);

    public override TextKey? CannotHelp(in HelpInput h) => !(h.Beside <= PostRange) ? Lit("kom_bij_de_brug_staan_om_te")
        : !Open ? Lit("de_brug_ligt_dicht_het_verkeer_rijdt")
        : Cars < 4 ? Lit("er_staat_nu_geen_rij_autos")
        : Shift - _directed < DirectEvery ? Lit("je_wees_het_verkeer_net_een_omweg") : null;

    protected override TextKey Apply()
    {
        Cars = Math.Max(0, Cars - 4);
        (_complaintTime, _directed) = (0, Shift);
        Fee();
        return Lit("de_tweede_brugwachter_wijst_de_autos_een");
    }
}
