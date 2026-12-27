using Gde.Core;
using Gde.Economy;
using Gde.Football;

namespace Gde.Game.Story;

/// <summary>
/// The two career films (game/js/careerdebut.js): the first training after starting as a footballer, and the first
/// parcel. Each player sees their own; once per game played.
/// </summary>
internal sealed class CareerFilms(Func<PlayerId, FootballCareer?> career)
{
    public const string Football = "carriere-voetbal-start", Farm = "carriere-bezit-start";
    private readonly HashSet<(PlayerId, string)> _shown = [];

    public string? For(IEvent happened, PlayerId me)
    {
        var film = happened switch
        {
            FootballCareerChanged c when c.Player == me && career(me) is { Season: 1, Round: 0, Matches: 0 } => Football,
            ParcelBought p when p.Player == me && p.Owned == 1 => Farm,
            _ => null,
        };
        return film is not null && _shown.Add((me, film)) ? film : null;
    }
}
