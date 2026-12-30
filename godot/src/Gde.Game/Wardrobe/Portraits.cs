using Gde.Core;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>
/// The pictures on the rack: one small studio takes them one after the other, so twenty tiles cost one renderer
/// and nothing once they are taken. Without a screen (headless) the tiles stay empty.
/// </summary>
public sealed partial class Portraits : Node
{
    private const int Frames = 2, Wide = 240, High = 300;

    private readonly Dictionary<string, Texture2D> _taken = [];
    private readonly Dictionary<string, List<TextureRect>> _waiting = [];
    private readonly Queue<(string Key, PersonStyle Style, Crop Crop)> _queue = [];
    private SubViewport? _studio;
    private CharacterRenderer _people = null!;
    private Camera3D _camera = null!;
    private string? _sitting;
    private int _frame;

    public TextureRect Picture(PersonStyle style, Crop crop)
    {
        var picture = new TextureRect
        {
            ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered,
            MouseFilter = Control.MouseFilterEnum.Ignore,
        };
        var key = $"{style.Key}|{crop}";
        if (_taken.TryGetValue(key, out var taken)) picture.Texture = taken;
        else
        {
            if (!_waiting.TryGetValue(key, out var rects))
            {
                _waiting[key] = rects = [];
                _queue.Enqueue((key, style, crop));
            }
            rects.Add(picture);
        }
        return picture;
    }

    public override void _Ready()
    {
        if (DisplayServer.GetName() == "headless") return;
        AddChild(_studio = new SubViewport
        {
            Size = new Vector2I(Wide, High), OwnWorld3D = true, TransparentBg = true, Msaa3D = Viewport.Msaa.Msaa4X,
            RenderTargetUpdateMode = SubViewport.UpdateMode.Disabled,
        });
        _studio.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment { AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.65f, 0.66f, 0.72f) },
        });
        _studio.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.6f, 0.5f, 0), LightEnergy = 1.1f });
        _camera = new Camera3D { Fov = 24 };
        _studio.AddChild(_camera);
        _studio.AddChild(_people = CharacterRenderer.Create());
        // a still picture must not catch a blink
        _people.HoldEyesOpen();
    }

    public override void _Process(double delta)
    {
        if (_studio is null) return;
        if (_sitting is null)
        {
            if (_queue.Count == 0) return;
            var (key, style, crop) = _queue.Dequeue();
            (_sitting, _frame) = (key, 0);
            // where to look and how much of the figure fills the picture
            var (at, tall) = crop switch
            {
                Crop.Head => (1.62f, 0.55f),
                Crop.Torso => (1.22f, 0.95f),
                Crop.Legs => (0.6f, 1.15f),
                Crop.Feet => (0.18f, 0.55f),
                _ => (0.93f, 2.05f),
            };
            _camera.Position = new Vector3(0, at, tall / (2 * MathF.Tan(Mathf.DegToRad(12))));
            _people.Show(new PlayerId(1), new WorldPos(0, 0), Math.PI / 2 + 0.25, 0, style);
            _studio.RenderTargetUpdateMode = SubViewport.UpdateMode.Always;
        }
        _people.Draw(1, 0, 0, _camera, delta);
        if (++_frame <= Frames) return;
        var image = _studio.GetTexture().GetImage();
        _studio.RenderTargetUpdateMode = SubViewport.UpdateMode.Disabled;
        if (image is not null && !image.IsEmpty())
        {
            var texture = ImageTexture.CreateFromImage(image);
            _taken[_sitting] = texture;
            foreach (var rect in _waiting[_sitting])
                if (IsInstanceValid(rect)) rect.Texture = texture;
        }
        _waiting.Remove(_sitting);
        _sitting = null;
    }
}
