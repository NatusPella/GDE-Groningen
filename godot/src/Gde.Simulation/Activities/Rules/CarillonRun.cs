namespace Gde.Activities;

/// <summary>Play a tune on eight bells: Primary with Index 0..7 on the beat. The score is the accuracy.</summary>
public sealed class CarillonRun : ActivityRun
{
    private const double Lead = 2.2, Perfect = 0.07, Good = 0.15, Late = 0.26, CountsAt = 0.25;

    // bell:length pairs per tune: Broeder Jacob, Sterretje, Vreugdelied
    private static readonly (int Bpm, string Notes)[] Tunes =
    [
        (92, "0 1 2 0 0 1 2 0 2 3 4:2 2 3 4:2 4:0.5 5:0.5 4:0.5 3:0.5 2 0 4:0.5 5:0.5 4:0.5 3:0.5 2 0 0 4 0:2 0 4 0:2"),
        (88, "0 0 4 4 5 5 4:2 3 3 2 2 1 1 0:2 4 4 3 3 2 2 1:2 4 4 3 3 2 2 1:2 0 0 4 4 5 5 4:2 3 3 2 2 1 1 0:2"),
        (104, "2 2 3 4 4 3 2 1 0 0 1 2 2:1.5 1:0.5 1:2 2 2 3 4 4 3 2 1 0 0 1 2 1:1.5 0:0.5 0:2"),
    ];

    public static int TuneCount => Tunes.Length;

    public struct Note
    {
        public int Bell;
        public double At;
        public bool Played;
    }

    private readonly Note[] _notes;
    private readonly double _end;
    private double _time, _value;
    private int _wrong, _missed;
    private readonly CarillonJudge _difficulty;

    private sealed record CarillonJudge(ActivityDefinition Definition, Difficulty Difficulty);

    public IReadOnlyList<Note> Notes => _notes;
    public double Time => _time;
    public int Points { get; private set; }
    public int Combo { get; private set; }

    public CarillonRun(RunSetup setup)
    {
        _difficulty = new(setup.Definition, setup.Difficulty);
        var (bpm, text) = Tunes[setup.Option];
        var parts = text.Split(' ');
        _notes = new Note[parts.Length];
        double beat = 0;
        for (var i = 0; i < parts.Length; i++)
        {
            var p = parts[i].Split(':');
            _notes[i] = new Note { Bell = p[0][0] - '0', At = Lead + beat * 60.0 / bpm };
            beat += p.Length > 1 ? double.Parse(p[1], System.Globalization.CultureInfo.InvariantCulture) : 1;
        }
        _end = _notes[^1].At + Late + 1.2;
    }

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done || press.Button != Buttons.Primary) return;
        var best = -1;
        for (var i = 0; i < _notes.Length; i++)
        {
            var d = Math.Abs(_time - _notes[i].At);
            if (!_notes[i].Played && _notes[i].Bell == press.Index && d <= Late && (best < 0 || d < Math.Abs(_time - _notes[best].At))) best = i;
        }
        if (best < 0) { _wrong++; Combo = 0; Cue("stray", press.Index); return; }
        var off = Math.Abs(_time - _notes[best].At);
        _notes[best].Played = true;
        var (worth, points, cue) = off <= Perfect ? (1.0, 100, "perfect") : off <= Good ? (0.6, 60, "good") : (0.25, 25, "late");
        _value += worth;
        Combo++;
        Points += points * Math.Min(4, 1 + Combo / 8);
        Cue(cue, press.Index);
    }

    public override void Tick(in RunContext context)
    {
        _time += context.Delta;
        while (_missed < _notes.Length && _time > _notes[_missed].At + Late)
        {
            if (!_notes[_missed].Played) { Combo = 0; Cue("miss", _notes[_missed].Bell); }
            _missed++;
        }
        if (_time < _end) return;
        var accuracy = _value / _notes.Length;
        var score = accuracy - _wrong * 0.005;
        // letting the tune play out untouched earns nothing
        Finish(score, failed: accuracy < CountsAt && _difficulty.Definition.MedalFor(score, _difficulty.Difficulty) == 0);
    }
}
