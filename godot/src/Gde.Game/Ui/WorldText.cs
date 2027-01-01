using Godot;

namespace Gde.Game.Ui;

/// <summary>Names that stand in the world: the title face, ink with a paper edge, gone when far off.</summary>
public static class WorldText
{
    public static Label3D Marker(string text, float height, float pixel = 0.006f, float range = 60) => new WorldMarker(pixel)
    {
        Text = text, Position = new Vector3(0, height, 0), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled,
        Font = UiTheme.Condensed, FontSize = 64, PixelSize = pixel, Modulate = UiTheme.Ink, OutlineModulate = UiTheme.Paper,
        OutlineSize = 20, VisibilityRangeEnd = range,
    };
}

/// <summary>A marker or a balloon that shrinks as the camera comes close, so that it never covers the view (#1973).</summary>
public sealed partial class WorldMarker(float pixel) : Label3D
{
    public WorldMarker() : this(0.006f) { }

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree() || GetViewport().GetCamera3D() is not { } camera) return;
        var size = pixel * (float)Gde.Ui.LabelScale.Marker(camera.GlobalPosition.DistanceTo(GlobalPosition), camera.Fov,
            GetViewport().GetVisibleRect().Size.Y, FontSize * pixel);
        if (!Mathf.IsEqualApprox(size, PixelSize)) PixelSize = size;
    }
}

/// <summary>A word on a thing in the world (sign, call, board), in the face of the design.</summary>
public partial class WorldSign : Label3D
{
    /// <summary>A name that turns to the camera is read from close by; farther off it floats as loose white text (#1973).</summary>
    private const float NameRange = 45;

    public WorldSign() => Font = UiTheme.Condensed;

    public override void _Ready()
    {
        if (Billboard == BaseMaterial3D.BillboardModeEnum.Enabled && VisibilityRangeEnd == 0) VisibilityRangeEnd = NameRange;
    }
}
