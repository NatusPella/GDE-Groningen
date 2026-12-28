namespace Gde.Services;

public enum NewsKind { Overval, Bridge, Achtervolging }

/// <summary>A headline: the text key, who reads it and the place it is about.</summary>
public readonly record struct NewsLine(string Key, string Reader, string Place);

/// <summary>
/// News that answers what happens to the player (game/js/nieuwsticker.js): a gap between lines, a cap per five
/// minutes, a rest per kind and no line twice in a row. Presentation per player.
/// </summary>
public sealed class NewsTicker
{
    public const double Gap = 45, Window = 300;
    public const int PerWindow = 4;
    private static readonly string[] Readers = ["Marrit Meeuwsen", "Dikkie Dijkstra"];

    private readonly List<double> _times = [];
    private readonly double[] _last = [double.MinValue, double.MinValue, double.MinValue];
    private int _told;
    private NewsKind _newest;

    private static double Rest(NewsKind kind) => kind switch { NewsKind.Overval => 90, NewsKind.Bridge => 150, _ => 120 };

    public static int Lines(NewsKind kind) => kind switch { NewsKind.Bridge => 2, _ => 3 };

    public NewsLine? Report(NewsKind kind, string place, double now)
    {
        _times.RemoveAll(t => now - t >= Window);
        if (_times.Count >= PerWindow || now - _last[(int)kind] < Rest(kind)) return null;
        var gap = _times.Count == 0 ? double.MaxValue : now - _times[^1];
        // weightier news may break in halfway through the pause
        if (gap < Gap && !(kind > _newest && gap >= Gap / 3)) return null;
        _times.Add(now);
        _last[(int)kind] = now;
        _newest = kind;
        _told++;
        var line = _told % Lines(kind);
        return new NewsLine($"news.{kind.ToString().ToLowerInvariant()}.{line}", Readers[_told % Readers.Length], place);
    }
}
