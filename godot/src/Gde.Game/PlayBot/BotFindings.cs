using System.Globalization;
using System.Text;
using Gde.Core;

namespace Gde.Game;

/// <summary>How bad a finding of the play bot is; <see cref="Fault"/> makes the run fail.</summary>
public enum BotSeverity { Note, Warning, Fault }

/// <summary>One kind of thing that went wrong, with where it was first seen.</summary>
public sealed class BotFinding
{
    public required BotSeverity Severity;
    public required string Kind, Activity, Detail;
    public WorldPos At;
    public double Seconds;
    public int Count = 1;
    public string? Picture;
}

/// <summary>
/// What the play bot found, one entry per kind, place and detail, written as a Dutch report. The words come from the
/// text table (playbot.nl.json). Engine free.
/// </summary>
public sealed class BotFindings(Func<string, string> words)
{
    private const int MaxFindings = 300;
    private readonly Dictionary<string, BotFinding> _found = [];

    public IReadOnlyCollection<BotFinding> All => _found.Values;
    public bool Failed => _found.Values.Any(f => f.Severity == BotSeverity.Fault);

    /// <summary>Notes a finding; true when it is a new one.</summary>
    /// <param name="kind">Key below playbot.kind.</param>
    public bool Add(BotSeverity severity, string kind, string activity, WorldPos at, double seconds, string detail = "")
    {
        // the same thing within ten metres counts up; a slow frame within a kilometre; an error wherever it happens
        var grid = kind == "hitch" ? 1000.0 : 10;
        var place = kind == "error" ? "" : $"{Math.Round(at.X / grid)},{Math.Round(at.Y / grid)}";
        var key = $"{kind}|{place}|{detail}";
        if (_found.TryGetValue(key, out var known))
        {
            known.Count++;
            return false;
        }
        if (_found.Count >= MaxFindings) return false;
        _found[key] = new BotFinding { Severity = severity, Kind = kind, Activity = activity, Detail = detail, At = at, Seconds = seconds };
        return true;
    }

    public BotFinding? Latest => _found.Count > 0 ? _found.Values.MaxBy(f => f.Seconds) : null;

    public string Write(string name, double seconds, IReadOnlyList<string> done)
    {
        var text = new StringBuilder();
        string Number(double value) => value.ToString("0", CultureInfo.InvariantCulture);
        text.Append("# ").Append(words("playbot.report.title")).Append(' ').Append(name).Append("\n\n");
        text.Append(words("playbot.report.time")).Append(": ").Append(Number(seconds)).Append(" s\n\n");
        text.Append(words("playbot.report.done")).Append(":\n\n");
        foreach (var line in done) text.Append("- ").Append(line).Append('\n');
        text.Append('\n').Append(words("playbot.report.found")).Append(": ").Append(_found.Count).Append('\n');
        foreach (var group in _found.Values.GroupBy(f => (f.Severity, f.Kind)).OrderByDescending(g => g.Key.Severity).ThenBy(g => g.Key.Kind, StringComparer.Ordinal))
        {
            text.Append("\n## ").Append(words("playbot.severity." + group.Key.Severity.ToString().ToLowerInvariant())).Append(": ")
                .Append(words("playbot.kind." + group.Key.Kind)).Append(" (").Append(group.Count()).Append(")\n\n");
            foreach (var f in group.OrderBy(f => f.Seconds))
            {
                text.Append("- ").Append(f.Activity).Append(" (").Append(Number(f.At.X)).Append(", ").Append(Number(f.At.Y)).Append(", ")
                    .Append(words("playbot.report.height")).Append(' ').Append(Number(f.At.Height)).Append(") ").Append(Number(f.Seconds)).Append(" s");
                if (f.Count > 1) text.Append(", ").Append(f.Count).Append('x');
                if (f.Detail.Length > 0) text.Append(": ").Append(f.Detail.ReplaceLineEndings("\n      "));
                if (f.Picture is not null) text.Append(" [").Append(words("playbot.report.picture")).Append("](").Append(f.Picture).Append(')');
                text.Append('\n');
            }
        }
        return text.ToString();
    }
}
