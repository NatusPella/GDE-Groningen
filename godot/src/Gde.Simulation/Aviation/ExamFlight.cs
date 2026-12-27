namespace Gde.Aviation;

public readonly record struct ExamField(string Id, double X, double Y);

/// <summary>A stop of the exam: a gate in the air or a landing on a field.</summary>
public readonly record struct ExamHalt(double X, double Y, bool Field, string Id);

/// <summary>Why the exam was not passed, as bits.</summary>
[Flags]
public enum ExamFault { None = 0, Unfinished = 1, MissedField = 2, HardLanding = 4, Checklist = 8, NoMedal = 16 }

/// <summary>
/// The exam flight of De Windwijzer (game/js/examenvlucht.js): every third flight duty from Eelde is a tour over
/// two other fields and back, with a soft landing on each.
/// </summary>
public static class ExamFlight
{
    public const int Every = 3, BonusXp = 40, Landings = 3;
    public const long Bonus = 250;
    public const string Home = "eelde", Achievement = "vliegexamen";

    /// <summary>The third, sixth, ... duty; started counts the earlier ones.</summary>
    public static bool IsTurn(int started) => started >= Every - 1 && (started + 1) % Every == 0;

    private static double Distance(ExamField a, ExamField b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));

    /// <summary>Six halts from Eelde and back, or null without two other fields.</summary>
    public static ExamHalt[]? Route(IReadOnlyList<ExamField> fields)
    {
        ExamField? home = null;
        foreach (var f in fields)
            if (f.Id == Home) home = f;
        if (home is not { } eelde) return null;
        var rest = fields.Where(f => f.Id != Home).OrderBy(f => Distance(f, eelde)).ToList();
        if (rest.Count < 2) return null;
        var a = rest[0];
        var b = rest.Skip(1).OrderBy(f => Distance(f, a)).First();
        ExamHalt Gate(ExamField from, ExamField to) => new((from.X + to.X) / 2, (from.Y + to.Y) / 2, false, to.Id);
        ExamHalt Land(ExamField f) => new(f.X, f.Y, true, f.Id);
        return [Gate(eelde, a), Land(a), Gate(a, b), Land(b), Gate(b, eelde), Land(eelde)];
    }

    public static ExamFault Judge(bool finished, int landings, bool allSoft, bool checklist, int medal) =>
        (finished ? 0 : ExamFault.Unfinished)
        | (landings < Landings ? finished ? ExamFault.MissedField : 0 : allSoft ? 0 : ExamFault.HardLanding)
        | (checklist ? 0 : ExamFault.Checklist)
        | (medal > 0 ? 0 : ExamFault.NoMedal);
}
