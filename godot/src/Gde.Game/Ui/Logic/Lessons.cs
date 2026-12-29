namespace Gde.Ui;

/// <summary>What the player is doing now, as far as the explanation cards care.</summary>
public readonly record struct LessonMoment(bool Driving, bool HasGoal, bool Wanted, bool EarnedOrPaid, bool StepDone, bool InSession, bool Riding = false);

/// <summary>
/// The explanation cards of the first steps (onboarding.js): each one once, when it matters, one at a time with a
/// pause between them. What was seen is kept in the settings of this machine, so it is per player.
/// </summary>
public sealed class Lessons(Func<string> seen, Action<string> remember)
{
    public const double Show = 12, Pause = 6;

    public static readonly string[] Ids = ["politie", "lopen", "rijden", "doel", "geld", "kaart", "telefoon", "tedoen", "eerstedag", "samen"];

    private double _left, _pause = Pause / 2;
    private string? _current;

    public string? Current => _current;
    /// <summary>A card stays until it is put away.</summary>
    public bool Hold { get; set; }

    /// <summary>While blocked (menu, title, film, another screen) nothing runs out and nothing new comes.</summary>
    public void Update(double delta, in LessonMoment moment, bool blocked)
    {
        if (blocked) return;
        // an explanation of driving or walking is wrong the moment the player does the other
        if (_current == "rijden" && !moment.Driving || _current == "lopen" && (moment.Driving || moment.Riding)) (_current, _pause) = (null, Pause);
        if (_current is not null)
        {
            if (Hold || (_left -= delta) > 0) return;
            (_current, _pause) = (null, Pause);
            return;
        }
        if ((_pause -= delta) > 0) return;
        var known = seen().Split(',', StringSplitOptions.RemoveEmptyEntries);
        foreach (var id in Ids)
        {
            if (known.Contains(id) || !Due(id, moment, known)) continue;
            (_current, _left) = (id, Show);
            remember(string.Join(',', known.Append(id)));
            return;
        }
    }

    /// <summary>Switched off or started over: take the card away.</summary>
    public void Clear() => (_current, _pause) = (null, Pause / 2);

    private static bool Due(string id, in LessonMoment m, string[] known) => id switch
    {
        "politie" => m.Wanted,
        // during a chase only the chase is explained
        _ when m.Wanted => false,
        "lopen" => !m.Driving && !m.Riding,
        "rijden" => m.Driving,
        "doel" => m.HasGoal,
        "geld" => m.EarnedOrPaid,
        "kaart" => known.Contains("doel"),
        "telefoon" => known.Contains("kaart"),
        "tedoen" => m.StepDone,
        "eerstedag" => known.Contains("tedoen"),
        "samen" => m.StepDone && !m.InSession,
        _ => false,
    };
}
