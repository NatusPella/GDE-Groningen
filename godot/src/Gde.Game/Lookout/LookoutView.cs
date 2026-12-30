using Gde.Core;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Gde.Places;
using Godot;

namespace Gde.Game.Lookout;

/// <summary>
/// Looking out from a viewpoint, on this screen only: a slow sweep that any key or a move of the mouse ends, then
/// looking about freely, with the names of places far away. The player keeps standing where they were.
/// </summary>
public partial class LookoutView : Node
{
    private const double SweepSeconds = 40, MouseSkip = 6, ShortestMark = 150;
    // further than this the haze has taken a place: its name is small and pale
    private const double BeyondSight = 7000, FadePerSecond = 2.5;
    private const int MostNames = 5;
    private const float Leader = 46, UnderTitle = 100, Apart = 14;
    private const float EyeDeck = 1.7f, DeckMargin = 1.4f;

    // nothing is closer than the railing: a farther near plane keeps the distance from flickering
    private readonly Camera3D _camera = new() { Near = 0.4f, Far = 32000 };
    private readonly CanvasLayer _overlay = new() { Layer = 19, Visible = false };
    private readonly ColorRect _fade = new() { Color = Colors.Black, MouseFilter = Control.MouseFilterEnum.Ignore };
    private readonly List<CanvasLayer> _hidden = [];
    private readonly List<Pointer> _marks = [];
    private Label _title = null!, _note = null!, _help = null!;
    private Func<string, string> _text = null!;
    private Node _root = null!;
    private MeshInstance3D? _deck;
    private double _yaw, _pitch, _sweep, _noteLeft, _mouse;
    private float _fov;
    private bool _pad;

    public Viewpoint? At { get; private set; }
    public bool Active => At is not null;
    public bool Sweeping => _sweep > 0;
    public IReadOnlyList<ViewMark> Marks { get; set; } = [];

    public static LookoutView Create(Node root, Func<string, string> text) => new() { _root = root, _text = text };

    public override void _Ready()
    {
        AddChild(_camera);
        AddChild(_overlay);
        _overlay.AddChild(_title = Caption(Control.LayoutPreset.CenterTop, UiTheme.ButtonSize));
        _overlay.AddChild(_note = Caption(Control.LayoutPreset.Center, UiTheme.TextSize));
        _overlay.AddChild(_help = Caption(Control.LayoutPreset.CenterBottom, UiTheme.TextSize));
        _note.OffsetTop += 220;
        _note.OffsetBottom += 220;
        _overlay.AddChild(_fade);
        _fade.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
    }

    private static Label Caption(Control.LayoutPreset where, int size)
    {
        var label = new Label { Theme = UiTheme.Theme, MouseFilter = Control.MouseFilterEnum.Ignore };
        UiTheme.SetSize(label, size);
        UiTheme.State(label, "normal", UiTheme.Sheet(UiTheme.Paper, 3));
        label.SetAnchorsAndOffsetsPreset(where, Control.LayoutPresetMode.KeepSize, 24);
        label.GrowVertical = where == Control.LayoutPreset.CenterBottom ? Control.GrowDirection.Begin : Control.GrowDirection.End;
        label.GrowHorizontal = Control.GrowDirection.Both;
        return label;
    }

    public void Enter(Viewpoint view)
    {
        if (Active) return;
        At = view;
        (_yaw, _pitch, _fov, _sweep, _mouse) = (view.Face, view.Kind == "walk" ? -0.02 : -0.1, 70, SweepSeconds, 0);
        _pad = GameInput.Shared?.Device == InputDevice.Pad;
        _title.Text = _text("lookout.view." + view.Id);
        _note.Visible = false;
        Help();
        _overlay.Visible = true;
        _fade.Modulate = Colors.White;
        Hide(_root);
        _camera.MakeCurrent();
    }

    public void Leave(Camera3D back)
    {
        if (!Active) return;
        At = null;
        _overlay.Visible = false;
        _deck?.QueueFree();
        _deck = null;
        foreach (var name in _marks) name.Fade(0);
        foreach (var layer in _hidden)
            if (IsInstanceValid(layer)) layer.Visible = true;
        _hidden.Clear();
        back.MakeCurrent();
    }

    /// <summary>Stops the sweep and looks this way; for pictures.</summary>
    public void Aim(double yaw, double? pitch = null)
    {
        (_yaw, _sweep, _pitch) = (yaw, 0, pitch ?? _pitch);
        Help();
    }

    public void Say(string text) => (_note.Text, _note.Visible, _noteLeft) = (text, true, 5);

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

    private void Help()
    {
        var key = Sweeping ? "lookout.help.sweep" : _pad ? "lookout.help.pad" : "lookout.help.free";
        var words = _text(key);
        _help.Text = GameInput.Shared?.Glyphs is { } glyphs ? glyphs.Expand(words, _text) : words;
    }

    public event Action? Leaving;

    // before the game reads input: nothing pressed here may act in the world
    public override void _Input(InputEvent happened)
    {
        if (!Active) return;
        GetViewport().SetInputAsHandled();
        var pressed = happened is InputEventKey { Pressed: true, Echo: false } or InputEventMouseButton { Pressed: true } or InputEventJoypadButton { Pressed: true }
            or InputEventScreenTouch { Pressed: true };
        if (happened is InputEventJoypadButton or InputEventJoypadMotion { AxisValue: > 0.5f or < -0.5f }) _pad = true;
        else if (happened is InputEventKey or InputEventMouseButton or InputEventMouseMotion) _pad = false;
        if (Sweeping)
        {
            // any key, button or a clear move of the mouse or a stick takes over
            if (happened is InputEventMouseMotion moved) _mouse += moved.Relative.Length();
            if (Back(happened)) Leaving?.Invoke();
            else if (pressed || _mouse > MouseSkip * 10 || happened is InputEventJoypadMotion { AxisValue: > 0.5f or < -0.5f } or InputEventScreenDrag)
            {
                _sweep = 0;
                Help();
            }
            return;
        }
        switch (happened)
        {
            case InputEventMouseMotion motion:
                Turn(motion.Relative.X * 0.003, -motion.Relative.Y * 0.003);
                break;
            case InputEventScreenDrag drag:
                Turn(drag.Relative.X * 0.005, -drag.Relative.Y * 0.004);
                break;
            case InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.WheelUp }:
                _fov = Mathf.Max(20, _fov - 5);
                break;
            case InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.WheelDown }:
                _fov = Mathf.Min(80, _fov + 5);
                break;
            default:
                if (Back(happened)) Leaving?.Invoke();
                break;
        }
    }

    private static bool Back(InputEvent happened) => happened is InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Right }
        or InputEventKey { Pressed: true, Echo: false, PhysicalKeycode: Key.Escape or Key.E or Key.Backspace }
        or InputEventJoypadButton { Pressed: true, ButtonIndex: JoyButton.B or JoyButton.Start }
        or InputEventScreenTouch { DoubleTap: true };

    private void Turn(double yaw, double pitch) => (_yaw, _pitch) = (_yaw + yaw, Math.Clamp(_pitch + pitch, -1.2, 0.6));

    /// <summary>Places the camera and the names; ground is the height of the land, far how far the land is drawn.</summary>
    public void Frame(double delta, double originX, double originY, double ground, double far)
    {
        if (At is not { } view) return;
        if (_fade.Modulate.A > 0) _fade.Modulate = new Color(1, 1, 1, Math.Max(0, _fade.Modulate.A - (float)delta * 2.5f));
        if (_noteLeft > 0 && (_noteLeft -= delta) <= 0) _note.Visible = false;
        if (Sweeping)
        {
            _yaw += Math.Tau / SweepSeconds * delta;
            if ((_sweep -= delta) <= 0) Help();
        }
        else
        {
            var (x, y) = (Stick(JoyAxis.RightX), Stick(JoyAxis.RightY));
            Turn(x * 2 * delta, -y * 1.5 * delta);
        }
        var (dx, dy) = view.Offset(_yaw);
        var eye = new Vector3((float)(view.X + dx - originX), (float)(ground + view.Eye), (float)(view.Y + dy - originY));
        _camera.Position = eye;
        _camera.LookAt(eye + new Vector3((float)(Math.Cos(_yaw) * Math.Cos(_pitch)), (float)Math.Sin(_pitch), (float)(Math.Sin(_yaw) * Math.Cos(_pitch))));
        _camera.Fov = _fov;
        if (view.Deck)
        {
            if (_deck is null) AddChild(_deck = Deck(view));
            _deck.Position = new Vector3((float)(view.X - originX), (float)(ground + view.Eye - EyeDeck), (float)(view.Y - originY));
        }
        Names(delta, view, originX, originY, far);
    }

    /// <summary>A place name with a thin line down to where the place is.</summary>
    private sealed class Pointer(ViewMark mark, Label label, ColorRect line)
    {
        public ViewMark Mark => mark;
        public Label Label => label;
        public ColorRect Line => line;
        public float Alpha { get; private set; }
        public float Wanted;
        public Rect2 Box;

        public void Fade(float alpha)
        {
            Alpha = alpha;
            label.Visible = line.Visible = alpha > 0.01f;
            label.Modulate = line.Modulate = new Color(1, 1, 1, alpha);
        }
    }

    private Pointer PointerTo(ViewMark mark, bool beyond)
    {
        var label = Caption(Control.LayoutPreset.TopLeft, beyond ? UiTheme.TextSize * 3 / 4 : UiTheme.TextSize);
        if (beyond) label.SelfModulate = new Color(1, 1, 1, 0.72f);
        var line = new ColorRect { Color = new Color(UiTheme.Ink, beyond ? 0.4f : 0.75f), MouseFilter = Control.MouseFilterEnum.Ignore };
        foreach (var control in (Control[])[line, label])
        {
            _overlay.AddChild(control);
            _overlay.MoveChild(control, 0);
        }
        var name = new Pointer(mark, label, line);
        name.Fade(0);
        return name;
    }

    // one row of names just above the horizon, each over the direction of its place; never more than five and never
    // one on top of another. A name that is up stays while it fits, so that the row does not flicker.
    private void Names(double delta, Viewpoint view, double originX, double originY, double far)
    {
        if (_marks.Count == 0)
            foreach (var mark in Marks) _marks.Add(PointerTo(mark, Distance(view, mark) > BeyondSight));
        var screen = _overlay.GetViewport().GetVisibleRect().Size;
        var eye = _camera.Position;
        var ahead = eye + new Vector3((float)Math.Cos(_yaw), 0, (float)Math.Sin(_yaw)) * 10000;
        var horizon = _camera.IsPositionBehind(ahead) ? -1 : _camera.UnprojectPosition(ahead).Y;

        var taken = new List<Rect2>();
        foreach (var name in _marks.OrderByDescending(n => n.Wanted > 0).ThenBy(n => Distance(view, n.Mark)))
        {
            var mark = name.Mark;
            var away = Distance(view, mark);
            var at = new Vector3((float)(mark.X - originX), (float)mark.H, (float)(mark.Y - originY));
            name.Wanted = 0;
            if (away <= ShortestMark || away >= far || _camera.IsPositionBehind(at)) continue;
            var seen = _camera.UnprojectPosition(at);
            // a place out of sight is pointed at on the horizon in its direction
            var anchor = away > BeyondSight
                ? _camera.UnprojectPosition(new Vector3(eye.X + (at.X - eye.X) * (float)(10000 / away), eye.Y, eye.Z + (at.Z - eye.Z) * (float)(10000 / away)))
                : seen;
            var size = name.Label.GetMinimumSize();
            var bottom = Math.Min(horizon, anchor.Y) - Leader;
            var box = new Rect2(anchor.X - size.X / 2, bottom - size.Y, size.X, size.Y);
            if (box.Position.X < 8 || box.End.X > screen.X - 8 || box.Position.Y < UnderTitle || anchor.Y > screen.Y - 90) continue;
            if (taken.Count >= MostNames || taken.Any(other => other.Grow(Apart).Intersects(box))) continue;
            taken.Add(box);
            // paler towards the sides of the picture
            name.Wanted = Mathf.Clamp((0.5f - Math.Abs(anchor.X / screen.X - 0.5f)) * 5, 0.15f, 1);
            name.Box = box;
            name.Label.Text = string.Format(_text("lookout.label"), _text("lookout.mark." + mark.Id), (away / 1000).ToString("0.0", Gde.Core.DutchCulture.Culture));
            name.Label.Position = box.Position;
            name.Label.Size = box.Size;
            name.Line.Position = new Vector2(anchor.X - 1, box.End.Y);
            name.Line.Size = new Vector2(2, Math.Max(0, anchor.Y - box.End.Y));
        }
        foreach (var name in _marks)
        {
            // one that lost its place is gone at once if another now stands there
            var covered = name.Wanted == 0 && (taken.Count >= MostNames || taken.Any(other => other.Grow(Apart).Intersects(name.Box)));
            name.Fade(covered ? 0 : Mathf.MoveToward(name.Alpha, name.Wanted, (float)(FadePerSecond * delta)));
        }
    }

    private static double Distance(Viewpoint view, ViewMark mark) => Math.Sqrt(Math.Pow(mark.X - view.X, 2) + Math.Pow(mark.Y - view.Y, 2));

    private static float Stick(JoyAxis axis)
    {
        var value = Godot.Input.GetJoyAxis(0, axis);
        return Math.Abs(value) < 0.2f ? 0 : value;
    }

    // a floor and a railing where the built world has only a roof to stand on
    private static MeshInstance3D Deck(Viewpoint view)
    {
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        var radius = (float)view.Radius + DeckMargin;
        var floor = new Color(0.45f, 0.44f, 0.42f);
        var steel = new Color(0.22f, 0.24f, 0.26f);
        const int sides = 24;
        Vector3 Ring(int i, float r, float h) => new(r * MathF.Cos(i * MathF.Tau / sides), h, r * MathF.Sin(i * MathF.Tau / sides));
        void Quad(Color colour, Vector3 a, Vector3 b, Vector3 c, Vector3 d)
        {
            foreach (var point in (ReadOnlySpan<Vector3>)[a, b, c, a, c, d])
            {
                tool.SetColor(colour);
                tool.AddVertex(point);
            }
        }
        for (var i = 0; i < sides; i++)
        {
            Quad(floor, Vector3.Zero, Ring(i, radius + 0.1f, 0), Ring(i + 1, radius + 0.1f, 0), Vector3.Zero);
            Quad(floor.Darkened(0.3f), Ring(i, radius + 0.1f, -0.25f), Ring(i + 1, radius + 0.1f, -0.25f), Ring(i + 1, radius + 0.1f, 0), Ring(i, radius + 0.1f, 0));
            Quad(steel, Ring(i, radius, 1.02f), Ring(i + 1, radius, 1.02f), Ring(i + 1, radius, 1.1f), Ring(i, radius, 1.1f));
            Quad(steel, Ring(i, radius - 0.07f, 1.1f), Ring(i + 1, radius - 0.07f, 1.1f), Ring(i + 1, radius + 0.07f, 1.1f), Ring(i, radius + 0.07f, 1.1f));
            var post = Ring(i, radius, 0);
            var side = Ring(i, radius, 0).Normalized().Cross(Vector3.Up) * 0.03f;
            Quad(steel, post - side, post + side, post + side + Vector3.Up * 1.05f, post - side + Vector3.Up * 1.05f);
        }
        tool.GenerateNormals();
        return new MeshInstance3D
        {
            Mesh = tool.Commit(),
            MaterialOverride = new StandardMaterial3D { VertexColorUseAsAlbedo = true, CullMode = BaseMaterial3D.CullModeEnum.Disabled, Roughness = 0.8f },
        };
    }
}
