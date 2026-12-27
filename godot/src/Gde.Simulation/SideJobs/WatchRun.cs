using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Keep watch: the beach post (calls to answer), the bridge (open and close) and the rave (keep the volume right).</summary>
public sealed class WatchRun(SideJobDef def) : JobRun(def)
{
    private const double BridgeShift = 90, RaveLength = 90;

    private bool Beach => Def.Id == "strandpost";
    private bool Bridge => Def.Id == "brugdienst";

    private WorldPos? _call;
    private int _calls, _answered, _missed, _boats, _passed, _complaints, _volume;
    private double _t, _gap, _callLeft, _cars, _openT, _complaintT, _mood, _annoy, _inBand, _waiting;
    private bool _open;

    public WorldPos? Call => _call;
    public bool Open => _open;
    public int Volume => _volume;

    /// <summary>The volume the party wants, rising and falling over the evening (0..10).</summary>
    public static (int Low, int High) Band(double t) => t < 20 ? (3, 6) : t < 45 ? (5, 8) : t < 70 ? (7, 9) : (3, 6);

    protected override void Start(RunContext c)
    {
        (_call, _answered, _missed, _boats, _passed, _complaints, _volume) = (null, 0, 0, 0, 0, 0, 5);
        (_t, _cars, _openT, _complaintT, _mood, _annoy, _inBand, _open, _waiting) = (0, 0, 0, 0, 100, 0, 0, false, 0);
        _calls = 2 + (int)Math.Round(c.LevelPart * 3);
        _gap = 8 + c.Random.NextDouble() * 6;
    }

    protected override void Tick(RunContext c)
    {
        _t += c.Delta;
        if (Beach) TickBeach(c);
        else if (Bridge) TickBridge(c);
        else TickRave(c);
    }

    private void TickBeach(RunContext c)
    {
        if (_call is null)
        {
            if ((_gap -= c.Delta) > 0) return;
            _call = c.World.StreetPoint(Def.Start, 120, 300, c.Random);
            _callLeft = 40 - 14 * c.LevelPart;
            c.Say(Texts.Call);
            return;
        }
        if ((_callLeft -= c.Delta) > 0) return;
        _missed++;
        c.Say(Texts.SpotMissed);
        Answered(c);
    }

    private void Answered(RunContext c)
    {
        _call = null;
        _gap = 6 + c.Random.NextDouble() * 6;
        if (_missed >= 2) Fail(Texts.TooManyMissed);
        else if (_answered + _missed >= _calls) Complete(10 + _answered * 14, (_missed == 0 ? 18 : 0) + HelpTip, _missed == 0, Texts.Done);
    }

    private void TickBridge(RunContext c)
    {
        var k = c.LevelPart;
        var rate = 0.35 + 0.35 * k;
        if (c.Random.NextDouble() < rate * 1.2 * c.Delta) _boats++;
        if (c.Random.NextDouble() < rate * 5 * c.Delta) _cars++;
        _openT += c.Delta;
        if (_cars <= 12) _complaintT = 0;
        else if (_open && (_complaintT += c.Delta) >= 8) { _complaintT = 0; _complaints++; c.Say(Texts.Complaint); }
        if (_open && _openT > 3 && _boats > 0) { _boats--; _passed++; _openT = 1; }
        if (!_open) _cars = Math.Max(0, _cars - c.Delta * rate * 10);
        // everybody who waits costs a bit of the tip
        _waiting += (_open ? _cars * 0.02 : _boats * 0.05) * c.Delta;
        if (_complaints >= 4) Fail(Texts.TooManyComplaints);
        else if (_t >= BridgeShift)
        {
            if (_passed == 0) Fail(Texts.NoBoats);
            else Complete(6 + _passed * 3.5, Math.Max(0, 20 - _complaints * 8 - _waiting) + HelpTip, _complaints == 0, Texts.Done);
        }
    }

    private void TickRave(RunContext c)
    {
        var (low, high) = Band(_t);
        if (_volume >= low && _volume <= high) { _inBand += c.Delta; _annoy = Math.Max(0, _annoy - c.Delta); _mood = Math.Min(100, _mood + 1.5 * c.Delta); }
        else if (_volume < low) _mood -= 4 * c.Delta;
        else if ((_annoy += c.Delta) >= 6) { _annoy = 0; _complaints++; c.Say(Texts.Complaint); }
        if (_mood <= 0 || _complaints >= 3) Fail(Texts.TooManyComplaints);
        else if (_t >= RaveLength) Complete(20 + _inBand * 0.7, (_complaints == 0 && _mood > 70 ? 24 : 0) + HelpTip, _complaints == 0 && _mood > 85, Texts.Done);
    }

    public override void Act(RunContext c, PlayerId player, int choice)
    {
        if (Outcome is not null) return;
        if (Bridge)
        {
            if (!c.Near(Def.Start, 45)) return;
            (_open, _openT) = (!_open, 0);
            c.Say(_open ? Texts.BridgeOpen : Texts.BridgeClosed);
        }
        else if (Beach && _call is { } call && c.Position(player).DistanceTo(call) < 4)
        {
            _answered++;
            c.Say(Texts.Correct);
            Answered(c);
        }
    }

    public override void Adjust(RunContext c, PlayerId player, int direction) => _volume = Math.Clamp(_volume + Math.Sign(direction), 0, 10);

    protected override bool CanHelp(RunContext c, PlayerId helper) =>
        Beach ? _call is { } call && c.Position(helper).DistanceTo(call) < 4
        : HelperNear(c, helper, Def.Start) && (Bridge ? _open && _cars >= 4 : _volume > Band(_t).High);

    protected override void ApplyHelp(RunContext c, PlayerId helper)
    {
        if (Beach) { _answered++; Answered(c); }
        else if (Bridge) { _cars = Math.Max(0, _cars - 4); _complaintT = 0; }
        else _annoy = 0;
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        if (Beach)
        {
            (view.Goal, view.Marker, view.Done, view.Total) = (_call is null ? Texts.Patrol : Texts.Call, _call, _answered, _calls);
            if (_call is not null) view.TimeLeft = _callLeft;
        }
        else if (Bridge)
        {
            view.Goal = _open ? Texts.BridgeOpen : Texts.BridgeClosed;
            (view.Value, view.Target, view.Done, view.TimeLeft) = (_boats, _cars, _passed, BridgeShift - _t);
            view.Marker = c.Near(Def.Start, 10) ? null : Def.Start;
        }
        else
        {
            var (low, high) = Band(_t);
            (view.Goal, view.Value, view.Meter, view.MeterFrom, view.MeterTo) = (Texts.Volume, _volume, _volume / 10.0, low / 10.0, high / 10.0);
            (view.Quality, view.TimeLeft) = (_mood / 100, RaveLength - _t);
        }
    }
}
