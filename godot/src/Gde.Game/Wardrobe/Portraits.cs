using Gde.Core;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>
/// The pictures on the rack: one small studio takes them one after the other, so twenty tiles cost one renderer
/// and nothing once they are taken. Only what is on screen is taken, so a long list costs what is looked at.
/// Without a screen (headless) the tiles stay empty.
/// </summary>
public sealed partial class Portraits : Node
{
    private const int Frames = 2, Most = 320;
    // phones and weak graphics: smaller pictures without edge smoothing
    private static readonly bool Small = OS.HasFeature("mobile");
    private static readonly int Wide = Small ? 160 : 240, High = Small ? 200 : 300;

    private readonly Dictionary<string, Texture2D> _taken = [];
    private readonly Dictionary<string, List<TextureRect>> _waiting = [];
    private readonly List<(string Key, PersonStyle Style, Crop Crop)> _queue = [];
    private SubViewport? _studio;
    private CharacterRenderer _people = null!;
    private Camera3D _camera = null!;
    private string? _sitting;
    private int _frame;

    /// <summary>How many pictures are still to be taken for tiles on screen.</summary>
    public int Pending => (_sitting is null ? 0 : 1) + _queue.Count(q => _waiting[q.Key].Any(OnScreen));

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
                _queue.Add((key, style, crop));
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
            Size = new Vector2I(Wide, High), OwnWorld3D = true, TransparentBg = true, Msaa3D = Small ? Viewport.Msaa.Disabled : Viewport.Msaa.Msaa4X,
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

    // inside the window and inside every list that scrolls over it
    private static bool OnScreen(TextureRect rect)
    {
        if (!IsInstanceValid(rect) || !rect.IsInsideTree() || !rect.IsVisibleInTree()) return false;
        var seen = rect.GetGlobalRect();
        if (seen.Size.X <= 0) return false;
        for (var at = rect.GetParent(); at is Control parent; at = parent.GetParent())
            if (parent is ScrollContainer && !parent.GetGlobalRect().Intersects(seen)) return false;
        return rect.GetViewportRect().Intersects(seen);
    }

    // the next one somebody looks at; what only was on a page that is gone is forgotten
    private bool Next(out (string Key, PersonStyle Style, Crop Crop) next)
    {
        for (var i = 0; i < _queue.Count; i++)
        {
            var rects = _waiting[_queue[i].Key];
            if (rects.TrueForAll(r => !IsInstanceValid(r) || r.IsQueuedForDeletion()))
            {
                _waiting.Remove(_queue[i].Key);
                _queue.RemoveAt(i--);
                continue;
            }
            if (!rects.Exists(OnScreen)) continue;
            next = _queue[i];
            _queue.RemoveAt(i);
            return true;
        }
        next = default;
        return false;
    }

    public override void _Process(double delta)
    {
        if (_studio is null) return;
        if (_sitting is null)
        {
            if (!Next(out var next)) return;
            var (key, style, crop) = next;
            (_sitting, _frame) = (key, 0);
            // where to look, how much of the figure fills the picture, and how far it is turned
            var (at, tall, turn) = crop switch
            {
                Crop.Head => (1.62f, 0.55f, 0.35),
                Crop.Neck => (1.4f, 0.6f, 0.25),
                Crop.Torso => (1.22f, 0.95f, 0.25),
                Crop.Back => (1.15f, 1.05f, Math.PI - 0.5),
                Crop.Hands => (0.9f, 0.7f, 0.25),
                Crop.Shins => (0.32f, 0.75f, 0.35),
                Crop.Legs => (0.6f, 1.15f, 0.25),
                Crop.Feet => (0.16f, 0.5f, 0.7),
                _ => (0.93f, 2.05f, 0.25),
            };
            _camera.Position = new Vector3(0, at, tall / (2 * MathF.Tan(Mathf.DegToRad(12))));
            _people.Show(new PlayerId(1), new WorldPos(0, 0), Math.PI / 2 + turn, 0, style);
            _studio.RenderTargetUpdateMode = SubViewport.UpdateMode.Always;
        }
        _people.Draw(1, 0, 0, _camera, delta);
        if (++_frame <= Frames) return;
        var image = _studio.GetTexture().GetImage();
        _studio.RenderTargetUpdateMode = SubViewport.UpdateMode.Disabled;
        if (image is not null && !image.IsEmpty())
        {
            var texture = ImageTexture.CreateFromImage(image);
            if (_taken.Count >= Most) _taken.Clear();
            _taken[_sitting] = texture;
            foreach (var rect in _waiting[_sitting])
                if (IsInstanceValid(rect)) rect.Texture = texture;
        }
        _waiting.Remove(_sitting);
        _sitting = null;
    }
}
