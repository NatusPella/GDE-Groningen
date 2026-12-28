using Godot;

namespace Gde.Game.Ui.Shops;

/// <summary>
/// A product as a thing that turns (game/js/shopmodels3d.js, spullen3d.js): its own picture cut out and given
/// thickness, so every article in shop and bag is recognisably itself from every side.
/// </summary>
public sealed partial class ItemPreviewView(Texture2D picture) : SubViewportContainer
{
    private const int Layers = 14;
    private const float Thickness = 0.16f, Height = 1.6f;

    private readonly Node3D _turntable = new();
    private double _turn;

    public override void _Ready()
    {
        Stretch = true;
        CustomMinimumSize = new Vector2(0, 240);
        MouseFilter = MouseFilterEnum.Ignore;
        var viewport = new SubViewport { OwnWorld3D = true, TransparentBg = true, RenderTargetUpdateMode = SubViewport.UpdateMode.Always };
        Atmosphere.EdgeSmoothing.Apply(viewport);
        AddChild(viewport);
        viewport.AddChild(_turntable);
        var pixel = Height / Math.Max(picture.GetWidth(), picture.GetHeight());
        for (var i = 0; i < Layers; i++)
        {
            var face = i is 0 or Layers - 1;
            _turntable.AddChild(new Sprite3D
            {
                Texture = picture,
                PixelSize = pixel,
                Position = new Vector3(0, 0, Thickness * (i / (Layers - 1f) - 0.5f)),
                // the layers between the two faces are the sides of the thing
                Modulate = face ? Colors.White : new Color(0.55f, 0.55f, 0.55f),
                AlphaCut = SpriteBase3D.AlphaCutMode.Discard,
                DoubleSided = true,
            });
        }
        var camera = new Camera3D { Fov = 35, Position = new Vector3(0, 0.25f, 3) };
        viewport.AddChild(camera);
        camera.LookAtFromPosition(camera.Position, Vector3.Zero);
    }

    public override void _Process(double delta)
    {
        _turn += delta * 0.9;
        // swings to and fro, so the front is what one mostly sees
        _turntable.Rotation = new Vector3(0, (float)Math.Sin(_turn) * 0.9f, 0);
    }
}
