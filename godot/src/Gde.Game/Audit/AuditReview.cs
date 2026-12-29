using System.Globalization;
using System.Text;

namespace Gde.Game.Audit;

/// <summary>Why a frame is kept, in the order the review pack shows them.</summary>
public enum KeepReason { Finding, Film, Screen, Activity, Place }

/// <summary>A picture that stayed after thinning.</summary>
public sealed record KeptFrame(string File, KeepReason Reason, string Why, string Place, double X, double Y, double Seconds);

/// <summary>
/// Which pictures stay: every one with a new finding, and of a new place, film shot, screen or activity only when it
/// does not look like one that was kept before.
/// </summary>
public sealed class Thinner
{
    private const double PlaceMetres = 80;
    private const int Alike = 10;
    private readonly HashSet<(long, long, int)> _places = [];
    private readonly Dictionary<string, ulong> _contexts = [];
    private readonly List<ulong> _recent = [];

    /// <param name="context">The film shot, screen or activity; empty while just walking about.</param>
    /// <returns>Null when the picture can go.</returns>
    public KeepReason? Judge(ulong hash, double x, double y, double heading, string context, KeepReason kind, bool finding)
    {
        KeepReason? keep = null;
        var turn = (int)Math.Floor((heading % Math.Tau + Math.Tau) % Math.Tau / (Math.PI / 2));
        var newPlace = _places.Add(((long)Math.Floor(x / PlaceMetres), (long)Math.Floor(y / PlaceMetres), turn));
        var alike = _recent.Exists(h => AuditScreen.Distance(h, hash) < Alike);
        if (finding) keep = KeepReason.Finding;
        else if (context.Length > 0 && (!_contexts.TryGetValue(context, out var was) || kind == KeepReason.Film && AuditScreen.Distance(was, hash) >= Alike * 2))
            keep = kind;
        else if (newPlace && !alike) keep = KeepReason.Place;
        if (keep is null) return null;
        if (context.Length > 0) _contexts[context] = hash;
        _recent.Add(hash);
        if (_recent.Count > 24) _recent.RemoveAt(0);
        return keep;
    }
}

/// <summary>
/// Lets a hit through only when the sample before had it too: a thing that moves through another for a moment, or a
/// screen half way through a fade, is no finding. What stands still in the world needs one look.
/// </summary>
public sealed class Confirmer
{
    private HashSet<string> _before = [], _now = [];

    public void Judge(List<AuditHit> hits)
    {
        (_before, _now) = (_now, _before);
        _now.Clear();
        hits.RemoveAll(hit =>
        {
            if (hit.Kind is "gantry" or "lane" or "flicker" or "hitch") return false;
            var key = string.Create(CultureInfo.InvariantCulture, $"{hit.Kind}|{Math.Round(hit.X / 40)},{Math.Round(hit.Y / 40)}|{(hit.Kind == "lean" ? "" : hit.Detail)}");
            _now.Add(key);
            return !_before.Contains(key);
        });
    }
}

/// <summary>One finding: the same kind within ten metres counts up.</summary>
public sealed class AuditFinding
{
    public required string Kind, Detail, Activity;
    public double X, Y, Height, Seconds;
    public int Count = 1;
    public string? Picture;
}

/// <summary>The findings of a run, one per kind and place, as a Dutch markdown report. Engine free.</summary>
public sealed class AuditFindings(Func<string, string> words)
{
    private const int Most = 500;
    private readonly Dictionary<string, AuditFinding> _found = [];

    public IReadOnlyCollection<AuditFinding> All => _found.Values;

    // what is on screen belongs to no place of the world
    private static bool Placeless(string kind) => kind is "black" or "white" or "material" or "clipped" or "uioverlap";

    /// <returns>The finding when it is a new one, else null.</returns>
    public AuditFinding? Add(in AuditHit hit, string activity, double seconds)
    {
        var place = Placeless(hit.Kind) ? "" : string.Create(CultureInfo.InvariantCulture, $"{Math.Round(hit.X / 10)},{Math.Round(hit.Y / 10)}");
        var detail = hit.Kind is "gantry" or "lane" or "camera" ? "" : hit.Detail;
        var key = $"{hit.Kind}|{place}|{detail}";
        if (_found.TryGetValue(key, out var known))
        {
            known.Count++;
            return null;
        }
        if (_found.Count >= Most) return null;
        return _found[key] = new AuditFinding { Kind = hit.Kind, Detail = hit.Detail, Activity = activity, X = hit.X, Y = hit.Y, Height = hit.Height, Seconds = seconds };
    }

    public string Write(double seconds, int samples, int pictures, double captureMs, string top = "")
    {
        var text = new StringBuilder();
        var invariant = CultureInfo.InvariantCulture;
        text.Append("# ").AppendLine(words("audit.report.title")).AppendLine();
        if (top.Length > 0) text.AppendLine(top);
        text.AppendLine(string.Create(invariant, $"- {words("audit.report.time")}: {seconds / 60:0.0} min"));
        text.AppendLine($"- {words("audit.report.samples")}: {samples}");
        text.AppendLine($"- {words("audit.report.pictures")}: {pictures}");
        text.AppendLine(string.Create(invariant, $"- {words("audit.report.capture")}: {captureMs:0} ms"));
        text.AppendLine($"- {words("audit.report.found")}: {_found.Count}").AppendLine();
        foreach (var kind in _found.Values.GroupBy(f => f.Kind).OrderByDescending(g => g.Count()))
        {
            text.Append("## ").AppendLine($"{words("audit.kind." + kind.Key)} ({kind.Count()})").AppendLine();
            foreach (var f in kind.OrderByDescending(f => f.Count))
            {
                text.Append(Placeless(f.Kind) ? "- " + words("audit.report.onscreen")
                    : string.Create(invariant, $"- {f.X:0}, {f.Y:0} ({words("audit.report.height")} {f.Height:0.0})"));
                if (f.Detail.Length > 0) text.Append(": ").Append(f.Detail);
                text.Append(string.Create(invariant, $" — {f.Count}×, {f.Activity}, {f.Seconds:0} s"));
                if (f.Picture is not null) text.Append($" — [{words("audit.report.picture")}]({f.Picture})");
                text.AppendLine();
            }
            text.AppendLine();
        }
        return text.ToString();
    }
}

/// <summary>The review pack: sheets of four pictures with their place and reason, and a fixed checklist.</summary>
public static class ReviewPack
{
    public const int PerSheet = 4;
    private const int Checks = 12;

    /// <summary>At most <paramref name="sheets"/> sheets: all with a finding first, then an even spread over the rest.</summary>
    public static List<List<KeptFrame>> Plan(IReadOnlyList<KeptFrame> kept, int sheets)
    {
        var room = sheets * PerSheet;
        var chosen = kept.Where(f => f.Reason == KeepReason.Finding).Take(room).ToList();
        var rest = kept.Where(f => f.Reason != KeepReason.Finding).ToList();
        var left = Math.Min(room - chosen.Count, rest.Count);
        for (var i = 0; i < left; i++) chosen.Add(rest[(int)((long)i * rest.Count / left)]);
        return chosen.OrderBy(f => f.Reason == KeepReason.Finding ? 0 : 1).ThenBy(f => f.Seconds).Chunk(PerSheet).Select(c => c.ToList()).ToList();
    }

    public static string Caption(KeptFrame frame) => string.Create(CultureInfo.InvariantCulture,
        $"{frame.Why} · {frame.Place} · {frame.X:0}, {frame.Y:0} · {frame.Seconds:0} s");

    public static string Checklist(Func<string, string> words, IReadOnlyList<List<KeptFrame>> sheets)
    {
        var text = new StringBuilder();
        text.Append("# ").AppendLine(words("audit.check.title")).AppendLine();
        text.AppendLine(words("audit.check.intro")).AppendLine();
        for (var i = 1; i <= Checks; i++) text.AppendLine($"{i}. {words("audit.check." + i)}");
        text.AppendLine().Append("## ").AppendLine(words("audit.check.sheets")).AppendLine();
        for (var s = 0; s < sheets.Count; s++)
        {
            text.AppendLine($"- [{SheetName(s)}]({SheetName(s)})");
            for (var i = 0; i < sheets[s].Count; i++) text.AppendLine($"  - {i + 1}: {Caption(sheets[s][i])}");
        }
        return text.ToString();
    }

    public static string SheetName(int index) => string.Create(CultureInfo.InvariantCulture, $"blad-{index + 1:000}.jpg");
}
