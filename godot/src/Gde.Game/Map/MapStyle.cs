using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>
/// Map colours, one palette for the big map and the minimap (the prototype's ZEEF3, kaartkleuren.js). Yellow is only
/// for the story route and a bright red area only for danger, so churches are a dark red.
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
    public static readonly Color Church = new("8e2f28");
    public static readonly Color Road = new("ffffff");
    public static readonly Color RoadEdge = new("a08a6c");
    public static readonly Color MainRoad = new("f4a261");
    public static readonly Color MainRoadEdge = new("8a4a1c");
    public static readonly Color CyclePath = new("c8553d");
    public static readonly Color Footpath = new("b59f7e");
    public static readonly Color Rail = new("2b2822");
    public static readonly Color RailDash = new("f6ecd3");

    // pins: the tint goes with a shape and an icon, never on its own
    public static readonly Color PinCare = new("f6c7c3");
    public static readonly Color PinTransit = new("bfdde4");
    public static readonly Color PinActivity = new("dcebdd");

    public static readonly Color Player = new("18a558");
    public static readonly Color OtherPlayer = new("e86fb0");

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
