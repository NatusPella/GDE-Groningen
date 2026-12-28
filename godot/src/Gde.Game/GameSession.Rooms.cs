using Gde.Core;
using Gde.Game.Multiplayer;

namespace Gde.Game;

public sealed partial class GameSession
{
    /// <summary>Who is inside which home, and who is invited.</summary>
    public HomeRoomSystem HomeRooms { get; } = new();

    /// <summary>
    /// Do two players see each other: on the same floor of the same building (or both downstairs or outside) and in
    /// the same home room, or both in none. The same on the host and on a guest.
    /// </summary>
    public bool SameSpace(PlayerId a, PlayerId b) => Interiors.Storey(a) == Interiors.Storey(b) && HomeRooms.RoomOf(a) == HomeRooms.RoomOf(b);
}
