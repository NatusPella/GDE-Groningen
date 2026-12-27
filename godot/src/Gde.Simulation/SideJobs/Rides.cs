using Gde.Core;

namespace Gde.SideJobs;

// The three rides of sidejobpack_rules.js that are more than a quality meter and have no rules of their own in
// JobRules.cs. The legs and their places stay in jobs.json.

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
