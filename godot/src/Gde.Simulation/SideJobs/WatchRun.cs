using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Keep the volume of the rave right for the whole evening.</summary>
public sealed class WatchRun(SideJobDef def) : JobRun(def)
{
    private const double RaveLength = 90;

    private int _complaints, _volume;
    private double _t, _mood, _annoy, _inBand;

    public int Volume => _volume;

    /// <summary>The volume the party wants, rising and falling over the evening (0..10).</summary>
    public static (int Low, int High) Band(double t) => t < 20 ? (3, 6) : t < 45 ? (5, 8) : t < 70 ? (7, 9) : (3, 6);

    protected override void Start(RunContext c) => (_complaints, _volume, _t, _mood, _annoy, _inBand) = (0, 5, 0, 100, 0, 0);

    protected override void Tick(RunContext c)
    {
        _t += c.Delta;
        var (low, high) = Band(_t);
        if (_volume >= low && _volume <= high) { _inBand += c.Delta; _annoy = Math.Max(0, _annoy - c.Delta); _mood = Math.Min(100, _mood + 1.5 * c.Delta); }
        else if (_volume < low) _mood -= 4 * c.Delta;
        else if ((_annoy += c.Delta) >= 6) { _annoy = 0; _complaints++; c.Say(Texts.Complaint); }
        if (_mood <= 0 || _complaints >= 3) Fail(Texts.TooManyComplaints);
        else if (_t >= RaveLength) Complete(20 + _inBand * 0.7, (_complaints == 0 && _mood > 70 ? 24 : 0) + HelpTip, _complaints == 0 && _mood > 85, Texts.Done);
    }

    public override void Adjust(RunContext c, PlayerId player, int direction) => _volume = Math.Clamp(_volume + Math.Sign(direction), 0, 10);

    protected override bool CanHelp(RunContext c, PlayerId helper) => HelperNear(c, helper, Def.Start) && _volume > Band(_t).High;

    protected override void ApplyHelp(RunContext c, PlayerId helper) => _annoy = 0;

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        var (low, high) = Band(_t);
        (view.Goal, view.Value, view.Meter, view.MeterFrom, view.MeterTo) = (Texts.Volume, _volume, _volume / 10.0, low / 10.0, high / 10.0);
        (view.Quality, view.TimeLeft) = (_mood / 100, RaveLength - _t);
    }
}
