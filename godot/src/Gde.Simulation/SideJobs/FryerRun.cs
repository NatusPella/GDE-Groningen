using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Behind the hatch of the snack wagon: every customer served is a paid round; queue and fryer carry on.</summary>
public sealed class FryerRun(SideJobDef def) : JobRun(def)
{
    private FryerRules? _rules;
    private RunContext _context = null!;
    private readonly int[] _order = new int[FryerRules.Kinds];

    public FryerRules Rules => _rules!;
    public IReadOnlyList<int> Order => _order;
    public IReadOnlyList<int> Tray => Rules.Tray;
    public (bool In, bool Ready) Frying(int snack) => Rules.Frying(snack);

    protected override void Start(RunContext c)
    {
        _context = c;
        _rules ??= new FryerRules(() => _context.Random.NextDouble());
        Front();
    }

    private void Front()
    {
        Array.Clear(_order);
        if (Rules.Queue.Count > 0) Rules.Queue[0].Order.CopyTo(_order, 0);
    }

    private void Report(RunContext c)
    {
        foreach (var e in Rules.Events)
        {
            if (e.Kind == FryerRules.Kind.Served) Complete(e.Base, e.Tip + HelpTip, e.Flawless, e.Text, of: e.Of);
            else if (e.Text.Id is not null) c.Say(e.Text, of: e.Of);
        }
        Front();
    }

    protected override void Tick(RunContext c)
    {
        _context = c;
        if (!c.Near(Def.Start, 12)) { Fail(Texts.LeftPost); return; }
        (Rules.Level, Rules.Feast) = (c.Level, c.Feast);
        Rules.Step(c.Delta);
        Report(c);
    }

    public override void Act(RunContext c, PlayerId player, int choice)
    {
        if (Outcome is not null) return;
        _context = c;
        Rules.Press(choice - 1);
        Report(c);
    }

    protected override bool CanHelp(RunContext c, PlayerId helper) => HelperNear(c, helper, Def.Start) && Rules.Queue.Count > 0;
    protected override void ApplyHelp(RunContext c, PlayerId helper) => Rules.Calm();

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Goal = Texts.Fry;
        (view.Done, view.Total, view.Value) = (Rules.Served, 0, Rules.Queue.Count);
        view.Marker = c.Near(Def.Start, 5) ? null : Def.Start;
        for (var i = 0; i < FryerRules.Kinds; i++)
            for (var k = 0; k < Rules.Missing(i); k++) view.Options.Add(FryerRules.Snacks[i]);
        for (var i = 0; i < FryerRules.Sauce; i++)
            if (Rules.Frying(i).In) view.Meter = Math.Max(view.Meter ?? 0, Rules.CookedPart(i));
    }
}
