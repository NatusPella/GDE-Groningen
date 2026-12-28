using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The inside of the taxi of the invented firm "Gele Gans" while this player rides it (game/js/ritcabine.js): dashboard,
/// screen posts, roof and a meter that runs up with the distance. A child of the camera, so it is only picture.
/// </summary>
public partial class TaxiCabinView : Node3D
{
    private const double Start = 3.4, PerKm = 2.2, Most = 99.99;

    private readonly Label3D _meter = new() { PixelSize = 0.0006f, FontSize = 64, Modulate = new Color("ffb02e"), NoDepthTest = true, RenderPriority = 2 };
    private double _metres;
    private Vector2? _last;

    public override void _Ready()
    {
        void Box(Vector3 size, Vector3 at, string colour, float tilt = 0) => AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = size },
            MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(colour), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded },
            Position = at,
            Rotation = new Vector3(0, 0, tilt),
        });
        // camera space: x to the right, y up, -z ahead
        Box(new(1.8f, 0.22f, 0.25f), new(0, -0.42f, -0.75f), "6a675f");
        Box(new(1.8f, 0.03f, 0.32f), new(0, -0.3f, -0.76f), "8a867b");
        Box(new(0.07f, 1f, 0.06f), new(-0.72f, 0.05f, -0.8f), "3e4148", -0.35f);
        Box(new(0.07f, 1f, 0.06f), new(0.72f, 0.05f, -0.8f), "3e4148", 0.35f);
        Box(new(1.5f, 0.08f, 0.2f), new(0, 0.47f, -0.75f), "e0dccf");
        Box(new(0.3f, 0.11f, 0.06f), new(0.3f, -0.24f, -0.62f), "1f2226");
        Box(new(0.22f, 0.3f, 0.12f), new(-0.4f, -0.34f, -0.55f), "786d5e");
        _meter.Position = new Vector3(0.3f, -0.24f, -0.585f);
        AddChild(_meter);
        Visible = false;
    }

    /// <summary>Shows the cab while riding; the fare counts the distance covered.</summary>
    public void Show(bool riding, double x, double y)
    {
        if (!riding)
        {
            (Visible, _metres, _last) = (false, 0, null);
            return;
        }
        var here = new Vector2((float)x, (float)y);
        // the jump in the middle of a long ride costs as well, it was driven
        if (_last is { } last) _metres += here.DistanceTo(last);
        _last = here;
        Visible = true;
        _meter.Text = Math.Min(Most, Start + PerKm * _metres / 1000).ToString("0.00", System.Globalization.CultureInfo.GetCultureInfo("nl-NL"));
    }
}
