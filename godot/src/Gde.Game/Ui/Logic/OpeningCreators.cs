using Gde.Wardrobe;

namespace Gde.Ui;

/// <summary>
/// The creators of a new story: Tammo's when he first walks into the opening, Tessa's when she first sits in it,
/// each for that character only. Whoever skips the films gets what is left once the opening is over. Per player and
/// on their own screen: nobody else waits for it.
/// </summary>
public sealed class OpeningCreators
{
    /// <summary>The film and the moment in it, just before the name card of the character.</summary>
    private static readonly (string Film, double At, Hero Hero)[] Moments =
    [
        ("opening-1", 32.3, Hero.Tammo),
        ("opening-2", 3.6, Hero.Anita),
    ];

    private readonly List<Hero> _pending = [];

    public bool Pending => _pending.Count > 0;

    public void Start()
    {
        _pending.Clear();
        _pending.AddRange(Moments.Select(m => m.Hero));
    }

    public void Forget() => _pending.Clear();

    /// <summary>Whose creator opens now, or null. It counts as shown at once: closing it is an answer too.</summary>
    /// <param name="film">The film on screen, null without one.</param>
    /// <param name="over">The opening was watched or skipped and nothing else plays.</param>
    public Hero? Due(string? film, double time, bool over)
    {
        foreach (var (name, at, hero) in Moments)
        {
            if (!_pending.Contains(hero)) continue;
            if (!over && (film != name || time < at)) return null;
            _pending.Remove(hero);
            return hero;
        }
        return null;
    }
}
