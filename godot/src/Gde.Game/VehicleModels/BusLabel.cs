using Gde.Game.Ui;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>The text in one display of a bus (<see cref="BusDisplay"/>): it lies flat in it, nothing turns to the
/// camera and nothing hangs in the air.</summary>
internal static class BusLabel
{
    public static Label3D In(in BusDisplay.Spot spot) => new WorldSign
    {
        FontSize = 64, OutlineSize = 0, DoubleSided = false, AlphaCut = Label3D.AlphaCutMode.Discard,
        Modulate = new Color(1f, 0.72f, 0.2f),
        Transform = new Transform3D(new Basis(spot.Up.Cross(spot.Out), spot.Up, spot.Out), spot.Centre),
    };

    public static void Write(Label3D label, in BusDisplay.Spot spot, string text)
    {
        if (label.Text == text) return;
        label.Text = text;
        // as large as the display is high, smaller where a long destination would run over its edge
        var size = label.Font.GetStringSize(text, HorizontalAlignment.Left, -1, label.FontSize);
        label.PixelSize = Math.Min(spot.Height / Math.Max(1, size.Y), spot.Width / Math.Max(1, size.X));
    }
}
