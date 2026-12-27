using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Hunze Vrachtvervoer: get under the trailer, stand still while loading, haul without damage, unload. A co-driver speeds up loading.</summary>
public sealed class FreightRun(SideJobDef def) : JobRun(def)
{
    public const double CoupleRadius = 6, ArriveRadius = 14, StillSpeed = 1.2, HelpStep = 3;

    public enum Phase { Couple, Load, Haul, Unload }

    private Cargo _cargo = null!;
    private Phase _phase;
    private WorldPos _trailer, _destination;
    private double _left, _tons, _km, _price, _deadline, _elapsed, _load, _hitWait;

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
    }

    protected override void Tick(RunContext c)
    {
        _hitWait -= c.Delta;
        switch (_phase)
        {
            case Phase.Couple:
                if (!c.Near(_trailer, CoupleRadius) || c.Speed >= 3) return;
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
        var whole = _load >= 100;
        Complete(Settle(_price, _elapsed, _deadline, 100 - _load), (whole ? 12 + c.Random.NextDouble() * 16 : 0) + HelpTip, whole, Dispatcher(_elapsed, _deadline, 100 - _load));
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
        (view.Done, view.Total, view.Quality, view.Value, view.Target) = ((int)_phase, 4, _load / 100, _phase is Phase.Load or Phase.Unload ? _left : _elapsed, _price);
    }
}
