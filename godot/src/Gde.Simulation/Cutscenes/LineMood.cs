using System.Text.RegularExpressions;

namespace Gde.Cutscenes;

/// <summary>The face somebody pulls (MOODS of modularpeople.js: neutraal, vrolijk, mokkend, verbaasd, verdrietig).</summary>
public enum Expression : byte { Neutral, Happy, Sulky, Surprised, Sad }

/// <summary>
/// The face that goes with a spoken line, from its text (game/js/cutface.js): better neutral than wrong. Derived from
/// the text alone, so every player sees the same in their own game.
/// </summary>
public static class LineMood
{
    // the order is the precedence: an apology with an exclamation mark stays sad
    private static readonly (Expression Mood, Regex Pattern)[] Rules =
    [
        (Expression.Sad, Rule(@"\b(sorry|het\sspijt\sme|helaas|jammer|ik\smis\b|ik\smis\s(je|hem|haar|het)|verdrietig|overleden|alleen\sgelaten|te\slaat)")),
        (Expression.Sulky, Rule(@"\b(hoe\sdurf|belachelijk|schandalig|oplichter|afblijven|verdorie|belediging|rot\sop|genoeg\snu|nu\sis\shet\sgenoeg|onzin|waardeloos|woest|kwaad)\b")),
        (Expression.Surprised, Rule(@"(\?!|!\?|\b(wát|wacht\seven|serieus\?|echt\swaar\?|meen\sje\sdat|dat\smeen\sje\sniet|hoe\skan\sdat|nee\stoch))")),
        (Expression.Happy, Rule(@"\b(haha+|hoera|gelukt|geweldig|fantastisch|prachtig|wat\sleuk|wat\smooi|wat\sgaaf|heerlijk|gefeliciteerd|yes|helemaal\stop|feest|dankjewel|dank\sje|trots|goed\szo|mooi\szo|toch\smooi|mooi\shier)\b|\bvet!|^mooi[.!]")),
    ];

    private static Regex Rule(string pattern) => new(pattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant | RegexOptions.Compiled);

    /// <summary>How long the face stays after the line, in seconds.</summary>
    public const double Tail = 0.4;

    /// <summary>The face of who hears a line said with this one.</summary>
    public static Expression Answer(Expression said) => said == Expression.Sulky ? Expression.Surprised : said;

    public static Expression? Of(string text)
    {
        if (string.IsNullOrEmpty(text)) return null;
        foreach (var (mood, pattern) in Rules)
            if (pattern.IsMatch(text)) return mood;
        return null;
    }
}
