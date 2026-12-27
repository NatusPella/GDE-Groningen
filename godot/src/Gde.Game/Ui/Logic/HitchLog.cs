namespace Gde.Ui;

/// <summary>
/// "Haperingen vastleggen" (game/js/hitchlog.js): every picture that took a quarter of a second or longer, with the
/// place and the memory, in a file on this computer. Nothing is sent anywhere.
/// </summary>
public sealed class HitchLog(string path)
{
    public const double Threshold = 0.25;
    public const int Most = 40;

    private List<string>? _lines;

    public string Path => path;

    /// <summary>One picture; true when it was slow enough to be written down.</summary>
    public bool Frame(double seconds, DateTime now, Func<string> context)
    {
        if (!(seconds >= Threshold)) return false;
        try
        {
            _lines ??= File.Exists(path) ? [.. File.ReadAllLines(path)] : [];
            _lines.Add($"{now:yyyy-MM-dd HH:mm:ss} {seconds * 1000:0} ms {context()}");
            if (_lines.Count > Most) _lines.RemoveRange(0, _lines.Count - Most);
            File.WriteAllLines(path, _lines);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // a full or locked disk must not break the game
        }
        return true;
    }
}
