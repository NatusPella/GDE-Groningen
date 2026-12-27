using Gde.Core;
using Gde.Economy;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// The own flat from inside, with the furniture where this player put it: a small world of its own over the screen.
/// Local to the player; the street goes on meanwhile.
/// </summary>
public sealed partial class HomeRoomView(GameInput input, HomeSystem home, Func<TextKey, string> texts) : CanvasLayer
{
    /// <summary>The floor plan and the colours of the home this player walks into.</summary>
    public Func<PlayerId, string?, (string Id, HomePlan Plan, PaletteDef Palette)>? Layout { get; set; }

    private const float Height = 2.6f, Eye = 1.6f;
    private const double Speed = 2.2;

    private RoomWalk _walk = null!;
    private Camera3D _camera = null!;
    private double _x, _z, _yaw, _pitch;

    public bool Open => IsInsideTree() && Visible;

    private static Dictionary<string, ArrayMesh>? _models;

    /// <summary>Own: the farm or the museum; null for behind the door of the flat.</summary>
    public void Show(PlayerId me, string? own = null)
    {
        var (id, plan, palette) = Layout!(me, own);
        _models ??= HomeModels.Load(Path.Combine(GamePaths.DataSource("home"), "models.bin.gz"));
        var model = _models.GetValueOrDefault(id);
        float width = (float)plan.W, depth = (float)plan.D;
        foreach (var child in GetChildren()) child.QueueFree();
        var screen = new SubViewportContainer { Stretch = true };
        screen.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(screen);
        var viewport = new SubViewport { OwnWorld3D = true };
        Atmosphere.EdgeSmoothing.Apply(viewport);
        screen.AddChild(viewport);

        viewport.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment
            {
                BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = new Color(0.55f, 0.72f, 0.88f),
                AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = Colors.White, AmbientLightEnergy = 0.6f,
            },
        });
        viewport.AddChild(new DirectionalLight3D { RotationDegrees = new Vector3(-55, 30, 0), LightEnergy = 0.6f });
        Box(viewport, width / 2, -0.05f, depth / 2, width, 0.1f, depth, Hex(palette.Floor));
        var wall = Hex(palette.Wall);
        // the farm and the museum come with their walls and furniture as a model
        if (model is not null) viewport.AddChild(new MeshInstance3D { Mesh = model });
        // the plan leaves the window side open; here it is a wall as well
        foreach (var w in (model is null ? plan.Walls : []).Append([0, 0, width, 0]))
        {
            var length = new Vector2(w[2] - w[0], w[3] - w[1]).Length();
            Box(viewport, (w[0] + w[2]) / 2, Height / 2, (w[1] + w[3]) / 2, Math.Abs(w[2] - w[0]) > 0.01f ? length : 0.12f, Height,
                Math.Abs(w[3] - w[1]) > 0.01f ? length : 0.12f, wall);
        }

        var pieces = new List<FloorBox>();
        foreach (var s in plan.Solids)
        {
            var box = new FloorBox(s[0], s[1], s[2], s[3]);
            pieces.Add(box);
            if (model is not null) continue;
            Box(viewport, (float)box.X, 0.35f, (float)box.Z, s[2] - s[0], 0.7f, s[3] - s[1], Hex(palette.Fabric));
        }
        // bought furniture has its spots in the flats of the tower
        foreach (var piece in HomeSystem.Furniture)
        {
            if (!InTower(id) || home.SpotOf(me, piece.Id) is not { } spot) continue;
            var (tall, colour) = Look(piece.Id);
            foreach (var box in HomeSystem.Boxes(spot))
            {
                pieces.Add(box);
                Box(viewport, (float)box.X, tall / 2, (float)box.Z, (float)(box.X1 - box.X0), tall, (float)(box.Z1 - box.Z0), colour);
                viewport.AddChild(new Label3D
                {
                    Text = texts(piece.Name), Position = new Vector3((float)box.X, tall + 0.2f, (float)box.Z),
                    Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.003f, FontSize = 48, OutlineSize = 10,
                });
            }
        }

        _walk = new RoomWalk(plan.W, plan.D, plan.Walls, pieces);
        // the farm and the museum have their front door at the back (homeplans.js use.door)
        (_x, _z) = model is not null ? _walk.Entrance(1.7, plan.D - 0.9) : _walk.Entrance(InTower(id) ? 5.9 : plan.W / 2, InTower(id) ? 2.6 : 3);
        (_yaw, _pitch) = (model is not null ? -0.55 : 0, -0.15);
        viewport.AddChild(_camera = new Camera3D { Fov = 70, Current = true });
        Place();

        var hint = UiTheme.Card(UiTheme.Label(texts(new TextKey("street.home.leave"))));
        (hint.AnchorLeft, hint.AnchorRight, hint.AnchorTop, hint.AnchorBottom) = (0.5f, 0.5f, 0.9f, 0.9f);
        hint.GrowHorizontal = Control.GrowDirection.Both;
        AddChild(hint);
        Visible = true;
        Input.MouseMode = Input.MouseModeEnum.Captured;
    }

    private static bool InTower(string plan) => plan is "toren" or "galerij" or "hoek" or "dak";

    private static Color Hex(int rgb) => new(((uint)rgb << 8) | 0xffu);

    public void Close()
    {
        Visible = false;
        foreach (var child in GetChildren()) child.QueueFree();
    }

    private static (float Height, Color Colour) Look(string piece) => piece switch
    {
        "bank" => (0.8f, new(0.2f, 0.4f, 0.55f)),
        "bed" => (0.55f, new(0.75f, 0.3f, 0.3f)),
        "lamp" => (1.5f, new(0.95f, 0.85f, 0.4f)),
        "plant" => (0.9f, new(0.25f, 0.5f, 0.2f)),
        "kast" => (1.9f, new(0.45f, 0.3f, 0.18f)),
        "tv" => (0.9f, new(0.15f, 0.15f, 0.17f)),
        _ => (0.75f, new(0.55f, 0.4f, 0.25f)),
    };

    private static void Box(Node parent, float x, float y, float z, float w, float h, float d, Color colour) =>
        parent.AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(w, h, d), Material = new StandardMaterial3D { AlbedoColor = colour } },
            Position = new Vector3(x, y, z),
        });

    private void Place()
    {
        _camera.Position = new Vector3((float)_x, Eye, (float)_z);
        _camera.Rotation = new Vector3((float)_pitch, (float)_yaw, 0);
    }

    public override void _Process(double delta)
    {
        if (!Open) return;
        var (side, forward) = input.Move();
        var (turn, look) = input.Look(delta);
        Turn(turn, look);
        var length = Math.Sqrt(side * side + forward * forward);
        if (length > 0.05)
        {
            var step = Speed * delta / Math.Max(1, length);
            double sin = Math.Sin(_yaw), cos = Math.Cos(_yaw);
            _walk.Move(ref _x, ref _z, (side * cos - forward * sin) * step, (-side * sin - forward * cos) * step);
        }
        Place();
    }

    // the same signs as the camera outside: yaw to the left grows, pitch is positive looking down
    private void Turn(double yaw, double pitch) => (_yaw, _pitch) = (_yaw + yaw, Math.Clamp(_pitch - pitch, -1.2, 1.2));

    // nothing of this reaches the street: E and the number keys do nothing from inside
    public override void _Input(InputEvent happened)
    {
        if (!Open) return;
        if (input.Pressed(happened, "pause") || happened.IsActionPressed("ui_cancel")) Close();
        else if (happened is InputEventMouseMotion motion)
        {
            var (yaw, pitch) = input.Look(motion);
            Turn(yaw, pitch);
        }
        GetViewport().SetInputAsHandled();
    }
}
