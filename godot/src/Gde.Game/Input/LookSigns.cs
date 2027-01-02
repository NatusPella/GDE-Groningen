namespace Gde.Game.Controls;

/// <summary>
/// Which way looking turns, for every device and every view: yaw grows turning left, pitch grows looking down (the camera
/// behind the player). A view with other signs converts here and nowhere else.
/// </summary>
public static class LookSigns
{
    private const double DragYaw = 0.005, DragPitch = 0.004, MouseRadians = 0.003, StickYaw = 2.6, StickPitch = 1.8;

    /// <summary>A finger over the screen. The invert settings are for the mouse and the right stick only.</summary>
    public static (double Yaw, double Pitch) Drag(double x, double y) => (-x * DragYaw, y * DragPitch);

    public static (double Yaw, double Pitch) Mouse(double x, double y, InputOptions o) =>
        (-x * MouseRadians * o.MouseSensitivity, y * MouseRadians * o.MouseSensitivity * (o.InvertY ? -1 : 1));

    public static (double Yaw, double Pitch) Stick(double x, double y, InputOptions o, double delta) =>
        (-x * StickYaw * o.LookSensitivity * delta, y * StickPitch * o.LookSensitivity * delta * (o.InvertY ^ o.InvertPadY ? -1 : 1));

    /// <summary>The same turn for a head in a seat, which counts to the right and up.</summary>
    public static (double Right, double Up) Head(double yaw, double pitch) => (-yaw, -pitch);
}
