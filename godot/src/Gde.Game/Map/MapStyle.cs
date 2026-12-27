using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>Map colours (kaartkleuren.js ZEEF3, ds-tokens.css). They belong to the map only.</summary>
public static class MapStyle
{
    public static readonly Color Meadow = new("f3ecdc");
    public static readonly Color Park = new("b8d69d");
    public static readonly Color Water = new("73b8c8");
    public static readonly Color Building = new("bc9d89");
    public static readonly Color Road = new("ffffff");
    public static readonly Color RoadEdge = new("6c5d48");
    public static readonly Color MainRoad = new("f4a261");
    public static readonly Color MainRoadEdge = new("6b3b1a");
    public static readonly Color CyclePath = new("b14f3b");
    public static readonly Color Footpath = new("8a7964");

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
