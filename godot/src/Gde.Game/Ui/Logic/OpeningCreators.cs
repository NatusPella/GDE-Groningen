using Gde.Wardrobe;

namespace Gde.Ui;

/// <summary>Where the opening asks for a character: whose, in which film and how far in it.</summary>
public readonly record struct CreatorMoment(Hero Hero, string Film, double At);

/// <summary>
/// The creators of a new story: Tammo's when he sees himself in the window of the plane, Tessa's when he meets her at
/// the flat, each for that character only. Whoever skips the films gets what is left once the opening is over. Per
/// player and on their own screen: nobody else waits for it.
/// </summary>
/// <param name="moments">In the order of the opening; the films are named in that order too.</param>
public sealed class OpeningCreators(Func<IReadOnlyList<CreatorMoment>> moments)
{
    private readonly List<CreatorMoment> _pending = [];

    public bool Pending => _pending.Count > 0;

    /// <summary>Is somebody else already past the opening? Then a player who joins does not sit through it.</summary>
    public static bool JoinsLate(IEnumerable<bool> othersPastOpening) => othersPastOpening.Any(past => past);

    /// <summary>The moments the films themselves name, in the order of the films.</summary>
    public static IReadOnlyList<CreatorMoment> MomentsOf(IEnumerable<Gde.Cutscenes.CutsceneDef> films) =>
    [
        .. films.SelectMany(f => f.Fx.Where(x => x.Fx == "creator")
                .Select(x => new CreatorMoment(x.Kind == "anita" ? Hero.Anita : Hero.Tammo, f.Id, x.T)))
            .OrderBy(m => m.Film, StringComparer.Ordinal).ThenBy(m => m.At),
    ];

    /// <param name="made">Who already has a look of their own: after loading a game inside the opening.</param>
    public void Start(Func<Hero, bool>? made = null)
    {
        _pending.Clear();
        _pending.AddRange(moments().Where(m => made?.Invoke(m.Hero) != true));
    }

    public void Forget() => _pending.Clear();

    /// <summary>The moment of a creator still to come in this film, or null.</summary>
    public double? Waiting(string film) => _pending.Where(m => m.Film == film).Select(m => (double?)m.At).FirstOrDefault();

    /// <summary>Whose creator opens now, or null. It counts as shown at once: closing it is an answer too.</summary>
    /// <param name="film">The film on screen, null without one.</param>
    /// <param name="over">The opening was watched or skipped and nothing else plays.</param>
    public Hero? Due(string? film, double time, bool over)
    {
        if (_pending.Count == 0) return null;
        var next = _pending[0];
        // a later film of the opening means its moment has gone by
        var reached = film is not null && film.StartsWith("opening-", StringComparison.Ordinal)
            && string.CompareOrdinal(film, next.Film) is var at && (at > 0 || at == 0 && time >= next.At);
        if (!over && !reached) return null;
        _pending.RemoveAt(0);
        return next.Hero;
    }
}
