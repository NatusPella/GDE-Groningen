using Gde.Core;

namespace Gde.Game.Ui.Shops;

// What a shop or garage screen shows, without any Godot type: built by ShopBook, drawn by ShopScreen.

/// <summary>Text to show: a key plus arguments for its {0} places (a TextKey, a Line, a number or a formatted amount).</summary>
public sealed class Line(string key, params object[] args)
{
    public string Key { get; } = key;
    public IReadOnlyList<object> Args { get; } = args;

    public static Line Of(string key, params object[] args) => new(key, args);

    public string Resolve(Func<TextKey, string> text)
    {
        var template = text(new TextKey(Key));
        // not string.Format: texts carry their own {TOKEN} key hints
        for (var i = 0; i < Args.Count; i++)
            template = template.Replace("{" + i + "}", Args[i] switch
            {
                TextKey k => text(k),
                Line l => l.Resolve(text),
                var other => other.ToString(),
            });
        return template;
    }
}

public enum EntryStatus { Available, Owned, TooExpensive, Locked, Unavailable }

/// <summary>One button. Command is what goes to the simulation; Why says what is wrong when it is not enabled.</summary>
public sealed record EntryAction(string Id, Line Label, ICommand? Command, long Price = 0, long Income = 0,
    Line? Why = null, bool AlwaysConfirm = false, bool Danger = false, Action? Local = null)
{
    public bool Enabled => Why is null;
}

/// <summary>A bar from 0 to 1; After is the value once an upgrade is on.</summary>
public sealed record StatBar(Line Label, double Now, double? After = null, Line? Value = null);

public sealed record Entry(string Id, Line Title, Line? Description, EntryStatus Status, Line? Chip,
    IReadOnlyList<EntryAction> Actions, IReadOnlyList<StatBar> Stats, Line? Effect = null, VehiclePreview? Preview = null,
    string? Picture = null, int Count = 0);

/// <summary>A vehicle to show turning: with these upgrades on it.</summary>
public sealed record VehiclePreview(string Vehicle, Gde.Vehicles.TuningParts Parts);

public sealed record Section(Line Title, IReadOnlyList<Entry> Entries, Line? Note = null);

public sealed record Screen(Line Title, Line? Tagline, long Money, IReadOnlyList<Section> Sections, Line? Note = null);

public static class Money
{
    /// <summary>Euros the Dutch way, without cents: €1.250.</summary>
    public static string Euro(long amount) => (amount < 0 ? "-€" : "€") + Math.Abs(amount).ToString("#,0", System.Globalization.CultureInfo.InvariantCulture).Replace(',', '.');
}
