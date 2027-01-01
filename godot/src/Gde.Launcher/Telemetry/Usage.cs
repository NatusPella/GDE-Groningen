using System.Text.Json;

namespace Gde.Telemetry;

/// <summary>A name the system gives a piece of hardware, such as a video card: the only words a play event may carry.</summary>
public readonly record struct DeviceText(string Value)
{
    /// <summary>Only what such names are made of, and not too much of it.</summary>
    public string Clean
    {
        get
        {
            var kept = new string([.. Value.Where(c => char.IsAsciiLetterOrDigit(c) || " ()[]._-+/,@:".Contains(c))]);
            var name = string.Join(' ', kept.Split(' ', StringSplitOptions.RemoveEmptyEntries));
            return name.Length > 80 ? name[..80] : name;
        }
    }
}

/// <summary>What the frames of a stretch of play were like.</summary>
public sealed record FrameReport(int Frames, double Seconds, double MedianMs, double P95Ms, int Hitches)
{
    public int FpsMedian => MedianMs > 0 ? (int)Math.Round(1000 / MedianMs) : 0;

    public string Bucket => FpsMedian switch { < 20 => "under_20", < 30 => "20-30", < 45 => "30-45", < 58 => "45-60", _ => "60_plus" };
}

/// <summary>Collects frame times until they are taken.</summary>
public sealed class FrameWindow
{
    private const int Most = 100_000;
    private readonly List<float> _frames = [];
    private double _seconds;
    private int _hitches;

    public double Seconds => _seconds;

    public void Add(double seconds)
    {
        _seconds += seconds;
        if (seconds > 0.1) _hitches++;
        if (_frames.Count < Most) _frames.Add((float)(seconds * 1000));
    }

    /// <summary>The report of what was collected, and starts over; null when there was nothing.</summary>
    public FrameReport? Take()
    {
        if (_frames.Count == 0) return null;
        _frames.Sort();
        double At(double share) => Math.Round(_frames[Math.Min(_frames.Count - 1, (int)(share * _frames.Count))], 1);
        var report = new FrameReport(_frames.Count, _seconds, At(0.5), At(0.95), _hitches);
        _frames.Clear();
        (_seconds, _hitches) = (0, 0);
        return report;
    }
}

/// <summary>
/// The seconds played, in all and per game, added up on this computer. Only the numbers are ever sent: which game a
/// number belongs to stays here.
/// </summary>
public sealed class Playtime
{
    private sealed record Kept(double Total, Dictionary<string, double>? Games);

    private readonly string _path;
    private Dictionary<string, double> _games = [];
    private double _total;

    public Playtime(string path)
    {
        _path = path;
        try
        {
            if (File.Exists(path) && JsonSerializer.Deserialize<Kept>(File.ReadAllText(path)) is { } kept)
                (_total, _games) = (kept.Total, kept.Games ?? []);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
        {
        }
    }

    public long Total => (long)_total;

    public long Of(string? game) => game is not null && _games.TryGetValue(game, out var seconds) ? (long)seconds : 0;

    public void Add(double seconds, string? game)
    {
        _total += seconds;
        if (game is not null) _games[game] = _games.GetValueOrDefault(game) + seconds;
    }

    public void Save()
    {
        try
        {
            var part = _path + ".new";
            File.WriteAllText(part, JsonSerializer.Serialize(new Kept(_total, _games)));
            File.Move(part, _path, true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
        }
    }

    /// <summary>The player takes the yes back: what was counted goes.</summary>
    public void Forget()
    {
        (_total, _games) = (0, []);
        try { File.Delete(_path); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }
}
