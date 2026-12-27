using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Press on the beat: heckling the cabaret, milking the cows.</summary>
public sealed class RhythmRun(SideJobDef def) : JobRun(def)
{
    // game/js/casework.js: he speaks, the pause comes, the next line follows; the goodbye has no pause
    private const double Speak = 3.2, Gap = 1.2, Reach = 0.45, Perfect = 0.18;
    private static readonly double[] Cues = [2.6, 2.4, 2.8, 2.6, 2.4, 0];
    private static readonly TextKey[] Acts = [.. Enumerable.Range(0, Cues.Length).Select(i => new TextKey($"sidejobs.cabaret.act{i}"))];

    private double Cue => Speak + Cues[_beat];
    private bool Cued => !Cabaret || Cues[_beat] > 0;
    private double Length => Speak + Cues[_beat] + Gap;

    private int _beat, _beats, _hits, _perfect, _misses, _pulls, _cowMisses, _need, _mate, _mateBeat;
    private double _t, _from, _to, _period;
    private bool _pressed;

    private bool Milk => Def.Id == "melken";
    private bool Cabaret => Def.Id == "cabaret";

    /// <summary>The bar position, 0..1.</summary>
    public double Meter
    {
        get
        {
            if (!Milk) return Math.Clamp(_t / Length, 0, 1);
            var x = _t / _period % 1;
            return x < 0.5 ? x * 2 : 2 - x * 2;
        }
    }

    public double From => _from;
    public double To => _to;

    protected override void Start(RunContext c)
    {
        var k = c.LevelPart;
        _beats = Cabaret ? Cues.Length : (int)Math.Round(5 + k);
        _need = Milk ? (int)Math.Round(6 + k) : 1;
        _period = 1.8 - 0.5 * k;
        (_beat, _hits, _perfect, _misses, _mate, _mateBeat) = (0, 0, 0, 0, 0, -1);
        Window(c);
    }

    private void Window(RunContext c)
    {
        (_t, _pressed, _pulls, _cowMisses) = (0, false, 0, 0);
        if (Milk)
        {
            var wide = 0.28 - 0.10 * c.LevelPart;
            _from = 0.06 + c.Random.NextDouble() * (1 - wide - 0.12);
            _to = _from + wide;
        }
        else (_from, _to) = Cued ? ((Cue - Reach) / Length, (Cue + Reach) / Length) : (2, 2);
    }

    protected override void Tick(RunContext c)
    {
        if (!c.Near(Def.Start, 45)) { Fail(Texts.LeftPost); return; }
        _t += c.Delta;
        if (Milk || _t < Length) return;
        if (!_pressed && Cued) Miss(c);
        Next(c);
    }

    private void Miss(RunContext c)
    {
        _misses++;
        c.Say(Texts.BadTiming);
    }

    public override void Act(RunContext c, PlayerId player, int choice)
    {
        if (Outcome is not null) return;
        // a second heckler calls along on the same beat
        if (player != c.Leader)
        {
            if (Cabaret) Heckle(c);
            return;
        }
        if (_pressed || !Cued) return;
        var at = Meter;
        var hit = at >= _from && at <= _to;
        if (Milk)
        {
            if (hit) { _pulls++; _hits++; c.Say(Texts.GoodTiming); }
            else { _cowMisses++; Miss(c); }
            // after three bad pulls the cow walks off
            if (_pulls >= _need || _cowMisses >= 3) Next(c);
            return;
        }
        _pressed = true;
        if (!hit) { Miss(c); return; }
        _hits++;
        if (Cabaret && Math.Abs(_t - Cue) <= Perfect) _perfect++;
        c.Say(Texts.GoodTiming);
    }

    // bijbaanhulp.js medeGrapje: only after the cue, once per joke
    private void Heckle(RunContext c)
    {
        var late = _t - Cue;
        if (_mateBeat == _beat || late < 0 || late > 0.9) return;
        _mateBeat = _beat;
        _mate += late <= 0.4 ? 15 : 8;
        c.Say(Texts.Helped);
    }

    private void Next(RunContext c)
    {
        if (++_beat < _beats) { Window(c); return; }
        var flawless = _misses == 0;
        if (Cabaret)
        {
            var points = _perfect * 3 + (_hits - _perfect) + _mate;
            if (points <= 0) { Fail(Texts.NoApplause); return; }
            Complete(0.6 * points, points >= 12 ? 4 : 0, points >= (_beats - 1) * 3 * 0.6, Texts.Applause);
        }
        else
            Complete(4 + _beats, Math.Max(0, 6.0 * _hits / (_beats * _need) - _misses) + HelpTip, flawless, flawless ? Texts.DoneClean : Texts.Done);
    }

    // the second player: joins the heckle or milks a cow
    protected override bool CanHelp(RunContext c, PlayerId helper) => HelperNear(c, helper, Def.Start)
        && (Milk ? _beat < _beats - 1 : _mateBeat != _beat && _t - Cue is >= 0 and <= 0.9);

    protected override void ApplyHelp(RunContext c, PlayerId helper)
    {
        if (Milk) _beats--;
        else Heckle(c);
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Goal = Texts.Timing;
        view.Marker = c.Near(Def.Start, 10) ? null : Def.Start;
        (view.Done, view.Total, view.Meter, view.MeterFrom, view.MeterTo) = (_beat, _beats, Meter, _from, _to);
        if (Cabaret && _beat < Cues.Length) view.Prompt = Acts[_beat];
    }
}
