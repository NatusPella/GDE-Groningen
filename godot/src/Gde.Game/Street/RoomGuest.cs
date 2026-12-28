using Gde.Core;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Street;

/// <summary>Another player in the room of a home, in the metres of its plan.</summary>
public readonly record struct RoomGuest(PlayerId Id, PersonStyle Style, string Name, Color Colour, bool Tessa, double X, double Z, double Heading, double Speed)
{
    internal static Label3D Tag(RoomGuest guest) => new()
    {
        Text = guest.Name, Modulate = guest.Colour, Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.004f, OutlineSize = 10,
    };
}
