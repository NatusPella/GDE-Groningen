using System.Globalization;
using System.Text;

namespace Gde.Game.Audit;

/// <summary>A frame that took too long. Loaded is what came in during it; AfterJump: the player was just put elsewhere.</summary>
public sealed record SlowFrame(double Seconds, double Ms, string Place, string Mission, double X, double Y, bool AfterJump, string Loaded);

/// <summary>Every slow frame of a recording, counted apart and put at the top of the report: no big hangs is a hard demand.</summary>
public sealed class HitchLog(Func<string, string> words)
{
    public const double Slow = 50, Hang = 250;
    private const int Listed = 40;

    private readonly List<SlowFrame> _frames = [];

    public int Frames { get; private set; }
    public IReadOnlyList<SlowFrame> SlowFrames => _frames;

    /// <summary>True when the frame is kept.</summary>
    public bool Add(in double milliseconds) => ++Frames > 0 && milliseconds > Slow;

    public void Keep(SlowFrame frame) => _frames.Add(frame);

    public string Write()
    {
        var text = new StringBuilder();
        var invariant = CultureInfo.InvariantCulture;
        text.Append("## ").AppendLine(words("audit.hitch.title")).AppendLine();
        foreach (var jumped in (ReadOnlySpan<bool>)[false, true])
        {
            var part = _frames.Where(f => f.AfterJump == jumped).ToList();
            text.AppendLine(string.Create(invariant,
                $"- {words(jumped ? "audit.hitch.jumped" : "audit.hitch.played")}: {part.Count(f => f.Ms > Slow)} > {Slow:0} ms, {part.Count(f => f.Ms > Hang)} > {Hang:0} ms"));
        }
        text.AppendLine($"- {words("audit.hitch.frames")}: {Frames}");
        if (_frames.Count > 0) text.AppendLine();
        foreach (var f in _frames.OrderByDescending(f => f.Ms).Take(Listed))
        {
            text.Append(string.Create(invariant, $"- {f.Ms:0} ms, {f.Seconds:0} s, {f.Place} ({f.X:0}, {f.Y:0})"));
            if (f.Mission.Length > 0) text.Append(", ").Append(f.Mission);
            if (f.AfterJump) text.Append(", ").Append(words("audit.hitch.jumped").ToLowerInvariant());
            text.Append(": ").AppendLine(f.Loaded.Length > 0 ? f.Loaded : words("audit.hitch.nothing"));
        }
        return text.ToString();
    }
}
