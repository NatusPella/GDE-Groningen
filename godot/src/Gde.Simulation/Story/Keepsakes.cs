namespace Gde.Story;

/// <summary>One slice of Grunn that Jelle goes after: the step that settles it, the step that shows it and how it ends.</summary>
public sealed record Slice(int Number, string Step, string Reveal, SliceState Result);

public enum SliceState { Open, Saved, Lost, Blocked }

public enum SouvenirKind { Thing, Photo, Recipe, Contact }

/// <summary>
/// What the pair keep from the story, read straight from the steps they have done: the board of Jelle's slices
/// (game/js/plakjes.js) and the keepsakes per step (game/js/souvenirs.js). Nothing of its own to save.
/// </summary>
public static class Keepsakes
{
    public static readonly Slice[] Slices =
    [
        new(1, "M03", "M03", SliceState.Lost), new(2, "M07", "M07", SliceState.Saved), new(3, "M09", "M09", SliceState.Saved),
        new(4, "M11", "M11", SliceState.Saved), new(5, "M13", "M12", SliceState.Saved), new(6, "M15", "M12", SliceState.Lost),
        new(7, "M17", "M12", SliceState.Saved), new(8, "M26", "M12", SliceState.Blocked),
    ];

    /// <summary>The slices on the board, each with where it stands.</summary>
    public static IEnumerable<(Slice Slice, SliceState State)> Board(Func<string, bool> done, string? current)
    {
        foreach (var s in Slices)
            if (done(s.Reveal) || done(s.Step) || current == s.Reveal || current == s.Step)
                yield return (s, done(s.Step) ? s.Result : SliceState.Open);
    }

    public static readonly (string Step, SouvenirKind Kind)[] Souvenirs =
    [
        ("h5-loonwerker", SouvenirKind.Thing), ("h5-oogstfeest", SouvenirKind.Photo), ("h5d-sleutel", SouvenirKind.Thing), ("h6-bord", SouvenirKind.Photo),
        ("h6-scheids", SouvenirKind.Thing), ("V2", SouvenirKind.Thing), ("h6d-handschoen", SouvenirKind.Thing), ("h6-cafe", SouvenirKind.Recipe),
        ("N11", SouvenirKind.Thing), ("D1", SouvenirKind.Photo), ("D2", SouvenirKind.Contact), ("h7-wijziging", SouvenirKind.Thing),
        ("d7x-wassink", SouvenirKind.Recipe), ("d7x-rooster", SouvenirKind.Thing), ("D3", SouvenirKind.Photo), ("K2", SouvenirKind.Photo),
        ("Z1", SouvenirKind.Thing), ("Z2", SouvenirKind.Photo), ("Z3", SouvenirKind.Thing), ("h8-rubberboot", SouvenirKind.Thing), ("d8x-touwtje", SouvenirKind.Thing),
    ];
}
