using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Hunze Vrachtvervoer: get under the trailer, stand still while loading, haul without damage, unload. A co-driver speeds up loading.</summary>
public sealed class FreightRun(SideJobDef def) : JobRun(def)
{
    public const double CoupleRadius = 6, ArriveRadius = 14, StillSpeed = 1.2, HelpStep = 3;
    // game/js/semitrailer.js, sidejob_vracht.js, vrachtkosten.js and vrachtkonvooi.js
    public const double KingpinBack = 1.6, HitchRadius = 1.6, HitchAngle = 0.45, Axle = 9.2, JackknifeAngle = 1.4, TrailerAhead = 8;
    public const double ConvoyRange = 70, ConvoySpeed = 5, ConvoyMinimum = 30, ConvoyBonus = 0.12;
    public const int TripCosts = 5, FineBase = 40, FinePerMetre = 12, JackknifeDamage = 15;

    public enum Phase { Couple, Load, Haul, Unload }

    private Cargo _cargo = null!;
    private Phase _phase;
    private WorldPos _trailer, _destination;
    private double _left, _tons, _km, _price, _deadline, _elapsed, _load, _hitWait;
    private double _angle, _driven, _together, _fineWait;
    private int _fines;
    private bool _jack, _wasJack, _placed;

    /// <summary>Heading of the trailer; its kingpin is at <see cref="Trailer"/> until it is coupled.</summary>
    public double TrailerHeading => _angle;
    public bool Jackknifed => _jack;
    public int Fines => _fines;

    private static double Wrap(double a) => Math.Atan2(Math.Sin(a), Math.Cos(a));

    /// <summary>The speed limit for this load in m/s, 0 for none.</summary>
    public static double LoadLimit(string kind) => kind switch { "oversize" => 15, "dangerous" => 19, _ => 0 };

    public static int SpeedFine(double speed, double limit) =>
        limit <= 0 || speed <= limit * 1.1 ? 0 : FineBase + (int)Math.Floor((speed - limit * 1.1) * FinePerMetre + 0.5);

    /// <summary>Some of this haul is driven next to another hauler; the system finds out.</summary>
    public bool Hauling => _phase == Phase.Haul;
    public void Accompanied(double seconds) => _together += seconds;

    public static int Convoy(double price, double together, double driven) =>
        together < ConvoyMinimum || driven <= 0 ? 0 : (int)Math.Floor(price * ConvoyBonus * Math.Clamp(together / driven, 0, 1) + 0.5);

    public Phase Stage => _phase;
    public WorldPos Trailer => _trailer;
    public WorldPos Destination => _destination;
    public double Load => _load;
    public double Price => _price;

    public static double PriceFor(double km, double tons, string kind)
    {
        var (rate, fixedPart) = km >= 45 ? (60.0, 120.0) : km >= 14 ? (68.0, 60.0) : (80.0, 30.0);
        var factor = kind switch { "cold" => 1.1, "fragile" => 1.2, "oversize" => 1.35, "dangerous" => 1.45, _ => 1.0 };
        return Math.Round(km * rate * (1 + Math.Clamp(tons, 0, 24) / 40) * factor / 5) * 5 + fixedPart;
    }

    /// <summary>Price minus lateness (4% a minute, at most 60%) and damage, plus 8% for early and clean.</summary>
    public static double Settle(double price, double seconds, double deadline, double damage)
    {
        var late = Math.Clamp(Math.Ceiling(Math.Max(0, seconds - deadline) / 60) * 0.04, 0, 0.6);
        var early = seconds < deadline * 0.85 && damage <= 0;
        return Math.Max(0, price - Math.Round(price * late) - Math.Round(price * 0.6 * Math.Clamp(damage, 0, 100) / 100) + (early ? Math.Round(price * 0.08) : 0));
    }

    /// <summary>The one sentence of the dispatcher with the delivery statement (game/js/afleverstaat.js).</summary>
    public static TextKey Dispatcher(double seconds, double deadline, double damage) => JobRules.Lit(
        seconds > deadline && damage > 0 ? "reinder_te_laat_en_met_een_deuk"
        : seconds > deadline ? "reinder_de_klant_heeft_op_je_gewacht"
        : damage > 0 ? "reinder_de_lading_was_minder_heel_dan"
        : seconds < deadline * 0.85 ? "reinder_op_tijd_en_heel_zo_hoort" : "reinder_afgeleverd_netjes");

    private double LoadSeconds => Math.Round(8 + _tons * 0.6);
    private double UnloadSeconds => Math.Round(6 + _tons * 0.45);

    protected override void Start(RunContext c)
    {
        var list = c.Data.Routes.Cargo;
        _cargo = list[c.Random.Below(list.Length)];
        _tons = Math.Round((_cargo.Tons[0] + c.Random.NextDouble() * (_cargo.Tons[1] - _cargo.Tons[0])) * 2) / 2;
        var here = c.Round == 0 ? Def.Start : c.LeaderPosition;
        _trailer = new WorldPos(here.X + 8, here.Y);
        _destination = c.World.StreetPoint(here, 900, 3500, c.Random);
        _km = Math.Max(2, Math.Round(here.DistanceTo(_destination) * 1.3 / 1000));
        _price = PriceFor(_km, _tons, _cargo.Kind);
        var metres = here.DistanceTo(_destination) * 1.3;
        _deadline = Math.Max(60, metres / 13 * 1.4 + LoadSeconds + UnloadSeconds);
        (_phase, _elapsed, _load, _hitWait) = (Phase.Couple, 0, 100, 0);
        TimeLeft = 120 + _deadline * 1.7;
        (_driven, _together, _fineWait, _fines, _jack, _wasJack, _placed) = (0, 0, 0, 0, false, false, false);
    }

    protected override void Tick(RunContext c)
    {
        _hitWait -= c.Delta;
        switch (_phase)
        {
            case Phase.Couple:
                if (!CanCouple(c)) return;
                (_phase, _left) = (Phase.Load, LoadSeconds);
                c.Say(Texts.Coupled, _left);
                return;
            case Phase.Load:
                _elapsed += c.Delta;
                if (c.Speed >= StillSpeed || (_left -= c.Delta) > 0) return;
                _phase = Phase.Haul;
                c.Say(Texts.Loaded);
                return;
        }
        _elapsed += c.Delta;
        if (_phase == Phase.Haul) Road(c);
        if (_load <= 0) { Fail(Texts.CargoLost); return; }
        if (_hitWait <= 0 && (c.Bump > 0 || c.Brake > 9))
        {
            _hitWait = 1;
            var shock = c.Bump > 0 ? 5 + 20 * c.Bump : 8;
            _load = Math.Max(0, _load - shock * (_cargo.Kind == "fragile" ? 2 : 1));
            c.Say(Texts.CargoShifts, _load);
            if (_load <= 0) { Fail(Texts.CargoLost); return; }
        }
        if (_phase == Phase.Haul)
        {
            if (c.LeaderPosition.DistanceTo(_destination) > ArriveRadius || c.Speed >= 1.6) return;
            (_phase, _left) = (Phase.Unload, UnloadSeconds);
            c.Say(Texts.Unloading, _left);
            return;
        }
        // driving away only pauses the unloading
        if (c.LeaderPosition.DistanceTo(_destination) > ArriveRadius || c.Speed >= StillSpeed || (_left -= c.Delta) > 0) return;
        var whole = _load >= 100 && !_wasJack;
        var pay = Statement(c);
        Complete(pay, (whole ? 12 + c.Random.NextDouble() * 16 : 0) + HelpTip, whole, Dispatcher(_elapsed, _deadline, 100 - _load));
    }

    // the trailer stands a few metres behind the truck, nose the same way: coupling is backing up to it
    private bool CanCouple(RunContext c)
    {
        if (!c.World.HasRigs) return c.Near(_trailer, CoupleRadius) && c.Speed < 3;
        if (!c.World.TryRig(c.Leader, out var heading, out var speed)) return false;
        var at = c.LeaderPosition;
        if (!_placed)
        {
            (_placed, _angle) = (true, heading);
            _trailer = new WorldPos(at.X - Math.Cos(heading) * TrailerAhead, at.Y - Math.Sin(heading) * TrailerAhead);
            return false;
        }
        var hitch = new WorldPos(at.X - Math.Cos(heading) * KingpinBack, at.Y - Math.Sin(heading) * KingpinBack);
        return Math.Abs(speed) < 3 && hitch.DistanceTo(_trailer) <= HitchRadius && Math.Abs(Wrap(heading - _angle)) < HitchAngle;
    }

    private WorldPos Hitch(RunContext c)
    {
        var at = c.LeaderPosition;
        if (!c.World.TryRig(c.Leader, out var heading, out _)) return at;
        return new WorldPos(at.X - Math.Cos(heading) * KingpinBack, at.Y - Math.Sin(heading) * KingpinBack, at.Height);
    }

    // the trailer follows the hitch; folded too far it hurts the load
    private void Road(RunContext c)
    {
        var speed = c.Speed;
        if (c.World.TryRig(c.Leader, out var heading, out var signed))
        {
            speed = Math.Abs(signed);
            _angle = Wrap(_angle + Math.Sin(heading - _angle) * signed / Axle * c.Delta);
            var fold = Wrap(heading - _angle);
            _jack = Math.Abs(fold) > JackknifeAngle;
            if (_jack)
            {
                _angle = Wrap(heading - Math.Sign(fold) * JackknifeAngle);
                if (!_wasJack)
                {
                    _load = Math.Max(0, _load - JackknifeDamage);
                    c.Say(Texts.Jackknife);
                }
                _wasJack = true;
            }
        }
        if (speed >= 1) _driven += c.Delta;
        _fineWait -= c.Delta;
        if (_fineWait > 0) return;
        var fine = SpeedFine(speed, LoadLimit(_cargo.Kind));
        if (fine <= 0) return;
        (_fineWait, _fines) = (10, _fines + fine);
        c.Say(Texts.Flash, fine);
    }

    // the delivery statement (game/js/afleverstaat.js): what the price was, what came off and what came on top
    private double Statement(RunContext c)
    {
        var damage = 100 - _load;
        var late = Math.Clamp(Math.Ceiling(Math.Max(0, _elapsed - _deadline) / 60) * 0.04, 0, 0.6);
        var lateCut = Math.Round(_price * late);
        var damageCut = Math.Round(_price * 0.6 * Math.Clamp(damage, 0, 100) / 100);
        var bonus = _elapsed < _deadline * 0.85 && damage <= 0 ? Math.Round(_price * 0.08) : 0;
        var convoy = Convoy(_price, _together, _driven);
        var pay = Math.Max(0, Settle(_price, _elapsed, _deadline, damage) + convoy - _fines - TripCosts);
        c.Say(Texts.StatementPrice, _price);
        if (lateCut > 0) c.Say(Texts.StatementLate, lateCut);
        if (damageCut > 0) c.Say(Texts.StatementDamage, damageCut);
        if (bonus > 0) c.Say(Texts.StatementBonus, bonus);
        if (convoy > 0) c.Say(Texts.StatementConvoy, convoy);
        if (_fines > 0) c.Say(Texts.StatementFines, _fines);
        c.Say(Texts.StatementCosts, TripCosts);
        c.Say(Texts.StatementNet, pay);
        return pay;
    }

    protected override bool CanHelp(RunContext c, PlayerId helper) =>
        _phase is Phase.Load or Phase.Unload && c.Speed < StillSpeed && _left > 0 && HelperNear(c, helper, c.LeaderPosition);

    protected override void ApplyHelp(RunContext c, PlayerId helper) => _left = Math.Max(0, _left - HelpStep);

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Prompt = new TextKey($"sidejobs.cargo.{_cargo.Id}");
        view.Goal = _phase switch { Phase.Couple => Texts.Couple, Phase.Load => Texts.Loading, Phase.Haul => Texts.Haul, _ => Texts.Unload };
        view.Marker = _phase is Phase.Couple or Phase.Load ? _trailer : _destination;
        (view.AtMarker, view.Aboard) = _phase switch { Phase.Load => (SideJobLoad.Crates, SideJobLoad.None), Phase.Haul or Phase.Unload => (SideJobLoad.None, SideJobLoad.Crates), _ => (SideJobLoad.None, SideJobLoad.None) };
        // the middle of the trailer, behind its kingpin
        var (pin, angle) = _phase == Phase.Couple ? (_trailer, _angle) : (Hitch(c), _angle);
        if (_phase != Phase.Couple || !c.World.HasRigs || _placed)
            view.Props.Add(new SideJobProp(SideJobPropKind.Trailer, new WorldPos(pin.X - Math.Cos(angle) * 5.6, pin.Y - Math.Sin(angle) * 5.6, pin.Height), angle));
        (view.Done, view.Total, view.Quality, view.Value, view.Target) = ((int)_phase, 4, _load / 100, _phase is Phase.Load or Phase.Unload ? _left : _elapsed, _price);
    }
}
