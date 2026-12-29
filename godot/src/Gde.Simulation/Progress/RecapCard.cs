namespace Gde.Progress;

/// <summary>What the card "Waar waren we?" says; empty parts are left out.</summary>
public sealed record Recap(string Why, string Last, string Now);

/// <summary>
/// The card a returning player gets (recapcard.js), built from the story as it stands. Short enough to read in a few
/// seconds: the goal comes first, the rest goes when there are too many words.
/// </summary>
public static class RecapCard
{
    public const int MaxWords = 48;

    public static Recap? Build(string? why, string? last, string? now)
    {
        if (string.IsNullOrWhiteSpace(now)) return null;
        var card = new Recap(why?.Trim() ?? "", last?.Trim() ?? "", now.Trim());
        if (Size(card) <= MaxWords) return card;
        card = card with { Why = "" };
        if (Size(card) <= MaxWords) return card;
        card = card with { Now = Sentences(card.Now, MaxWords - Words(card.Last)) };
        if (Size(card) <= MaxWords) return card;
        card = card with { Last = "" };
        if (Words(card.Now) <= MaxWords) return card;
        return card with { Now = string.Join(' ', card.Now.Split(' ', StringSplitOptions.RemoveEmptyEntries).Take(MaxWords)).TrimEnd(',', ';', ':') + "…" };
    }

    private static int Words(string text) => text.Split([' ', '\n'], StringSplitOptions.RemoveEmptyEntries).Length;
    private static int Size(Recap card) => Words(card.Why) + Words(card.Last) + Words(card.Now);

    // as many whole sentences from the front as fit, at least the first
    private static string Sentences(string text, int budget)
    {
        var end = 0;
        for (var i = 0; i < text.Length; i++)
        {
            if (text[i] is not ('.' or '!' or '?') || i + 1 < text.Length && text[i + 1] != ' ') continue;
            if (end > 0 && Words(text[..(i + 1)]) > budget) break;
            end = i + 1;
        }
        return end > 0 ? text[..end] : text;
    }
}

/// <summary>One line of the board "Grunn is van jou" (prestige.js).</summary>
public sealed record PrestigeRow(string Id, int Done, int Total)
{
    public bool Complete => Total > 0 && Done >= Total;
}
