using Gde.Game.Controls;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Photo;

/// <summary>
/// The photo mode (game/js/fotomodus.js): a free camera near the player, a filter over the picture, depth of field, the
/// position of the sun, a postcard frame and a photo saved on this computer. Everything else on screen is hidden. Nothing
/// leaves the computer, and the sun only moves in the picture of this player: the clock of the game stays as it is.
/// </summary>
public partial class PhotoMode : Node
{
    private const float Leash = 60, Slow = 6, Fast = 18;
    private const double Turn = 0.003;

    // the blocks along the bottom: the word, the key on a keyboard and the mouse, and on a pad (empty: a pad cannot)
    private static readonly (string Word, string Key, string Pad)[] Keys =
    [
        ("walk", "{WASD}", "lstick"), ("look", "{MOUSE}", "rstick"), ("up", "{SPATIE}", ""), ("down", "input.key.ctrl", ""),
        ("faster", "input.key.shift", ""), ("zoom", "{WHEEL}", ""), ("shot", "{LMB}", "a"), ("filter", "F", "x"), ("blur", "R", "up"),
        ("sun", "Q / E", "lb"), ("card", "C", "down"), ("hide", "B", "y"),
        ("home", "H", ""), ("folder", "O", "view"), ("stop", "{ESC}", "b"),
    ];

    private static readonly (string Name, float Saturation, float Contrast, float Brightness, float Sepia, float Hue)[] Filters =
    [
        ("photo.filter.none", 1, 1, 1, 0, 0), ("photo.filter.summer", 1.25f, 1.05f, 1.04f, 0.12f, 0), ("photo.filter.card", 1.4f, 0.95f, 1.08f, 0, -6),
        ("photo.filter.old", 1, 1.1f, 0.98f, 0.7f, 0), ("photo.filter.gray", 0, 1.15f, 1, 0, 0), ("photo.filter.golden", 1.5f, 1, 1.06f, 0.3f, -12),
        ("photo.filter.flat", 0.9f, 1.2f, 1, 0, 0),
    ];

    private const string Shader = """
        shader_type canvas_item;
        uniform sampler2D screen : hint_screen_texture, filter_nearest;
        uniform float saturation = 1.0;
        uniform float contrast = 1.0;
        uniform float brightness = 1.0;
        uniform float sepia = 0.0;
        uniform float hue = 0.0;
        void fragment() {
            vec3 c = texture(screen, SCREEN_UV).rgb;
            float a = radians(hue), k = 0.57735;
            c = c * cos(a) + cross(vec3(k), c) * sin(a) + vec3(k) * dot(vec3(k), c) * (1.0 - cos(a));
            c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, saturation);
            vec3 brown = vec3(dot(c, vec3(0.393, 0.769, 0.189)), dot(c, vec3(0.349, 0.686, 0.168)), dot(c, vec3(0.272, 0.534, 0.131)));
            c = mix(c, brown, sepia);
            COLOR = vec4((c - 0.5) * contrast * brightness + 0.5 * brightness, 1.0);
        }
        """;

    // depth of field: how much goes soft behind (and, at the strongest, in front of) the player
    private static readonly (string Name, float Amount, bool Near)[] Blurs =
        [("photo.blur.off", 0, false), ("photo.blur.soft", 0.06f, false), ("photo.blur.strong", 0.14f, true)];
    private const double SunStep = 0.5;

    private readonly List<CanvasLayer> _hidden = [];
    private Func<string, string> _text = null!;
    private Camera3D _camera = null!;
    private Node _root = null!;
    private CanvasLayer _overlay = null!;
    private ShaderMaterial _paint = null!;
    private Label _note = null!;
    private HFlowContainer _help = null!;
    private Control _card = null!;
    private readonly CameraAttributesPractical _lens = new();
    private Vector3 _subject;
    private int _blur;
    private double _clockHour;

    /// <summary>The hour the sun of the picture stands at; null follows the clock of the game.</summary>
    public double? SunHour { get; private set; }
    private bool _pad;
    private Vector3 _home, _at;
    private float _yaw, _pitch, _fov;
    private int _filter;
    private double _noteLeft;

    public bool Active { get; private set; }

    public static PhotoMode Create(Node root, Func<string, string> text) => new() { _root = root, _text = text };

    public override void _Ready()
    {
        AddChild(_camera = new Camera3D { Near = 0.2f, Far = 32000 });
        AddChild(_overlay = new CanvasLayer { Layer = 20, Visible = false });
        _paint = new ShaderMaterial { Shader = new Shader { Code = Shader } };
        var filter = new ColorRect { Material = _paint, MouseFilter = Control.MouseFilterEnum.Ignore };
        _overlay.AddChild(filter);
        filter.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        _overlay.AddChild(_card = Postcard(_text("photo.card.greeting")));
        _overlay.AddChild(_help = new HFlowContainer { Theme = UiTheme.Theme, Alignment = FlowContainer.AlignmentMode.Center,
            MouseFilter = Control.MouseFilterEnum.Ignore });
        _help.AddThemeConstantOverride("h_separation", 15);
        _help.AddThemeConstantOverride("v_separation", 12);
        _help.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.BottomWide, Control.LayoutPresetMode.Minsize, 24);
        _help.GrowVertical = Control.GrowDirection.Begin;
        _overlay.AddChild(_note = Caption(Control.LayoutPreset.CenterTop, UiTheme.ButtonSize));
        UiTheme.Face(_note, "font", UiTheme.Condensed);
        // the camera sign stands before what the mode says
        var plate = UiTheme.Sheet(UiTheme.Paper, 3);
        (plate.ContentMarginLeft, plate.ContentMarginRight) = (56, 16);
        UiTheme.State(_note, "normal", plate);
        var sign = Icons.Picture("camera", 32);
        _note.AddChild(sign);
        sign.Position = new Vector2(14, 10);
    }

    private static Label Caption(Control.LayoutPreset where, int size)
    {
        // ink on a paper strip, like every other screen
        var label = new Label { Theme = UiTheme.Theme };
        UiTheme.SetSize(label, size);
        UiTheme.State(label, "normal", UiTheme.Sheet(UiTheme.Paper, 3));
        label.SetAnchorsAndOffsetsPreset(where, Control.LayoutPresetMode.KeepSize, 24);
        label.GrowVertical = Control.GrowDirection.End;
        label.GrowHorizontal = Control.GrowDirection.Both;
        return label;
    }

    // a white border with a greeting, as on a postcard; part of the picture, so it lies under the help
    private static Control Postcard(string greeting)
    {
        var card = new Control { Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore, Theme = UiTheme.Theme };
        card.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var words = new Label { Text = greeting, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
        UiTheme.Face(words, "font", UiTheme.Condensed);
        UiTheme.Tint(words, "font_color", UiTheme.Ink);
        UiTheme.Tint(words, "font_shadow_color", UiTheme.Pink);
        card.AddChild(words);
        float Edge() => Mathf.Round(card.Size.Y * 0.035f);
        float Foot() => Mathf.Round(card.Size.Y * 0.14f);
        card.Resized += () =>
        {
            var size = (int)(card.Size.Y * 0.075f);
            UiTheme.SetSize(words, Math.Max(8, size));
            words.AddThemeConstantOverride("shadow_offset_x", Math.Max(1, size / 20));
            words.AddThemeConstantOverride("shadow_offset_y", Math.Max(1, size / 24));
            words.Position = new Vector2(0, card.Size.Y - Foot());
            words.Size = new Vector2(card.Size.X, Foot());
            card.QueueRedraw();
        };
        card.Draw += () =>
        {
            var (w, h, edge, foot) = (card.Size.X, card.Size.Y, Edge(), Foot());
            card.DrawRect(new Rect2(0, 0, w, edge), UiTheme.Paper);
            card.DrawRect(new Rect2(0, 0, edge, h), UiTheme.Paper);
            card.DrawRect(new Rect2(w - edge, 0, edge, h), UiTheme.Paper);
            card.DrawRect(new Rect2(0, h - foot, w, foot), UiTheme.Paper);
            card.DrawRect(new Rect2(edge, edge, w - 2 * edge, h - edge - foot), UiTheme.Ink, false, 2);
        };
        return card;
    }

    /// <summary>Starts the mode; the subject is who the lens keeps sharp, the hour that of the clock.</summary>
    public void Enter(Camera3D from, Vector3 subject, double hour)
    {
        if (Active) return;
        Active = true;
        (_home, _at, _fov, _filter) = (from.GlobalPosition, from.GlobalPosition, from.Fov, 0);
        (_subject, _clockHour, _blur, SunHour, _card.Visible) = (subject, hour, 0, null, false);
        Focus();
        var forward = -from.GlobalBasis.Z;
        (_yaw, _pitch) = (Mathf.Atan2(-forward.X, -forward.Z), Mathf.Asin(forward.Y));
        _camera.MakeCurrent();
        _overlay.Visible = true;
        _pad = GameInput.Shared?.Device == Controls.InputDevice.Pad;
        Blocks();
        _help.Visible = true;
        Hide(_root);
        Apply();
        Say(_text("photo.on"));
    }

    // one block for every key: the cap as this device shows it and a word or two
    private void Blocks()
    {
        foreach (var child in _help.GetChildren())
        {
            _help.RemoveChild(child);
            child.QueueFree();
        }
        if (GameInput.Shared?.Glyphs is not { } glyphs) return;
        // one strip: the keys that move the camera share one word, the rest has its own
        var card = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        var sheet = UiTheme.Sheet(UiTheme.Paper, 6);
        sheet.ContentMarginTop = sheet.ContentMarginBottom = 9;
        UiTheme.Panel(card, sheet);
        // one strip that folds over two lines when the screen is too narrow for it
        var strip = new HFlowContainer { MouseFilter = Control.MouseFilterEnum.Ignore, Alignment = FlowContainer.AlignmentMode.Center };
        strip.AddThemeConstantOverride("h_separation", 30);
        strip.AddThemeConstantOverride("v_separation", 9);
        card.AddChild(strip);
        var move = UiTheme.Row(4);
        strip.AddChild(move);
        foreach (var (word, key, pad) in Keys)
        {
            if (_pad && pad.Length == 0) continue;
            var moving = word is "walk" or "look" or "up" or "down" or "faster" or "zoom";
            var row = moving ? move : UiTheme.Row(9);
            foreach (var cap in (key == "{WASD}" && !_pad ? Cap(glyphs, key).Split(' ') : [Cap(glyphs, _pad ? pad : key)]))
                row.AddChild(UiTheme.KeyCap(cap));
            if (moving) continue;
            row.AddChild(UiTheme.Label(_text($"photo.key.{word}"), UiTheme.TextSize, true));
            strip.AddChild(row);
        }
        move.AddChild(UiTheme.Label(_text("photo.key.camera"), UiTheme.TextSize, true));
        // the plate takes the width of the screen, so the strip knows where to fold
        _help.AddChild(card);
    }

    private string Cap(Glyphs glyphs, string code)
    {
        if (code.StartsWith("input.", StringComparison.Ordinal)) return _text(code);
        if (!_pad) return code.StartsWith('{') ? glyphs.Expand(code, _text) : code;
        if (code is "lstick" or "rstick") return _text($"input.pad.{code}");
        // the mode reads the buttons where they sit, so a swapped pad is asked for the other one
        return Glyphs.Word(glyphs.Of(new InputCode(CodeKind.Pad, Glyphs.Physical(code, glyphs.Layout))), _text);
    }

    // the blocks follow what was touched last
    private void Device(bool pad)
    {
        if (pad == _pad) return;
        _pad = pad;
        Blocks();
    }

    // everything that is drawn over the world, except our own
    private void Hide(Node node)
    {
        if (node == this) return;
        if (node is CanvasLayer { Visible: true } layer)
        {
            layer.Visible = false;
            _hidden.Add(layer);
            return;
        }
        foreach (var child in node.GetChildren()) Hide(child);
    }

    public void Leave(Camera3D back)
    {
        if (!Active) return;
        Active = false;
        _overlay.Visible = false;
        SunHour = null;
        foreach (var layer in _hidden)
            if (IsInstanceValid(layer)) layer.Visible = true;
        _hidden.Clear();
        back.MakeCurrent();
    }

    public event Action? Leaving;

    /// <summary>The camera of a photo just taken, with the width over the height of the picture.</summary>
    public event Action<Camera3D, float>? Shot;

    // before anything else reads input: a click here must not throw a punch in the game
    public override void _Input(InputEvent happened)
    {
        if (!Active) return;
        GetViewport().SetInputAsHandled();
        if (Handle(happened)) Leaving?.Invoke();
    }

    /// <summary>True when the mode is to be left.</summary>
    private bool Handle(InputEvent happened)
    {
        if (happened is InputEventJoypadButton { Pressed: true } or InputEventJoypadMotion { AxisValue: > 0.5f or < -0.5f }) Device(true);
        else if (happened is InputEventKey or InputEventMouseButton or InputEventMouseMotion) Device(false);
        if (happened is InputEventMouseMotion motion)
        {
            _yaw -= (float)(motion.Relative.X * Turn);
            _pitch = Mathf.Clamp(_pitch - (float)(motion.Relative.Y * Turn), -1.4f, 1.4f);
            return false;
        }
        if (happened is InputEventMouseButton { Pressed: true } button)
        {
            if (button.ButtonIndex == MouseButton.WheelUp) _fov = Mathf.Max(20, _fov - 4);
            else if (button.ButtonIndex == MouseButton.WheelDown) _fov = Mathf.Min(100, _fov + 4);
            else if (button.ButtonIndex == MouseButton.Left) Shoot();
            return false;
        }
        var key = happened is InputEventKey { Pressed: true, Echo: false } k ? k.PhysicalKeycode : Key.None;
        var pad = happened is InputEventJoypadButton { Pressed: true } j ? j.ButtonIndex : JoyButton.Invalid;
        if (key is Key.Escape or Key.F8 || pad is JoyButton.B or JoyButton.Start) return true;
        if (key == Key.F || pad == JoyButton.X)
        {
            _filter = (_filter + 1) % Filters.Length;
            Apply();
            Say(_text(Filters[_filter].Name));
        }
        else if (key == Key.Enter || pad == JoyButton.A) Shoot();
        else if (key == Key.R || pad == JoyButton.DpadUp)
        {
            _blur = (_blur + 1) % Blurs.Length;
            Focus();
            Say(_text(Blurs[_blur].Name));
        }
        else if (key == Key.Q || pad == JoyButton.LeftShoulder) Sun(-SunStep);
        else if (key == Key.E || pad == JoyButton.RightShoulder) Sun(SunStep);
        else if (key == Key.C || pad == JoyButton.DpadDown) _card.Visible = !_card.Visible;
        else if (key == Key.B || pad == JoyButton.Y) _help.Visible = !_help.Visible;
        else if (key == Key.H) _at = _home;
        else if (key == Key.O || pad == JoyButton.Back)
        {
            DirAccess.MakeDirRecursiveAbsolute(Folder);
            OS.ShellOpen(Folder);
        }
        return false;
    }

    private void Sun(double step)
    {
        // on the half hour, round the clock
        var hour = Math.Round(((SunHour ?? _clockHour) + step) / SunStep) * SunStep;
        SunHour = (hour % 24 + 24) % 24;
        var minutes = (int)Math.Round(SunHour.Value * 60);
        Say(string.Format(_text("photo.sun"), $"{minutes / 60:00}:{minutes % 60:00}"));
    }

    // the lens keeps what is at the distance of the player sharp, also while the camera moves
    private void Focus()
    {
        var (_, amount, near) = Blurs[_blur];
        _camera.Attributes = _blur == 0 ? null : _lens;
        if (_blur == 0) return;
        var forward = -_camera.GlobalBasis.Z;
        var distance = (_subject - _camera.GlobalPosition).Dot(forward);
        // looking away from the player: sharp at a comfortable distance
        if (distance < 2) distance = 12;
        (_lens.DofBlurAmount, _lens.DofBlurFarEnabled, _lens.DofBlurNearEnabled) = (amount, true, near);
        (_lens.DofBlurFarDistance, _lens.DofBlurFarTransition) = (distance * 1.3f, distance);
        (_lens.DofBlurNearDistance, _lens.DofBlurNearTransition) = (distance * 0.6f, distance * 0.3f);
    }

    private void Apply()
    {
        var f = Filters[_filter];
        _paint.SetShaderParameter("saturation", f.Saturation);
        _paint.SetShaderParameter("contrast", f.Contrast);
        _paint.SetShaderParameter("brightness", f.Brightness);
        _paint.SetShaderParameter("sepia", f.Sepia);
        _paint.SetShaderParameter("hue", f.Hue);
    }

    private void Say(string text)
    {
        (_note.Text, _note.Visible, _noteLeft) = (text, true, 2.5);
    }

    // a fixed folder in the Pictures of the computer, as in the desktop app (desktop/fotomap.cjs)
    internal static string Folder => OS.GetSystemDir(OS.SystemDir.Pictures) is { Length: > 0 } pictures
        ? pictures + "/GDE Groningen"
        : ProjectSettings.GlobalizePath("user://fotos");

    // the text of the mode is not part of the picture: it is taken one frame later
    private async void Shoot()
    {
        var (help, note) = (_help.Visible, _note.Visible);
        _help.Visible = _note.Visible = false;
        // whatever came up since the mode was entered stays out of the picture too
        Hide(_root);
        await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        var image = GetViewport().GetTexture().GetImage();
        _help.Visible = help;
        _note.Visible = note;
        DirAccess.MakeDirRecursiveAbsolute(Folder);
        Shot?.Invoke(_camera, (float)image.GetWidth() / image.GetHeight());
        var file = $"{Folder}/gde-{DateTime.Now:yyyyMMdd-HHmmss-fff}.png";
        Say(image.SavePng(file) == Error.Ok ? _text("photo.saved") : _text("photo.failed"));
    }

    public override void _Process(double delta)
    {
        if (!Active) return;
        if (_noteLeft > 0 && (_noteLeft -= delta) <= 0) _note.Visible = false;
        var move = Vector3.Zero;
        var turned = new Basis(Vector3.Up, _yaw);
        if (Godot.Input.IsPhysicalKeyPressed(Key.W)) move -= turned.Z;
        if (Godot.Input.IsPhysicalKeyPressed(Key.S)) move += turned.Z;
        if (Godot.Input.IsPhysicalKeyPressed(Key.A)) move -= turned.X;
        if (Godot.Input.IsPhysicalKeyPressed(Key.D)) move += turned.X;
        move += turned.X * Stick(JoyAxis.LeftX) + turned.Z * Stick(JoyAxis.LeftY);
        if (Godot.Input.IsPhysicalKeyPressed(Key.Space)) move += Vector3.Up;
        if (Godot.Input.IsPhysicalKeyPressed(Key.Ctrl)) move += Vector3.Down;
        var speed = Godot.Input.IsPhysicalKeyPressed(Key.Shift) ? Fast : Slow;
        _at += move * speed * (float)delta;
        _at = _home + (_at - _home).LimitLength(Leash);
        _yaw -= Stick(JoyAxis.RightX) * 2 * (float)delta;
        _pitch = Mathf.Clamp(_pitch - Stick(JoyAxis.RightY) * 1.5f * (float)delta, -1.4f, 1.4f);
        _camera.Position = _at;
        _camera.Rotation = new Vector3(_pitch, _yaw, 0);
        _camera.Fov = _fov;
        if (_blur != 0) Focus();
    }

    private static float Stick(JoyAxis axis)
    {
        var value = Godot.Input.GetJoyAxis(0, axis);
        return Math.Abs(value) < 0.2f ? 0 : value;
    }
}
