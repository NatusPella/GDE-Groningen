namespace Gde.Ui;

/// <summary>
/// A key hint is big until its key has been used a few times, then it is an ordinary one (game/js/prompts.js). The uses
/// are kept among the lessons seen, so "Uitleg opnieuw tonen" brings the big ones back.
/// </summary>
public static class KeyLearning
{
    public const int Uses = 3;

    private static string Mark(string key) => $"~{key.ToUpperInvariant()};";

    public static bool Fresh(string seen, string key)
    {
        var mark = Mark(key);
        var count = 0;
        for (var at = seen.IndexOf(mark, StringComparison.Ordinal); at >= 0; at = seen.IndexOf(mark, at + mark.Length, StringComparison.Ordinal)) count++;
        return count < Uses;
    }

    /// <summary>The lessons seen after one more use of this key.</summary>
    public static string Used(string seen, string key) => Fresh(seen, key) ? seen + Mark(key) : seen;
}
