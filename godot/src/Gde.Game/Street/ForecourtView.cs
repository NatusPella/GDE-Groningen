using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// The forecourt of Bakkie Prut across the service road from the towers (game/js/thuis3d.js): the green edge round the
/// canopy, two islands with pumps and the price mast. The canopy and the shop are part of the baked world.
/// </summary>
public sealed partial class ForecourtView : Node3D
{
    private const double X = -1334.94, Y = -1060.18, ShopX = -1347.69, ShopY = -1042.86;
    private readonly double _height;

    public ForecourtView(Func<double, double, double> height, string fascia, string prices)
    {
        _height = height(X, Y);
        // along the pumps: across the line from the shop to the canopy
        var toward = new Vector2((float)(X - ShopX), (float)(Y - ShopY)).Normalized();
        Rotation = new Vector3(0, -MathF.Atan2(toward.X, -toward.Y), 0);

        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
        {
            Box(new Vector3(7.4f, 0.16f, 1.1f), new Vector3(0, 0.08f, side * 2.2f), "a7a59d");
            foreach (var along in (ReadOnlySpan<float>)[-2, 2])
            {
                Box(new Vector3(0.75f, 1.75f, 0.5f), new Vector3(along, 1.03f, side * 2.2f), "f1f2ee");
                Box(new Vector3(0.8f, 0.22f, 0.55f), new Vector3(along, 2.02f, side * 2.2f), "0f7a3a");
                Box(new Vector3(0.42f, 0.32f, 0.56f), new Vector3(along, 1.26f, side * 2.2f), "22262a");
            }
            // the green edge with its lettering along the long sides of the canopy
            Box(new Vector3(12, 0.6f, 0.08f), new Vector3(0, 5.6f, side * 4.4f), "1d5f73");
            Box(new Vector3(12, 0.08f, 0.1f), new Vector3(0, 5.34f, side * 4.4f), "e0a526");
            AddChild(new WorldSign
            {
                Text = fascia, FontSize = 96, PixelSize = 0.004f, Position = new Vector3(0, 5.62f, side * 4.46f),
                Rotation = new Vector3(0, side > 0 ? 0 : MathF.PI, 0),
            });
        }
        // the price mast at the street side, away from the shop
        Box(new Vector3(0.45f, 7, 0.35f), new Vector3(8, 3.5f, -5), "0f7a3a");
        Box(new Vector3(1.5f, 2.7f, 0.3f), new Vector3(8, 5.2f, -5), "16191c");
        foreach (var face in (ReadOnlySpan<float>)[-1, 1])
            AddChild(new WorldSign
            {
                Text = prices, FontSize = 64, PixelSize = 0.004f, Position = new Vector3(8, 5.2f, -5 + face * 0.17f),
                Rotation = new Vector3(0, face > 0 ? 0 : MathF.PI, 0),
            });
    }

    private void Box(Vector3 size, Vector3 at, string colour) => AddChild(new MeshInstance3D
    {
        Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(colour) },
    });

    /// <summary>Call every frame: the world is drawn around a moving origin.</summary>
    public void Place(double originX, double originY) => Position = new Vector3((float)(X - originX), (float)_height, (float)(Y - originY));
}
