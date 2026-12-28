using Gde.Core;
using Gde.Game.Multiplayer;

namespace Gde.Game;

public sealed partial class GameSession
{
    /// <summary>Who is invited into whose home.</summary>
    public HomeRoomSystem HomeRooms { get; } = new();

    /// <summary>
    /// Do two players see each other: on the same floor of the same building (or both downstairs or outside) and in
    /// the same home room, or both in none. A guest only knows the floors; who is at home it asks of the snapshot.
    /// </summary>
    public bool SameSpace(PlayerId a, PlayerId b) => Interiors.Storey(a) == Interiors.Storey(b) && HomeOf(a) == HomeOf(b);

    private string HomeOf(PlayerId player) => Homes.TryGet(player, out var stand) ? stand.Room : "";
}
