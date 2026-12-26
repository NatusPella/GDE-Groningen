using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Gde.Core;

namespace Gde.Net;

public readonly record struct NameCheck(bool Ok, string Name, TextKey Reason);

/// <summary>
/// First line of defence for player and session names (constitution 10): swear words, real brands and known people,
/// spelled across any punctuation, capitals and digits used as letters. An empty name is fine: the game shows a default.
/// </summary>
public static partial class NameFilter
{
    public const int MaxPlayerName = 16, MaxSessionName = 24;

    // stored reversed, so text audits do not trip over the block list itself (as in the JavaScript game)
    private static readonly string[] Blocked = Reverse(
        "reknak rejilreknak gniret rejilgniret sufyt kaztoolk tuk lul reoh tels loognom leibed rekkilf regen rekkin izan reltih kcuf tihs hctib tnuc kcid yssup epar thcarkrev onrop xes odep leifodep tsirorret kkk fjiwtuk " +
        "elgoog tfosorcim nozama koobecaf margatsni ppastahw kotkit ebutuoy rettiwt tahcpans xilften yfitops odnetnin noitatsyalp xobx tfarcenim etintrof xolbor ratskcor tfosibu maets drocsid sdlanodcm gnikregrub cfk skcubrats alocacoc ispep nekenieh hcslorg njiehtrebla obmuj ldil idla aeki ekin sadida negawsklov sedecrem alset wmb atoyot elppa gnusmas iewauh aidivn negninorgcf otuatfehtdnarg atg yensid nomekop oiram adlez ogel " +
        "ettur sredliw pmurt nedib nitup niteop amabo ksum grebrekcuz");

    private static readonly string[] StoryNames = ["tammo", "tessa", "anita"];
    private static readonly string[] Plurals = ["", "s", "je", "jes", "en"];

    private static string[] Reverse(string words) =>
        words.Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(w => new string(w.Reverse().ToArray())).ToArray();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();

    [GeneratedRegex(@"^[\p{L}\p{N} .,'!?&()+\-]+$")]
    private static partial Regex Allowed();

    [GeneratedRegex(@"\d{5,}|\d+\.\d+\.\d+|\bwww\b|\bhttps?\b|\b\w+\.(nl|com|net|org|eu|io|gg|tv|be|de)\b", RegexOptions.IgnoreCase)]
    private static partial Regex Address();

    private static string Fold(string text)
    {
        var folded = new StringBuilder(text.Length);
        foreach (var c in text.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            folded.Append(char.ToLowerInvariant(c) switch
            {
                '0' => 'o', '1' or '!' => 'i', '3' => 'e', '4' or '@' => 'a', '5' or '$' => 's', '7' => 't', '8' => 'b',
                var other => other,
            });
        }
        return folded.ToString();
    }

    private static string Deduplicate(string s)
    {
        var result = new StringBuilder(s.Length);
        foreach (var c in s)
            if (result.Length == 0 || result[^1] != c)
                result.Append(c);
        return result.ToString();
    }

    public static bool IsForbidden(string text)
    {
        var words = new string(Fold(text).Select(c => c is >= 'a' and <= 'z' ? c : ' ').ToArray()).Split(' ', StringSplitOptions.RemoveEmptyEntries);
        // single letters with spaces in between count as one word
        var tokens = new List<(string Text, bool Spelled)>();
        foreach (var w in words)
        {
            var single = w.Length == 1;
            if (single && tokens.Count > 0 && tokens[^1].Spelled) tokens[^1] = (tokens[^1].Text + w, true);
            else tokens.Add((w, single));
        }
        var clump = Deduplicate(string.Concat(words));
        foreach (var blocked in Blocked)
        {
            // short words only count on their own, longer ones anywhere
            if (blocked.Length <= 4)
            {
                if (tokens.Any(t => Plurals.Any(m => t.Text == blocked + m))) return true;
            }
            else if (clump.Contains(Deduplicate(blocked), StringComparison.Ordinal)) return true;
        }
        return false;
    }

    public static NameCheck Session(string? text) => Check(text, MaxSessionName);

    public static NameCheck Player(string? text)
    {
        var check = Check(text, MaxPlayerName);
        return check.Ok && StoryNames.Contains(check.Name.ToLowerInvariant()) ? new(false, "", new TextKey("net.name.story")) : check;
    }

    private static NameCheck Check(string? text, int max)
    {
        var name = Spaces().Replace(text ?? "", " ").Trim();
        var reason = name.Length == 0 ? null
            : name.Length > max ? "tooLong"
            : !Allowed().IsMatch(name) ? "characters"
            : Address().IsMatch(name) ? "address"
            : IsForbidden(name) ? "forbidden"
            : null;
        return reason is null ? new(true, name, default) : new(false, "", new TextKey("net.name." + reason));
    }
}
