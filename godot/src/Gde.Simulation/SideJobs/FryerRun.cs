using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Behind the hatch of the snack wagon. Keys 1..4 lower or lift a basket, 5 adds mayonnaise. Mistakes cost tip, never the shift.</summary>
public sealed class FryerRun(SideJobDef def) : JobRun(def)
{
    public const int Baskets = 3, Customers = 3;
    private static readonly double[] Cook = [5, 4, 3.5, 4.5];
    private static readonly TextKey[] Snacks = [new("sidejobs.snack.friet"), new("sidejobs.snack.kroket"), new("sidejobs.snack.frikandel"), new("sidejobs.snack.eierbal"), new("sidejobs.snack.saus")];

    private readonly int[] _order = new int[5];
    private readonly int[] _tray = new int[5];
    private readonly double[] _basket = new double[Baskets];
    private readonly int[] _in = new int[Baskets];
    private int _served, _mistakes, _customerMistakes, _snacks;
    private double _wait, _pay, _tip;

    public IReadOnlyList<int> Order => _order;
    public IReadOnlyList<int> Tray => _tray;
    /// <summary>Is this snack in a basket, and is it done?</summary>
    public (bool In, bool Ready) Frying(int snack)
    {
        for (var b = 0; b < Baskets; b++)
            if (_in[b] == snack) return (true, _basket[b] >= Cook[snack]);
        return (false, false);
    }

    public double Golden(RunContext c) => 3 - Math.Min(4, c.Level - 1) * 0.25;

    protected override void Start(RunContext c)
    {
        (_served, _mistakes, _pay, _tip) = (0, 0, 0, 0);
        Array.Fill(_in, -1);
        Customer(c);
    }

    private void Customer(RunContext c)
    {
        Array.Clear(_order);
        Array.Clear(_tray);
        _snacks = 1 + c.Random.Below(1 + Math.Min(2, _served));
        for (var i = 0; i < _snacks; i++) _order[c.Random.Below(4)]++;
        if (c.Random.Below(2) == 0) _order[4] = 1;
        (_wait, _customerMistakes) = (0, 0);
    }

    private void Mistake(RunContext c)
    {
        _mistakes++;
        _customerMistakes++;
        c.Say(Texts.Burnt);
    }

    protected override void Tick(RunContext c)
    {
        if (!c.Near(Def.Start, 12)) { Fail(Texts.LeftPost); return; }
        _wait += c.Delta;
        for (var b = 0; b < Baskets; b++)
        {
            if (_in[b] < 0) continue;
            _basket[b] += c.Delta;
            if (_basket[b] <= Cook[_in[b]] + Golden(c)) continue;
            _in[b] = -1;
            Mistake(c);
        }
    }

    public override void Act(RunContext c, PlayerId player, int choice)
    {
        var snack = choice - 1;
        if (Outcome is not null || snack < 0 || snack > 4) return;
        if (snack == 4)
        {
            if (_tray[4] < _order[4]) _tray[4]++;
            else Mistake(c);
        }
        else
        {
            var ready = -1;
            var free = -1;
            for (var b = 0; b < Baskets; b++)
            {
                if (_in[b] == snack && _basket[b] >= Cook[snack]) ready = b;
                else if (_in[b] < 0) free = b;
            }
            if (ready >= 0)
            {
                _in[ready] = -1;
                if (_tray[snack] < _order[snack]) _tray[snack]++;
                else Mistake(c);
            }
            else if (free >= 0) (_in[free], _basket[free]) = (snack, 0);
        }
        for (var i = 0; i < 5; i++)
            if (_tray[i] < _order[i]) return;
        _pay += 0.5 + 0.4 * _snacks;
        _tip += _wait > 40 + 4 * _snacks ? 0 : Math.Max(0, 2 - _customerMistakes);
        c.Say(Texts.Served, ++_served);
        if (_served < Customers) { Customer(c); return; }
        Complete(_pay, _tip + HelpTip, _mistakes == 0, _mistakes == 0 ? Texts.DoneClean : Texts.Done);
    }

    protected override bool CanHelp(RunContext c, PlayerId helper) => HelperNear(c, helper, Def.Start);
    protected override void ApplyHelp(RunContext c, PlayerId helper) => _wait = 0;

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Goal = Texts.Fry;
        (view.Done, view.Total) = (_served, Customers);
        view.Marker = c.Near(Def.Start, 5) ? null : Def.Start;
        for (var i = 0; i < 5; i++)
            for (var k = _tray[i]; k < _order[i]; k++) view.Options.Add(Snacks[i]);
        for (var b = 0; b < Baskets; b++)
            if (_in[b] >= 0) view.Meter = Math.Max(view.Meter ?? 0, Math.Min(1, _basket[b] / Cook[_in[b]]));
    }
}
