using Godot;

namespace Gde.Game.Ui;

/// <summary>Names that stand in the world: the title face, ink with a paper edge, gone when far off.</summary>
public static class WorldText
{
    public static Label3D Marker(string text, float height, float pixel = 0.006f, float range = 60) => new()
    {
        Text = text, Position = new Vector3(0, height, 0), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled,
        Font = UiTheme.Condensed, FontSize = 64, PixelSize = pixel, Modulate = UiTheme.Ink, OutlineModulate = UiTheme.Paper,
        OutlineSize = 20, VisibilityRangeEnd = range,
    };
}

/// <summary>A word on a thing in the world (sign, call, board), in the face of the design.</summary>
public partial class WorldSign : Label3D
{
    public WorldSign() => Font = UiTheme.Condensed;
}
