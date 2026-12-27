using Gde.Core;

namespace Gde.SideJobs;

// The rides of game/js/bijbaanregels.js, sidejobpack_rules.js and two sidejob_*.js whose rules are more than a
// quality meter. The legs and their places stay in jobs.json.

/// <summary>Soup on the bicycle: hard braking and sharp corners spill it.</summary>
public sealed class SoupRun(SideJobDef def) : RideRun(def)
{
    private double _spill, _max;

    protected override void Start(RunContext c)
    {
        (_spill, _max) = (0, c.Level >= 4 ? 3 : 4);
        base.Start(c);
    }

    protected override void Wear(RunContext c)
    {
        if (c.Brake > 3.2 || c.Turn > 4.2) _spill = Math.Min(_max, _spill + 1.2 * c.Delta);
        Quality = 100 * (1 - _spill / _max);
        if (_spill >= _max) Fail(Texts.Ruined);
    }

    protected override double? Shown => Quality / 100;

    protected override void Finished(RunContext c)
    {
        var clean = _spill < 0.3;
        Complete(10 + Legs.Count * 7, Math.Max(0, 14 - _spill * 5) + HelperTip, clean, clean ? Texts.DoneClean : Texts.Done);
    }
}

/// <summary>Ten bales on the wagon: taking a corner too fast loses one.</summary>
public sealed class HayRun(SideJobDef def) : RideRun(def)
{
    private const double Straps = 45, StrapFactor = 1.4;
    private int _bales;
    private double _shift, _strapped;

    protected override void Start(RunContext c)
    {
        (_bales, _shift, _strapped) = (10, 0, 0);
        base.Start(c);
    }

    protected override void Wear(RunContext c)
    {
        var limit = (4.0 - 1.2 * c.LevelPart) * (_strapped > 0 ? StrapFactor : 1);
        _strapped = Math.Max(0, _strapped - c.Delta);
        if (c.Turn > limit && _bales > 0)
        {
            if ((_shift += c.Delta) > 0.8) { _shift = 0; _bales--; c.Say(Texts.CargoShifts, _bales * 10); }
        }
        else _shift = Math.Max(0, _shift - c.Delta);
        Quality = _bales * 10;
        if (_bales < 5) Fail(Texts.CargoLost);
    }

    protected override double? Shown => _bales / 10.0;

    protected override void Finished(RunContext c) =>
        Complete(_bales * 9, (_bales == 10 ? 25 : 0) + HelperTip, _bales == 10, _bales == 10 ? Texts.DoneClean : Texts.Done);

    protected override bool CanHelp(RunContext c, PlayerId helper) => c.Speed <= 0.8 && _strapped <= Straps - 10 && HelperNear(c, helper, c.LeaderPosition);
    protected override void ApplyHelp(RunContext c, PlayerId helper) => (_strapped, _shift) = (Straps, 0);
}

/// <summary>Hook on the wreck, then tow it gently to the garage.</summary>
public sealed class TowRun(SideJobDef def) : RideRun(def)
{
    private double _damage;

    protected override void Start(RunContext c)
    {
        _damage = 0;
        base.Start(c);
    }

    protected override void Wear(RunContext c)
    {
        if (At > 0)
        {
            if (c.Speed > 14 - 3 * c.LevelPart) _damage += 0.08 * c.Delta;
            _damage += 0.5 * c.Bump;
        }
        Quality = 100 * Math.Max(0, 1 - _damage);
        if (_damage >= 1) Fail(Texts.Ruined);
    }

    protected override double? Shown => Quality / 100;

    protected override void Finished(RunContext c)
    {
        var neat = _damage < 0.1;
        Complete(55 + (1 - _damage) * 25, (neat ? 20 : 0) + HelperTip, neat, neat ? Texts.DoneClean : Texts.Done);
    }

    protected override bool CanHelp(RunContext c, PlayerId helper) => At == 0 && Helped == 0 && c.Speed <= 0.6 && Target is { } t && HelperNear(c, helper, t);
    protected override void ApplyHelp(RunContext c, PlayerId helper) => Dwell += 1;
}

/// <summary>The milk round: the tank warms up on the way, every farm adds to the load.</summary>
public sealed class MilkRun(SideJobDef def) : RideRun(def)
{
    private const double Cold = 4, Spoiled = 12, PerFarm = 16.5;
    private double _temperature;
    private int _helpedAt;

    public double Temperature => _temperature;

    protected override void Start(RunContext c)
    {
        (_temperature, _helpedAt) = (Cold, -1);
        base.Start(c);
    }

    private int Farms => Legs.Count - 1;

    protected override void Wear(RunContext c)
    {
        _temperature += (0.018 + 0.004 * c.LevelPart) * c.Delta * (1 + Math.Min(At, Farms) * 0.2);
        // the co-driver has the hose on: pumping goes twice as fast
        if (_helpedAt == At && Dwell > 0) Dwell += c.Delta;
        Quality = 100 * Math.Clamp((Spoiled - _temperature) / (Spoiled - Cold), 0, 1);
        if (_temperature >= Spoiled) Fail(Texts.Ruined);
    }

    protected override double? Shown => Quality / 100;

    protected override void Finished(RunContext c)
    {
        var icy = _temperature < 7;
        Complete(Farms * PerFarm, (icy ? 25 : _temperature < 9 ? 10 : 0) + HelperTip, icy, icy ? Texts.DoneClean : Texts.Done);
    }

    protected override bool CanHelp(RunContext c, PlayerId helper) => At < Farms && _helpedAt != At && c.Speed <= 0.6 && Target is { } t && HelperNear(c, helper, t);

    protected override void ApplyHelp(RunContext c, PlayerId helper)
    {
        _helpedAt = At;
        _temperature = Math.Max(Cold, _temperature - 0.5);
    }
}

/// <summary>The student bus: every halt in turn, never too fast, no hard braking. Ten points to lose.</summary>
public sealed class StudentRun(SideJobDef def) : RideRun(def)
{
    private const int HelpFee = 4;
    private double _points;
    private int _helpedAt;

    protected override void Start(RunContext c)
    {
        (_points, _helpedAt) = (10, -1);
        base.Start(c);
    }

    protected override void Wear(RunContext c)
    {
        if (c.Speed > 13.8 - 2.5 * c.LevelPart) _points -= 0.8 * c.Delta;
        if (c.Brake > 3.5) _points -= 1.5 * c.Delta;
        // with a helper the students get in twice as fast
        if (_helpedAt == At && Dwell > 0) Dwell += c.Delta;
        _points = Math.Max(0, _points);
        Quality = _points * 10;
        if (_points <= 0) Fail(Texts.TooManyComplaints);
    }

    protected override double? Shown => _points / 10;

    protected override void Finished(RunContext c) =>
        Complete(20 + Legs.Count * 9, _points * 2 + HelperTip, _points > 9, _points > 9 ? Texts.DoneClean : Texts.Done);

    protected override bool CanHelp(RunContext c, PlayerId helper) => _helpedAt != At && c.Speed <= 0.6 && Target is { } t && c.Position(helper).DistanceTo(t) <= 6;

    protected override void ApplyHelp(RunContext c, PlayerId helper) => _helpedAt = At;

    private new int HelperTip => Helped * HelpFee;
}

/// <summary>The night taxi: the meter counts the metres driven, the customer has limited patience.</summary>
public sealed class NightTaxiRun(SideJobDef def) : RideRun(def)
{
    private const double Fare = 8, PerMetre = 0.011;
    private double _meter, _patience, _last;

    protected override void Start(RunContext c)
    {
        (_meter, _patience, _last) = (Fare, 1, double.PositiveInfinity);
        base.Start(c);
        Quality = 100;
    }

    protected override void Wear(RunContext c)
    {
        if (At == 0 || Target is not { } to) return;
        _meter += c.Speed * c.Delta * PerMetre;
        if (c.Speed > 21) _patience -= 0.04 * c.Delta;
        if (c.Brake > 4) _patience -= 0.1 * c.Delta;
        var distance = c.LeaderPosition.DistanceTo(to);
        // driving away from the address
        if (distance > _last + 0.1 * c.Delta && c.Speed > 3) _patience -= 0.03 * c.Delta;
        _last = distance;
        _patience = Math.Clamp(_patience, 0, 1);
        Quality = _patience * 100;
        if (_patience <= 0) Fail(Texts.TooManyComplaints);
    }

    protected override double? Shown => At == 0 ? null : _patience;

    protected override void Finished(RunContext c)
    {
        var pleasant = _patience > 0.9;
        Complete(_meter, _patience * 15 + HelperTip, pleasant, pleasant ? Texts.TaxiHappy : Texts.Done);
    }
}

/// <summary>The ferry: cross on time, dead slow in the harbour, moor without a bump.</summary>
public sealed class FerryRun(SideJobDef def) : RideRun(def)
{
    private const double HarbourRadius = 30, HarbourSpeed = 2.5;
    private double _speeding, _bumps, _time, _budget;

    protected override void Start(RunContext c)
    {
        (_speeding, _bumps, _time) = (0, 0, 0);
        _budget = 200 - 60 * c.LevelPart;
        base.Start(c);
    }

    protected override double? Clock(RunContext c, double path) => _budget;

    protected override void Wear(RunContext c)
    {
        _time += c.Delta;
        _bumps += c.Bump;
        if (Target is { } t && c.LeaderPosition.DistanceTo(t) < HarbourRadius && c.Speed > HarbourSpeed) _speeding += c.Delta;
    }

    protected override void Finished(RunContext c)
    {
        var gentle = _bumps < 0.2;
        var clean = gentle && _speeding == 0;
        Complete(60 + Math.Max(0, 1 - _time / _budget) * 40 - _speeding * 2, (gentle ? 20 : 0) + HelperTip, clean, clean ? Texts.DoneClean : Texts.Done);
    }
}

/// <summary>Fish to the restaurants while the cold lasts; shaking the crate costs cold.</summary>
public sealed class FishRun(SideJobDef def) : RideRun(def)
{
    private double _cool, _shake, _max;

    protected override void Start(RunContext c)
    {
        (_cool, _shake, _max) = (1, 0, c.Level >= 4 ? 3 : 4);
        base.Start(c);
    }

    protected override void Wear(RunContext c)
    {
        _cool = Math.Clamp(_cool - 0.0036 * c.Delta, 0, 1);
        if (c.Brake > 3.4 || c.Turn > 4.4)
        {
            _shake = Math.Min(_max, _shake + 1.2 * c.Delta);
            _cool = Math.Clamp(_cool - 0.01 * c.Delta, 0, 1);
        }
        Quality = _cool * 100;
        if (_cool <= 0 || _shake >= _max) Fail(Texts.Ruined);
    }

    // the cook puts a fresh cooling element in the crate
    protected override void Arrived(RunContext c, int leg) => _cool = Math.Clamp(_cool + 0.12, 0, 1);

    protected override double? Shown => _cool;

    protected override void Finished(RunContext c)
    {
        var fresh = _cool > 0.5 && _shake < 0.5;
        Complete(12 + Legs.Count * 8, _cool * 16 + HelperTip, fresh, fresh ? Texts.DoneClean : Texts.Done);
    }
}

/// <summary>Wrongly parked bicycles into the van: more on a run, paid per bicycle.</summary>
public sealed class DepotRun(SideJobDef def) : RideRun(def)
{
    private int Bikes => Legs.Count - 1;

    protected override int CountOf(RunContext c, StageDef s) => s.Start ? 1 : 3 + Math.Min(c.Streak / 2, 2);

    protected override double? Clock(RunContext c, double path) =>
        (35 + 18 * (3 + Math.Min(c.Streak / 2, 2))) * (1 - 0.03 * Math.Min(c.Streak, 8)) * (1 - 0.03 * (c.Level - 1));

    protected override void Finished(RunContext c)
    {
        var left = TimeLeft ?? 0;
        Complete(10 + Bikes * 7, (left > 20 ? Math.Round(left / 4) : 0) + HelperTip, false, Texts.Done);
    }
}

/// <summary>Moving house: carry the things, drive them over, paid by how whole they arrive.</summary>
public sealed class MoveRun(SideJobDef def) : RideRun(def)
{
    private int Items => Legs.Count - 1;
    private double Distance => Legs[^2].Target.DistanceTo(Legs[^1].Target);

    protected override int CountOf(RunContext c, StageDef s) => s.Foot ? 3 + Math.Min(c.Streak, 3) : 1;

    protected override double? Clock(RunContext c, double path) =>
        (26 * Items + Distance * 1.45 / 10 + 45) * (1 - 0.03 * Math.Min(c.Streak, 8)) * (1 - 0.03 * (c.Level - 1));

    protected override void Finished(RunContext c)
    {
        var q = Quality / 100;
        var whole = Quality > 99;
        Complete((45 + Items * 16 + Distance / 30) * (0.4 + 0.6 * q), (whole ? 15 + c.Random.NextDouble() * 15 : 0) + HelperTip, whole, whole ? Texts.DoneClean : Texts.Done);
    }
}
