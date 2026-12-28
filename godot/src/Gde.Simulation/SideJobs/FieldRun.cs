using Gde.Core;
using Gde.Economy;

namespace Gde.SideJobs;

/// <summary>
/// Farm work: drive the rows (own farm, beet harvest, hay) or pick ripe trees, then bring the load away.
/// The own farm reports FarmWorkDone and CropDelivered; the economy pays the land, the round only the helpers.
/// </summary>
public sealed class FieldRun(SideJobDef def) : JobRun(def)
{
    private const int Trees = 18;

    private readonly bool[] _ripe = new bool[Trees];
    private readonly bool[] _picked = new bool[Trees];
    private int _row, _rows, _need, _crate, _green;
    private double _along, _length, _done, _missed, _load, _width, _maxSpeed;
    private bool _hauling;
    private WorldPos _origin, _delivery;

    private bool Fruit => Def.Id == "fruitplukken";
    private bool Own => Def.Id == "boerderij";
    private bool Hay => Def.Id == "hooien";

    // how far the mates are in the rows ahead of the leader
    private double[] _mates = [];
    public const double RowGap = 7;
    public double Fraction => _done + _missed > 0 ? _done / (_done + _missed) : 1;
    public bool Hauling => _hauling;
    public WorldPos Delivery => _delivery;

    /// <summary>Start and end of a row; rows run back and forth.</summary>
    public (WorldPos From, WorldPos To) Row(int i)
    {
        var y = _origin.Y + i * RowGap;
        var a = new WorldPos(_origin.X, y);
        var b = new WorldPos(_origin.X + _length, y);
        return i % 2 == 0 ? (a, b) : (b, a);
    }

    public WorldPos Tree(int i) => new(_origin.X + i % 6 * RowGap, _origin.Y + i / 6 * RowGap);
    public bool Ripe(int i) => _ripe[i] && !_picked[i];

    protected override void Start(RunContext c)
    {
        var k = c.LevelPart;
        _origin = new WorldPos(Def.Start.X + 10, Def.Start.Y + 10);
        _delivery = Def.Start;
        (_rows, _length, _width, _maxSpeed) = Hay ? (3, 54 + 4 * c.Random.Below(3), 1.8 - 0.6 * k, 6 - k)
            : Own ? (4, 60.0, 2.8 - 0.9 * k, 7.5 - 1.5 * k) : (4, 100.0, 2.8 - 0.9 * k, 7.5 - 1.5 * k);
        (_row, _along, _done, _missed, _load, _hauling, _crate, _green) = (0, 0, 0, 0, 100, false, 0, 0);
        // the rows never cross a ditch, a road or a barn
        if (!Fruit && c.Solid is { } solid) _origin = FieldSite.Find(_origin, _length, _rows, solid);
        _mates = new double[_rows];
        if (Def.Id == "bietenoogst") TimeLeft = 330 - 70 * k;
        if (!Fruit) return;
        _need = (int)Math.Round(8 + 2 * k);
        Array.Clear(_ripe);
        Array.Clear(_picked);
        for (var n = 0; n < _need;)
        {
            var i = c.Random.Below(Trees);
            if (_ripe[i]) continue;
            _ripe[i] = true;
            n++;
        }
    }

    protected override void Tick(RunContext c)
    {
        if (_hauling) { Haul(c); return; }
        if (Fruit) return;
        Mates(c);
        var p = c.LeaderPosition;
        var (from, to) = Row(_row);
        var forward = to.X > from.X ? 1 : -1;
        var along = (p.X - from.X) * forward;
        var across = Math.Abs(p.Y - from.Y);
        // the beet harvester lifts nothing below walking pace (bietenrules.js V_MIN)
        if (across > _width * 2.2 || along <= _along || c.Speed < (Def.Id == "bietenoogst" ? 2.0 : 0.3)) return;
        var step = Math.Min(along, _length) - _along;
        if (step > 6) return;   // a gap: go back to where the work stopped
        _along += step;
        if (c.Speed > _maxSpeed) { _done += step / 2; _missed += step / 2; }
        else if (across > _width) _missed += step;
        else _done += step;
        if (_along < _length - 1.5) return;
        c.Say(Texts.StageDone, _row + 1);
        _along = 0;
        // rows the mates have done are skipped, a half done one is taken over where they are
        while (++_row < _rows && _mates[_row] >= _length - 1.5) c.Say(Texts.StageDone, _row + 1);
        if (_row < _rows)
        {
            _along = _mates[_row];
            return;
        }
        if (Hay) Finish(c);
        else if (Own) OwnDone(c);
        else _hauling = true;
    }

    // several tractors on one field (fieldwork.js): everybody else takes a row ahead of the leader
    private void Mates(RunContext c)
    {
        for (var m = 1; m < c.Members.Count; m++)
        {
            var p = c.Position(c.Members[m]);
            var row = (int)Math.Round((p.Y - _origin.Y) / RowGap);
            if (row <= _row || row >= _rows || Math.Abs(p.Y - _origin.Y - row * RowGap) > _width) continue;
            var (from, to) = Row(row);
            var along = Math.Min((p.X - from.X) * (to.X > from.X ? 1 : -1), _length);
            var step = along - _mates[row];
            if (step is <= 0 or > 6) continue;
            _mates[row] = along;
            _done += step;
        }
    }

    private void OwnDone(RunContext c)
    {
        c.Sim.Publish(new FarmWorkDone(c.Leader, Def.Field!, Fraction));
        _hauling = true;
    }

    private void Haul(RunContext c)
    {
        if (!Fruit && !Own)
        {
            if (c.Brake > 3.4 || c.Turn > 4) _load = Math.Max(0, _load - 9 * c.Delta);
            if (_load < 35) { Fail(Texts.Ruined); return; }
        }
        if (c.LeaderPosition.DistanceTo(_delivery) < 7 && c.Speed < 1) Finish(c);
    }

    private void Finish(RunContext c)
    {
        var f = Fraction;
        var q = _load / 100;
        if (Own)
        {
            c.Sim.Publish(new CropDelivered(c.Leader, f * q));
            // the land pays the farmer through the economy; a mate on the tractor earns wages for the rows and the delivery
            Complete(c.Members.Count > 1 ? 36 * (0.4 + 0.6 * f) + 30 * (0.4 + 0.6 * f * q) : 0, 0, f > 0.95, Texts.Done, helpersOnly: c.Members.Count > 1);
        }
        else if (Hay)
            Complete(12, 9 * Math.Clamp((f - 0.5) / 0.5, 0, 1) + HelpTip, f >= 0.97, f >= 0.97 ? Texts.DoneClean : Texts.Done);
        else if (Fruit)
            Complete(1 + _need * 0.5, Math.Max(0, 5 - _green * 2) + HelpTip, _green == 0, _green == 0 ? Texts.DoneClean : Texts.Done);
        else
            Complete(24 + 70 * f * q, (f > 0.9 && q > 0.85 ? 24 : f > 0.7 && q > 0.65 ? 8 : 0) + HelpTip, f > 0.95 && q > 0.95, Texts.Done);
    }

    // fruit: every member picks the tree they stand at; choice is ignored
    public override void Act(RunContext c, PlayerId player, int choice)
    {
        if (!Fruit || _hauling || Outcome is not null) return;
        var p = c.Position(player);
        for (var i = 0; i < Trees; i++)
        {
            if (_picked[i] || Tree(i).DistanceTo(p) > 2.6) continue;
            if (!_ripe[i]) { _green++; c.Say(Texts.StillGreen); return; }
            _picked[i] = true;
            c.Say(Texts.Picked, ++_crate);
            _hauling = _crate >= _need;
            return;
        }
    }

    protected override bool CanHelp(RunContext c, PlayerId helper) => !Fruit && HelperNear(c, helper, c.LeaderPosition) && (Hay ? _missed >= 1 : true);

    protected override void ApplyHelp(RunContext c, PlayerId helper)
    {
        if (Hay)
        {
            var m = Math.Min(8, _missed);
            _missed -= m;
            _done += m;
        }
        else if (_hauling) _load = Math.Min(100, _load + 10);
        else _width += 0.6;
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        if (_hauling)
        {
            (view.Goal, view.Marker, view.Quality) = (Texts.BringAway, _delivery, _load / 100);
            return;
        }
        if (Fruit)
        {
            (view.Goal, view.Done, view.Total) = (Texts.Pick, _crate, _need);
            for (var i = 0; i < Trees; i++) view.Props.Add(new SideJobProp(Ripe(i) ? SideJobPropKind.RipeTree : SideJobPropKind.Tree, Tree(i)));
            for (var i = 0; i < Trees; i++)
                if (Ripe(i)) view.Dots.Add(new SideJobMarker(Tree(i), Texts.Pick));
            view.Marker = view.Dots.Count > 0 ? view.Dots[0].Where : null;
            return;
        }
        var (from, to) = Row(_row);
        (view.Goal, view.Done, view.Total, view.Quality) = (Texts.DriveRow, _row, _rows, Fraction);
        view.Marker = _along <= 0 ? from : to;
    }
}
