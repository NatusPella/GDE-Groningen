using Gde.Core;
using Gde.Story;
using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The stunt evening on screen (game/js/stuntavond.js, stunthud.js): the props on the square, the score against the goal
/// and a pop-up for every hit. Per player: what lies flat follows from the cars everyone sees, so a guest sees it too.
/// </summary>
public sealed partial class StuntArenaView(
    Func<(StageDef Stage, int Count)?> evening, IReadOnlyList<Gde.Vehicles.Vehicle> vehicles, Func<(double X, double Y)> origin,
    Func<double, double, double> ground, Func<TextKey, string> texts, PlayerId me) : Node3D
{
    private readonly List<(StuntProp Prop, Node3D Node)> _props = [];
    private StageDef? _stage;
    private Label _panel = null!, _popup = null!;
    private double _popupFor;

    public override void _Ready()
    {
        var layer = new CanvasLayer();
        AddChild(layer);
        _panel = new Label { OffsetLeft = 24, OffsetTop = 170, Visible = false, ThemeTypeVariation = "WorldLabel" };
        _popup = new Label
        {
            AnchorLeft = 0, AnchorRight = 1, AnchorTop = 0.12f, AnchorBottom = 0.12f, OffsetBottom = 40, Visible = false,
            HorizontalAlignment = HorizontalAlignment.Center, ThemeTypeVariation = "WorldLabel",
        };
        layer.AddChild(_panel);
        layer.AddChild(_popup);
    }

    public void Handle(IEvent happened)
    {
        if (happened is not StuntScored s || s.Player != me) return;
        var label = texts(new TextKey($"stunt.kind.{s.Kind.ToString().ToLowerInvariant()}"));
        _popup.Text = s.Points < 0 ? $"{label} {s.Points}" : s.Combo > 1 ? $"+{s.Points} {label} · x{s.Combo}" : $"+{s.Points} {label}";
        _popup.Modulate = s.Points < 0 ? new Color("ff8a7a") : Colors.White;
        _popupFor = 1.4;
    }

    public override void _Process(double delta)
    {
        _popup.Visible = (_popupFor -= delta) > 0;
        var now = evening();
        if (now?.Stage != _stage) Set(now?.Stage);
        _panel.Visible = now is not null;
        if (now is not { } running) return;
        _panel.Text = string.Format(Gde.Core.DutchCulture.Culture, texts(new TextKey("stunt.panel")), running.Count, running.Stage.Count);
        var (ox, oy) = origin();
        var standing = false;
        foreach (var (prop, node) in _props)
        {
            node.Position = new Vector3((float)(prop.X - ox), (float)ground(prop.X, prop.Y), (float)(prop.Y - oy));
            if (node.Rotation.X == 0)
                foreach (var v in vehicles)
                    if (Math.Abs(v.Speed) > 0.5 && (v.X - prop.X) * (v.X - prop.X) + (v.Y - prop.Y) * (v.Y - prop.Y) < 1.69)
                    {
                        node.Rotation = new Vector3(1.45f, (float)-v.Heading, 0);
                        break;
                    }
            standing |= node.Rotation.X == 0;
        }
        // all flat: up they go again, as in the rules
        if (!standing)
            foreach (var (_, node) in _props) node.Rotation = Vector3.Zero;
    }

    private void Set(StageDef? stage)
    {
        _stage = stage;
        foreach (var (_, node) in _props) node.QueueFree();
        _props.Clear();
        if (stage?.At is not { } area) return;
        foreach (var prop in StuntScore.Arena(area.X, area.Y))
        {
            var node = Build(prop.Kind);
            AddChild(node);
            _props.Add((prop, node));
        }
    }

    private static Node3D Build(StuntKind kind)
    {
        var root = new Node3D();
        void Part(Mesh mesh, float y, string colour) => root.AddChild(new MeshInstance3D
        {
            Mesh = mesh, Position = new Vector3(0, y, 0), MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(colour) },
        });
        switch (kind)
        {
            case StuntKind.Parasol:
                Part(new CylinderMesh { TopRadius = 0.03f, BottomRadius = 0.03f, Height = 2.3f }, 1.15f, "dddddd");
                Part(new CylinderMesh { TopRadius = 0.02f, BottomRadius = 1.2f, Height = 0.5f, RadialSegments = 8 }, 2.2f, "1e9e56");
                break;
            case StuntKind.Kliko: Part(new BoxMesh { Size = new Vector3(0.6f, 1.05f, 0.7f) }, 0.53f, "3f7a3a"); break;
            case StuntKind.Sign: Part(new BoxMesh { Size = new Vector3(0.6f, 0.95f, 0.05f) }, 0.48f, "6b4a2e"); break;
            case StuntKind.Chair: Part(new BoxMesh { Size = new Vector3(0.45f, 0.85f, 0.45f) }, 0.43f, "c8102e"); break;
            default: Part(new CylinderMesh { TopRadius = 0.42f, BottomRadius = 0.3f, Height = 0.75f }, 0.38f, "8a8f94"); break;
        }
        return root;
    }
}
