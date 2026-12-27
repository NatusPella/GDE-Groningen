using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Press on the beat: heckling the cabaret, running the fairground ride, milking the cows.</summary>
public sealed class RhythmRun(SideJobDef def) : JobRun(def)
{
    private const double CabaretBeat = 7, Cue_ = 5;
    // loading, riding, unloading (bijbaanregels.js kermisexploitant)
    private static readonly double[] Phases = [4, 5, 3];

    private int _beat, _beats, _hits, _perfect, _misses, _pulls, _cowMisses, _need, _mate, _mateBeat;
    private double _t, _from, _to, _period, _happy;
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
    private double Length => Cabaret ? CabaretBeat : Phases[_beat % 3];
    private bool Ride => !Milk && !Cabaret;

    protected override void Start(RunContext c)
    {
        var k = c.LevelPart;
        _beats = Cabaret ? 5 : Milk ? (int)Math.Round(5 + k) : 3 * (3 + (int)Math.Round(k * 3));
        _need = Milk ? (int)Math.Round(6 + k) : 1;
        _period = 1.8 - 0.5 * k;
        (_beat, _hits, _perfect, _misses, _happy, _mate, _mateBeat) = (0, 0, 0, 0, 1, 0, -1);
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
        else if (Cabaret) (_from, _to) = ((5 - 0.45) / CabaretBeat, (5 + 0.45) / CabaretBeat);
        else (_from, _to) = (1.2 / Length, Math.Min(1, (2.2 - 0.8 * c.LevelPart + 1.2) / Length));
    }

    protected override void Tick(RunContext c)
    {
        if (!c.Near(Def.Start, 45)) { Fail(Texts.LeftPost); return; }
        _t += c.Delta;
        if (Ride)
        {
            _happy = Math.Max(0, _happy - 0.004 * c.Delta);
            if (_happy <= 0.05) { Fail(Texts.QueueLeft); return; }
        }
        if (Milk || _t < Length) return;
        if (!_pressed) Miss(c);
        Next(c);
    }

    private void Miss(RunContext c)
    {
        _misses++;
        _happy = Math.Max(0, _happy - 0.12);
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
        if (_pressed) return;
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
        if (Ride)
        {
            // too early costs patience but the phase goes on; a good press ends it
            if (!hit) { Miss(c); return; }
            _hits++;
            c.Say(Texts.GoodTiming);
            Next(c);
            return;
        }
        _pressed = true;
        if (!hit) { Miss(c); return; }
        _hits++;
        if (Math.Abs(_t - Cue_) <= 0.18) _perfect++;
        c.Say(Texts.GoodTiming);
    }

    // bijbaanhulp.js medeGrapje: only after the cue, once per joke
    private bool Heckle(RunContext c)
    {
        var late = _t - Cue_;
        if (_mateBeat == _beat || late < 0 || late > 0.9) return false;
        _mateBeat = _beat;
        _mate += late <= 0.4 ? 15 : 8;
        c.Say(Texts.Helped);
        return true;
    }

    private void Next(RunContext c)
    {
        if (++_beat < _beats) { Window(c); return; }
        var flawless = _misses == 0;
        if (Cabaret)
        {
            var points = _perfect * 3 + (_hits - _perfect) + _mate;
            if (points <= 0) { Fail(Texts.NoApplause); return; }
            Complete(0.6 * points, points >= 12 ? 4 : 0, points >= _beats * 3 * 0.6, Texts.Applause);
        }
        else if (Milk)
            Complete(4 + _beats, Math.Max(0, 6.0 * _hits / (_beats * _need) - _misses) + HelpTip, flawless, flawless ? Texts.DoneClean : Texts.Done);
        else
        {
            Complete(15 + _beats / 3 * 12, _happy * 20 + HelpTip, _happy > 0.9, Texts.Done);
        }
    }

    // the second player: joins the heckle, takes a second till, or milks a cow
    protected override bool CanHelp(RunContext c, PlayerId helper) => HelperNear(c, helper, Def.Start) && (Milk ? _beat < _beats - 1
        : Cabaret ? _mateBeat != _beat && _t - Cue_ is >= 0 and <= 0.9 : _beat % 3 == 0 && _mateBeat != _beat / 3);

    protected override void ApplyHelp(RunContext c, PlayerId helper)
    {
        if (Milk) _beats--;
        else if (Cabaret) Heckle(c);
        else
        {
            _mateBeat = _beat / 3;
            _happy = Math.Min(1, _happy + 0.1);
        }
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Goal = Texts.Timing;
        view.Marker = c.Near(Def.Start, 10) ? null : Def.Start;
        (view.Done, view.Total, view.Meter, view.MeterFrom, view.MeterTo) = (_beat, _beats, Meter, _from, _to);
        if (!Cabaret) view.Quality = _happy;
    }
}
