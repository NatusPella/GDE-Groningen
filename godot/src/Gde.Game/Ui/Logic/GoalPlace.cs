using System.Text.RegularExpressions;

namespace Gde.Ui;

/// <summary>A side job goal of the story with the name of the place (doelplek.js): "Rij drie melkritten in Warffum".</summary>
public static partial class GoalPlace
{
    public const int Longest = 60;

    [GeneratedRegex(@"^(ga naar|praat met|luister naar|neem|haal|zoek)\b", RegexOptions.IgnoreCase)]
    private static partial Regex Already();

    [GeneratedRegex(@"\b(bij|in|naar|op|aan|voor)\s+(de|het|een|\p{Lu})")]
    private static partial Regex NamesAPlace();

    /// <summary>The sentence with "in place", or unchanged when it names one already or would grow too long.</summary>
    public static string With(string goal, string? place)
    {
        var bare = goal.Trim().TrimEnd('.', '!');
        if (bare.Length == 0 || string.IsNullOrWhiteSpace(place) || bare.Contains(place, StringComparison.OrdinalIgnoreCase)) return goal;
        if (Already().IsMatch(bare) || NamesAPlace().IsMatch(bare)) return goal;
        var sentence = $"{bare} in {place.Trim()}";
        return sentence.Length <= Longest ? sentence : goal;
    }
}
