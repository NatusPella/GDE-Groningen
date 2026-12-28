using Gde.Core;
using Gde.Game.Characters;

namespace Gde.Game;

/// <summary>Another player in the room of a home, in the metres of its plan.</summary>
public readonly record struct RoomGuest(PlayerId Id, PersonStyle Style, string Name, double X, double Z, double Heading, double Speed);
