using Gde.Core;

namespace Gde.SideJobs;

/// <summary>The market stall: weigh out what the customer asks, 50 g a step, before they walk on.</summary>
public sealed class WeighRun(SideJobDef def) : JobRun(def)
{
    public const int GramStep = 50, Max = 3000;
    private static readonly int[][] Asks = [[250, 500, 750, 1000], [1000, 1500, 2000], [250, 500], [200, 300, 400]];
    private static readonly TextKey[] Products = [new("sidejobs.weigh.kaas"), new("sidejobs.weigh.aardappel"), new("sidejobs.weigh.bessen"), new("sidejobs.weigh.worst")];

    private int _i, _n, _product, _target, _grams, _perfect, _close, _over, _under, _complaints;
    private double _left;

    public int Target => _target;
    public int Grams => _grams;

    protected override void Start(RunContext c)
    {
        _n = 5 + (int)Math.Round(c.LevelPart * 2);
        (_i, _perfect, _close, _over, _under, _complaints) = (0, 0, 0, 0, 0, 0);
        Customer(c);
    }

    private void Customer(RunContext c)
    {
        _product = c.Random.Below(Asks.Length);
        _target = Asks[_product][c.Random.Below(Asks[_product].Length)];
        _grams = 0;
        _left = 25 - 5 * c.LevelPart;
    }

    protected override void Tick(RunContext c)
    {
        if (!c.Near(Def.Start, 45)) { Fail(Texts.LeftPost); return; }
        if ((_left -= c.Delta) > 0) return;
        _complaints++;
        c.Say(Texts.TooSlow);
        Next(c);
    }

    public override void Adjust(RunContext c, PlayerId player, int direction) => _grams = Math.Clamp(_grams + Math.Sign(direction) * GramStep, 0, Max);

    public override void Act(RunContext c, PlayerId player, int choice)
    {
        if (Outcome is not null || _grams <= 0) return;
        var tolerance = 50 - 25 * c.LevelPart;
        var off = _grams - _target;
        if (Math.Abs(off) <= tolerance) { _perfect++; c.Say(Texts.Correct); }
        else if (Math.Abs(off) <= tolerance * 3) _close++;
        else if (off > 0) _over++;
        else { _under++; _complaints++; c.Say(Texts.Wrong); }
        Next(c);
    }

    private void Next(RunContext c)
    {
        if (_complaints >= 3) { Fail(Texts.TooManyWrong); return; }
        if (++_i < _n) { Customer(c); return; }
        var all = _perfect == _n;
        Complete(8 + _perfect * 11 + _close * 8 + _over * 5 + _under * 2, (all ? 14 : _perfect * 2) + HelpTip, all, all ? Texts.DoneClean : Texts.Done);
    }

    protected override bool CanHelp(RunContext c, PlayerId helper) => HelperNear(c, helper, Def.Start);
    protected override void ApplyHelp(RunContext c, PlayerId helper) => _left += 8;

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Goal = Texts.Weigh;
        view.Prompt = Products[_product];
        view.Marker = c.Near(Def.Start, 10) ? null : Def.Start;
        (view.Done, view.Total, view.Value, view.Target, view.TimeLeft) = (_i, _n, _grams, _target, _left);
    }
}
