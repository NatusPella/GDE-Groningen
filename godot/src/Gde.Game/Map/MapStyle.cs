using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>
/// Map colours, one palette for the big map and the minimap (the prototype's ZEEF3, kaartkleuren.js). Yellow is only
/// for the story route and a red area only for danger.
/// </summary>
public static class MapStyle
{
    /// <summary>The land of the province.</summary>
    public static readonly Color Meadow = new("f6ecd3");
    public static readonly Color Field = new("dfe6b4");
    public static readonly Color Park = new("a5cf8b");
    public static readonly Color Wood = new("6fae72");
    public static readonly Color Water = new("58aecb");
    public static readonly Color WaterEdge = new("1f6d8c");
    /// <summary>Outside the province: the sea and the neighbouring land.</summary>
    public static readonly Color Sea = new("8fcbdc");
    public static readonly Color Outside = new("ddd3ba");
    public static readonly Color[] Houses = [new("e8c6ad"), new("e2bba2"), new("ecccb2"), new("dfbdac"), new("e6caa6")];
    public static readonly Color Church = new("8d6556");
    public static readonly Color Road = new("ffffff");
    public static readonly Color RoadEdge = new("a08a6c");
    public static readonly Color MainRoad = new("f4a261");
    public static readonly Color MainRoadEdge = new("8a4a1c");
    public static readonly Color CyclePath = new("c8553d");
    public static readonly Color Footpath = new("b59f7e");
    public static readonly Color Rail = new("2b2822");
    public static readonly Color RailDash = new("f6ecd3");

    // badges: one fill per category; the shape and the sign say the same, so colour is never the only cue
    public static readonly Color Mission = new("f08a24");
    public static readonly Color Job = new("6a3fa0");
    public static readonly Color Activity = new("0b7a75");
    public static readonly Color Vehicle = new("2f9e5b");
    public static readonly Color Food = new("f4cf8e");
    public static readonly Color Service = new("c4d2dc");
    public static readonly Color PinCare = new("b8322c");
    public static readonly Color PinTransit = new("1f5c99");
    public static readonly Color PinTaken = new("cfc8b8");
    /// <summary>The halo of a name on the land.</summary>
    public static readonly Color Halo = new("f5efe0");
    public static readonly Color Police = new("e8505b");

    /// <summary>Another player when the game has not given colours yet.</summary>
    public static Color OtherSeat(Gde.Core.PlayerId player) => new((uint)(Gde.Moves.ColourSystem.Colours[(player.Value - 1 + 8) % 8] << 8 | 0xff));

    public static readonly Color Player = new("18a558");

    public static readonly Color Paper = new("f5efe0");
    public static readonly Color Ink = new("1d1b17");
    public static readonly Color Cream = new("f0ede4");
    public static readonly Color Green = new("0e6b3c");
    public static Color LightGreen => UiTheme.MarkOk;
    public static readonly Color Glass = new("12251a");
    /// <summary>Your own goal: always dashed as well, never colour alone.</summary>
    public static Color OwnRoute => UiTheme.MarkUser;
    public static Color Danger => UiTheme.MarkDanger;
}
