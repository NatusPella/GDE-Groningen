using Gde.Core;
using Gde.Economy;
using Gde.Game.Characters;
using Gde.Game.Controls;
using Gde.Game.Multiplayer;
using Gde.Rooms;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// The own home from inside: a small world of its own over the screen, entered and left through a fade. The tower flat
/// is the one of the JavaScript game (FlatScene) with its bed, closet, fridge, laptop and front door; the other homes
/// show their floor plan. The street goes on meanwhile. Others in the same room (a home of the story, or the home
/// of somebody who invited them) are drawn too.
/// </summary>
public sealed partial class HomeRoomView(GameInput input, HomeSystem home, Func<TextKey, string> texts) : CanvasLayer
{
    /// <summary>The floor plan and the colours of the home this player walks into.</summary>
    public Func<PlayerId, string?, (string Id, HomePlan Plan, PaletteDef Palette)>? Layout { get; set; }

    private const float Height = 2.6f, Eye = 1.6f;
    private const double Speed = 2.2;

    private RoomWalk? _walk;
    private Camera3D _camera = null!;
    private double _x, _z, _yaw, _pitch;

    /// <summary>Who walks in: the own look and whether that is Tessa.</summary>
    public Func<PlayerId, (PersonStyle Style, bool Tessa)>? Who { get; set; }
    public Func<double>? Hour { get; set; }
    /// <summary>The city round the tower, seen from the eleventh floor.</summary>
    public Func<Node3D>? Backdrop { get; set; }
    public Action<ICommand>? Command { get; set; }
    /// <summary>The other players inside this room, to draw them where they stand.</summary>
    public Func<string, IReadOnlyList<RoomGuest>>? Others { get; set; }
    public Action<string>? Say { get; set; }
    public Action? Closet { get; set; }
    /// <summary>How the home of a player grew along with the story (#1372).</summary>
    public Func<PlayerId, HomeGrowth>? Growth { get; set; }
    /// <summary>A sound for this player only: the lift of the tower.</summary>
    public Action<string>? Sfx { get; set; }
    /// <summary>The page of the home: sleeping, the garage, the board with homes.</summary>
    public Action? Desk { get; set; }
    /// <summary>The floor of the flat of the start the player chose.</summary>
    public Func<PlayerId, int>? StartFloor { get; set; }
    /// <summary>A screen of the game lies over the room and has the keys.</summary>
    public Func<bool>? Covered { get; set; }
    /// <summary>The room took over the screen (true) or gave it back (false).</summary>
    public event Action<bool>? Shown;

    private const double FadeOut = 0.32, FadeIn = 0.42;

    private enum Phase { Closed, Entering, Inside, Leaving }

    private Phase _phase;
    private ColorRect? _black;
    private double _fade, _heading, _speed;
    private PlayerId _me;
    private FlatScene? _flat;
    private bool _tower;
    private FlatFill _fill = FlatFill.Furnished;
    private PersonStyle? _style;
    private bool _tessa;
    private int _companion;

    private static IReadOnlyDictionary<string, VisitPlan>? _visits;
    private static Dictionary<string, FlatVertex[]>? _plans;

    /// <summary>The homes of the story with their own inside.</summary>
    public static IReadOnlyDictionary<string, VisitPlan> Visits => _visits ??= HomeVisits.Load(GamePaths.DataSource("home"));

    /// <summary>
    /// Every inside a home can have, each in a small world of its own: the flat of the tower, the homes of the story
    /// and a home from its floor plan only. Built once behind the loading screen (Warmup).
    /// </summary>
    internal static IEnumerable<Func<Control>> Rooms(Func<PersonStyle> style)
    {
        yield return () => Room(viewport =>
        {
            var tower = new FlatScene([[0, 0, 12, 0], [12, 0, 12, 9], [12, 9, 0, 9], [0, 9, 0, 0]], Colors.White, 12, 9, 14);
            tower.Ready += () => tower.Warm(style(), []);
            viewport.AddChild(tower);
        });
        foreach (var visit in Visits.Values)
            yield return () => Room(viewport =>
            {
                _plans ??= FlatModel.Load(GamePaths.DataSource("home", "plans.bin.gz"));
                var home = new FlatScene(_plans[visit.Id], _plans.GetValueOrDefault(visit.Id + ":door"), visit.Walls, Colors.White, visit.Width, visit.Depth, 14, visit.Lights);
                home.Ready += () => home.Warm(style(), visit.Folk);
                viewport.AddChild(home);
            });
        yield return () => Room(viewport =>
        {
            Daylight(viewport);
            Box(viewport, 0, 0, 0, 2, 1, 2, Colors.White);
            viewport.AddChild(new WorldSign { Text = "?", Position = new Vector3(0, 1.2f, 0), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.003f, FontSize = 48, OutlineSize = 10 });
            var camera = new Camera3D { Position = new Vector3(0, 6, 0), Rotation = new Vector3(-Mathf.Pi / 2, 0, 0), Current = true };
            viewport.AddChild(camera);
        });
    }

    private static SubViewportContainer Room(Action<SubViewport> fill)
    {
        var screen = new SubViewportContainer { Stretch = true };
        var viewport = new SubViewport { OwnWorld3D = true };
        Atmosphere.EdgeSmoothing.Apply(viewport);
        screen.AddChild(viewport);
        fill(viewport);
        return screen;
    }

    // the light of a home that is only its floor plan
    private static void Daylight(SubViewport viewport)
    {
        viewport.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment
            {
                BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = new Color(0.55f, 0.72f, 0.88f),
                AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = Colors.White, AmbientLightEnergy = 0.6f,
            },
        });
        viewport.AddChild(new DirectionalLight3D { RotationDegrees = new Vector3(-55, 30, 0), LightEnergy = 0.6f });
    }

    private sealed class Folk(VisitFolk who, int seed, string figure)
    {
        public readonly VisitFolk Who = who;
        public readonly int Seed = seed;
        public readonly string Figure = figure;
        public double X, Z, Heading, Speed, Wait, ToX, ToZ;
    }

    private readonly List<Folk> _folk = [];
    private VisitPlan? _visit;
    private bool _own;
    // what this room is called between players: the same home has the same name for everybody
    private string _room = "";
    private double _told;
    private CharacterRenderer? _guests;
    private readonly Dictionary<PlayerId, Label3D> _names = [];

    public bool Open => _phase != Phase.Closed;

    /// <summary>May this screen still be in the home of that player (of the player, the owner).</summary>
    public Func<PlayerId, PlayerId, bool>? Welcome { get; set; }

    // whose home it is: another one than the player only when invited
    private PlayerId _owner;

    private bool Guesting => _owner != _me;

    /// <summary>What the key does here, for the HUD.</summary>
    public string Prompt { get; private set; } = "";

    /// <summary>
    /// Walks in: through black, to the spot inside the front door or to a named place in the flat. Own: the farm or the
    /// museum; null for behind the door of the flat.
    /// </summary>
    public void Show(PlayerId me, string? own = null, string? spot = null)
    {
        if (Open) return;
        _visitId = null;
        _viewing = false;
        _hallAt = null;
        _me = _owner = me;
        _home = own;
        _spot = spot;
        _phase = Phase.Entering;
        _fade = 0;
        Visible = true;
        Black();
    }

    private string? _spot, _visitId, _home;

    // an apartment of somebody else (or of nobody): only looking, the door is the one thing to use
    private bool _viewing;

    /// <summary>
    /// The lift to an apartment of the tower, from the street or from inside another one. Null is the own flat of the
    /// start; an apartment that is not the player's own is only for looking.
    /// </summary>
    public void ToApartment(PlayerId me, string? key, bool own)
    {
        if (Open && !Built) return;
        if (!Open) Show(me, key);
        else
        {
            Leave();
            (_me, _owner, _home, _visitId, _spot, _hallAt) = (me, me, key, null, null, null);
            (_phase, _fade) = (Phase.Entering, 1);
            Black();
        }
        _viewing = !own;
        if (_phase == Phase.Entering && Built) Build();
    }

    /// <summary>Walks into the home of another player, who asked.</summary>
    public void VisitFriend(PlayerId me, PlayerId owner, string? home)
    {
        if (Open) return;
        Show(me, home == HomeSystem.Flat ? null : home);
        _owner = owner;
    }

    /// <summary>Walks into a home of the story as a visitor (not the own home).</summary>
    public void Visit(PlayerId me, string plan)
    {
        if (Open) return;
        Show(me);
        _visitId = plan;
    }

    /// <summary>Stands the player at a named thing of the flat, for screenshots.</summary>
    public void Go(string spot)
    {
        if (_walk is null) return;
        if (_visit is not null && _visit.Uses.TryGetValue(spot, out var thing)) (_x, _z) = _walk.Entrance(thing.X, thing.Z);
        else if (Array.Find(FlatModel.UsesOf(_fill), u => u.Id == spot) is { Id: not null } use) (_x, _z) = _walk.Entrance(use.X, use.Z);
    }

    /// <summary>Turns the camera of the room, for screenshots (degrees, 0 looks towards the back wall).</summary>
    public void Face(double degrees) => (_yaw, _aim) = (Mathf.DegToRad(degrees), Mathf.DegToRad(degrees));

    private double? _aim;

    private void Black()
    {
        if (_black is null)
        {
            AddChild(_black = new ColorRect { Color = Colors.Transparent, MouseFilter = Control.MouseFilterEnum.Ignore });
            _black.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        }
        MoveChild(_black, -1);
        Gde.Game.Ui.ScreenTransition.Cover(_black, _fade, Gde.Game.Ui.Wipe.Iris);
        Caption();
    }

    private Label? _caption;

    // the name of where one is going slides along with the closing circle
    private void Caption()
    {
        if (_caption is null)
        {
            AddChild(_caption = new Label { MouseFilter = Control.MouseFilterEnum.Ignore, HorizontalAlignment = HorizontalAlignment.Center });
            UiTheme.SetSize(_caption, 72);
            UiTheme.Tint(_caption, "font_color", Ui.UiTheme.Paper);
            UiTheme.Tint(_caption, "font_outline_color", Ui.UiTheme.Ink);
            _caption.AddThemeConstantOverride("outline_size", 16);
        }
        MoveChild(_caption, -1);
        var covered = (float)Math.Clamp((_fade - 0.55) / 0.45, 0, 1);
        // no name over somebody else's door, the farm or the museum
        _caption.Visible = covered > 0 && (_phase == Phase.Leaving || _visitId is null && _home is null);
        if (!_caption.Visible) return;
        _caption.Text = texts(new TextKey(_phase == Phase.Leaving ? "ui.wipe.out" : "ui.wipe.home"));
        var screen = _black!.Size;
        var slide = (Gde.Game.Ui.ScreenTransition.Calm?.Invoke() ?? false) ? 0 : (1 - covered) * (1 - covered) * screen.X * 0.25f;
        _caption.Size = new Vector2(screen.X, 110);
        _caption.Position = new Vector2(_phase == Phase.Leaving ? slide : -slide, screen.Y / 2 - 55);
        _caption.Modulate = new Color(1, 1, 1, covered);
    }

    private void Build()
    {
        var me = _me;
        var (id, plan, palette) = Layout!(_owner, _home);
        var inside = _visitId ?? HomeVisits.Of(id);
        _visit = inside is null ? null : Visits.GetValueOrDefault(inside);
        _own = _visitId is null && !Guesting;
        float width = (float)plan.W, depth = (float)plan.D;
        Clear();
        _folk.Clear();
        _tower = _visit is null && InTower(id);
        // every safehouse shares one plan but is a room of its own
        var apartment = _visit is null && _home is not null ? Gde.Economy.Tower.Parse(_home) : null;
        var place = apartment is not null || _home?.StartsWith(Gde.Game.Multiplayer.HomeRoomSystem.SafeRoom, StringComparison.Ordinal) == true ? _home : id;
        _room = _visit is null ? "home:" + place : "visit:" + _visit.Id;
        _guests = null;
        _names.Clear();
        var screen = new SubViewportContainer { Stretch = true };
        screen.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(screen);
        var viewport = new SubViewport { OwnWorld3D = true };
        Atmosphere.EdgeSmoothing.Apply(viewport);
        screen.AddChild(viewport);

        _flat = null;
        _hall = null;
        _mate = null;
        if (_hallAt is not null)
        {
            (_tower, _visit, _room, _walk) = (true, null, HallRoom, null);
            BuildHall(viewport);
            Black();
            MouseGrab.Capture();
            return;
        }
        var growth = _visit is null && apartment is null && !_viewing && InTower(id) ? Growth?.Invoke(_owner) : null;
        // the own flat is bare until the story has done it up; one that is only looked at has nothing in it
        _fill = !_tower ? FlatFill.Furnished : _viewing ? FlatFill.Empty
            : Growth?.Invoke(_owner).Stage == HomeStage.Bare ? FlatFill.Bare : FlatFill.Furnished;
        var wall = Hex(growth?.Paint ?? palette.Wall);
        if (_visit is not null)
        {
            (_style, _tessa) = Who!(me);
            _plans ??= FlatModel.Load(GamePaths.DataSource("home", "plans.bin.gz"));
            viewport.AddChild(_flat = new FlatScene(_plans[_visit.Id], _plans.GetValueOrDefault(_visit.Id + ":door"), _visit.Walls, wall, _visit.Width, _visit.Depth, Hour!(), _visit.Lights));
        }
        else if (_tower)
        {
            (_style, _tessa) = Who!(me);
            _companion = Gde.Cutscenes.FilmHeads.Seed(_tessa ? "speaker.tammo" : "speaker.tessa", !_tessa);
            var floor = apartment?.Floor ?? StartFloor?.Invoke(_owner) ?? FlatScene.ModelFloor;
            viewport.AddChild(_flat = new FlatScene(plan.Walls, wall, plan.W, plan.D, Hour!(), floor, _fill,
                (apartment?.Number ?? Number?.Invoke(_owner)) is { } number and > 0 ? $"{number / 100}.{number % 100:00}" : "11.03"));
            if (Backdrop is not null)
            {
                var city = Backdrop();
                // lower floors see the same city from less high up
                city.Position += new Vector3(0, (FlatScene.ModelFloor - floor) * 3, 0);
                _flat.AddChild(city);
            }
        }
        else
        {
            Daylight(viewport);
            Box(viewport, width / 2, -0.05f, depth / 2, width, 0.1f, depth, Hex(palette.Floor));
            // seen through your own eyes: a ceiling over it
            viewport.AddChild(new MeshInstance3D
            {
                Mesh = new PlaneMesh { Size = new Vector2(width, depth), FlipFaces = true, Material = new StandardMaterial3D { AlbedoColor = new Color("f1eee6"), Roughness = 1 } },
                Position = new Vector3(width / 2, Height, depth / 2), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            });
            // the plan leaves the window side open; here it is a wall as well
            foreach (var w in plan.Walls.Append([0, 0, width, 0]))
            {
                var length = new Vector2(w[2] - w[0], w[3] - w[1]).Length();
                Box(viewport, (w[0] + w[2]) / 2, Height / 2, (w[1] + w[3]) / 2, Math.Abs(w[2] - w[0]) > 0.01f ? length : 0.12f, Height,
                    Math.Abs(w[3] - w[1]) > 0.01f ? length : 0.12f, wall);
            }
        }

        var pieces = new List<FloorBox>();
        foreach (var s in _visit?.Solids ?? (_fill == FlatFill.Furnished ? plan.Solids : FlatModel.FixedSolids(plan.Solids)))
        {
            var box = new FloorBox(s[0], s[1], s[2], s[3]);
            pieces.Add(box);
            // the baked flat has its own furniture on these spots
            if (_flat is null) Box(viewport, (float)box.X, 0.35f, (float)box.Z, s[2] - s[0], 0.7f, s[3] - s[1], Hex(palette.Fabric));
        }
        // bought furniture has its spots in the flats of the tower
        foreach (var piece in HomeSystem.Furniture)
        {
            if (apartment is not null || !InTower(id) || home.SpotOf(_owner, piece.Id) is not { } spot) continue;
            var (tall, colour) = Look(piece.Id);
            _flat?.Replace(piece.Id);
            foreach (var box in HomeSystem.Boxes(spot))
            {
                pieces.Add(box);
                Box(viewport, (float)box.X, tall / 2, (float)box.Z, (float)(box.X1 - box.X0), tall, (float)(box.Z1 - box.Z0), colour);
                viewport.AddChild(new WorldSign
                {
                    Text = texts(piece.Name), Position = new Vector3((float)box.X, tall + 0.2f, (float)box.Z),
                    Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.003f, FontSize = 48, OutlineSize = 10,
                });
            }
        }

        if (_fill == FlatFill.Bare)
        {
            bool Bought(string item) => apartment is null && home.SpotOf(_owner, item) is not null;
            var (bed, couch, cupboard) = (Bought("bed"), Bought("bank"), Bought("kast"));
            _flat!.Bare(bed, couch, cupboard);
            foreach (var box in (ReadOnlySpan<(float[] On, bool Gone)>)[(FlatModel.Mattress, bed), (FlatModel.ClothesBox, cupboard),
                (FlatModel.SeatBoxes[0], couch), (FlatModel.SeatBoxes[1], couch)])
                if (!box.Gone) pieces.Add(new FloorBox(box.On[0], box.On[1], box.On[2], box.On[3]));
        }

        if (growth is not null) Furnish(viewport, growth, pieces);

        _walk = _visit is null ? new RoomWalk(plan.W, plan.D, plan.Walls, pieces) : new RoomWalk(_visit.Width, _visit.Depth, _visit.Walls, pieces);
        var start = _visit?.Entry ?? (_tower ? FlatModel.Entry : (X: plan.W / 2, Z: 3.0));
        if (_tower && _spot is not null && Array.Find(FlatModel.UsesOf(_fill), u => u.Id == _spot) is { Id: not null } use) start = (use.X, use.Z);
        (_x, _z) = _walk!.Entrance(start.X, start.Z);
        // out of the lift you look towards the glass
        (_yaw, _pitch) = _flat is not null ? (_aim ?? Math.PI, 0.65) : (0, -0.15);
        _aim = null;
        _heading = -Math.PI / 2;
        _speed = 0;
        foreach (var who in _visit?.Folk ?? [])
        {
            var name = who.Id == "oma" ? "oma-trijntje" : who.Id;
            var folk = new Folk(who, Gde.Cutscenes.FilmHeads.Seed("speaker." + name, who.Id == "oma"), name);
            (folk.X, folk.Z) = _walk.Entrance((who.X0 + who.X1) / 2, (who.Z0 + who.Z1) / 2);
            (folk.ToX, folk.ToZ, folk.Wait) = (folk.X, folk.Z, who.WaitMin);
            _folk.Add(folk);
        }
        if (_flat is null)
        {
            viewport.AddChild(_camera = new Camera3D { Fov = 70, Current = true });
            var hint = UiTheme.Card(UiTheme.Label(texts(new TextKey("street.home.leave"))));
            (hint.AnchorLeft, hint.AnchorRight, hint.AnchorTop, hint.AnchorBottom) = (0.5f, 0.5f, 0.9f, 0.9f);
            hint.GrowHorizontal = Control.GrowDirection.Both;
            AddChild(hint);
            viewport.AddChild(_guests = CharacterRenderer.Create());
        }
        Place(0);
        Black();
        MouseGrab.Capture();
    }

    // the things of the story in the flat (homegrowth.js): a cabinet, photos, the key of the farm, two chairs
    private void Furnish(SubViewport viewport, HomeGrowth growth, List<FloorBox> pieces)
    {
        if (growth.Unpacked) _flat?.Replace("dozen");
        foreach (var piece in growth.Pieces)
        {
            var node = new Node3D { Position = new Vector3((float)piece.X, (float)piece.Height, (float)piece.Z) };
            // the west wall runs along z, the others along x
            if (piece.OnWall && piece.X < 0.2) node.RotationDegrees = new Vector3(0, 90, 0);
            var wood = new Color(0.45f, 0.3f, 0.18f);
            switch (piece.Kind)
            {
                case "cabinet":
                    Box(node, 0, 0.55f, 0, 0.44f, 1.1f, 0.6f, wood);
                    for (var drawer = 0; drawer < 3; drawer++) Box(node, 0.23f, 0.28f + drawer * 0.3f, 0, 0.02f, 0.04f, 0.2f, new Color("d8c890"));
                    break;
                case "chair":
                    Box(node, 0, 0.45f, 0, 0.42f, 0.05f, 0.42f, wood);
                    Box(node, 0.19f, 0.72f, 0, 0.04f, 0.5f, 0.42f, wood);
                    foreach (var x in (ReadOnlySpan<float>)[-0.17f, 0.17f])
                    foreach (var z in (ReadOnlySpan<float>)[-0.17f, 0.17f])
                        Box(node, x, 0.22f, z, 0.05f, 0.44f, 0.05f, wood);
                    break;
                case "key":
                    Box(node, 0, 0.06f, 0, 0.14f, 0.04f, 0.04f, wood);
                    Box(node, 0, -0.04f, 0, 0.015f, 0.14f, 0.015f, new Color("c8a840"));
                    Box(node, 0.02f, -0.1f, 0, 0.04f, 0.02f, 0.015f, new Color("c8a840"));
                    break;
                default:
                    var (w, h) = piece.Kind == "poster" ? (0.5f, 0.7f) : (0.4f, 0.3f);
                    Box(node, 0, 0, 0, w, h, 0.03f, wood);
                    // just proud of the frame, to the side of the room
                    Box(node, 0, 0, piece.X < 0.2 ? 0.02f : -0.02f, w - 0.06f, h - 0.06f, 0.01f, new Color(piece.Kind == "poster" ? "c85a3a" : "bfe0f0"));
                    break;
            }
            if (piece.OnWall && _flat is not null) _flat.Hang(node, (float)piece.X, (float)piece.Z);
            else viewport.AddChild(node);
            if (HomeGrowth.Box(piece) is { } box) pieces.Add(box);
        }
    }

    private static bool InTower(string plan) => plan is "toren" or "galerij" or "hoek" or "dak";

    private static Color Hex(int rgb) => new(((uint)rgb << 8) | 0xffu);

    /// <summary>Out through black.</summary>
    public void Close()
    {
        if (_phase is Phase.Closed or Phase.Leaving) return;
        EndTalk(false);
        if (_phase == Phase.Entering && !Built) Abort();
        else _phase = Phase.Leaving;
    }

    /// <summary>Gone at once: a film, another saved game or a jump elsewhere took over.</summary>
    public void Abort()
    {
        if (_phase == Phase.Closed) return;
        EndTalk(false);
        var was = Built;
        _hallAt = null;
        Leave();
        Clear();
        Visible = false;
        (_phase, _fade, Prompt) = (Phase.Closed, 0, "");
        if (was) Shown?.Invoke(false);
    }

    private void Clear()
    {
        foreach (var child in GetChildren())
            if (child != _black && child != _caption) child.QueueFree();
        (_flat, _walk, _hall) = (null, null, null);
        (_sitting, _doing) = (false, 0);
        (_subtitle, _skipHint) = (null, null);
        _names.Clear();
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

    private bool Built => _walk is not null || _hall is not null;

    private void Place(double delta)
    {
        if (_hall is not null)
        {
            _hall.Frame(_me, _at, _heading, _speed, _style!, _yaw, _pitch, delta, HallGuests());
            return;
        }
        var others = Others?.Invoke(_room) ?? [];
        // the other hero played by somebody stands there already: no companion beside them
        var taken = others.Any(o => o.Tessa != _tessa);
        // asked again every frame: the closet opens over the room, and the change has to show at once
        if (_flat is not null && Who is not null) (_style, _tessa) = Who(_me);
        if (_flat is not null)
        {
            _mate?.Step(delta, FlatStaging.Pace);
            _flat.Frame(_me, _x, _z, _heading, _speed, _style!, _visit is null && !taken && _tower && _fill != FlatFill.Empty ? _companion : null, _yaw, _pitch, delta,
                [.. _folk.Select(f => (f.Seed, f.Figure, f.X, f.Z, f.Heading, f.Speed))], others, Doing, _mate);
        }
        else
        {
            _camera.Position = new Vector3((float)_x, Eye, (float)_z);
            _camera.Rotation = new Vector3((float)_pitch, (float)_yaw, 0);
            DrawGuests(others, delta);
        }
    }

    // the homes seen through your own eyes have a renderer for the others only
    private void DrawGuests(IReadOnlyList<RoomGuest> others, double delta)
    {
        if (_guests is null) return;
        foreach (var gone in _names.Keys.Where(id => others.All(o => o.Player != id)).ToArray())
        {
            _guests.Hide(gone);
            _names.Remove(gone, out var label);
            label!.QueueFree();
        }
        _guests.Begin();
        foreach (var o in others)
        {
            _guests.Show(o.Player, new WorldPos(o.X, o.Z, 0), o.Heading, o.Speed, o.Style, CharacterAction.Move);
            if (!_names.TryGetValue(o.Player, out var name)) _guests.AddChild(_names[o.Player] = name = RoomGuest.Tag(o));
            name.Position = new Vector3((float)o.X, 2.1f, (float)o.Z);
        }
        _guests.Draw(1, 0, 0, _camera, delta);
    }

    public override void _Process(double delta)
    {
        if (!Open) return;
        if (_phase == Phase.Entering && !Built)
        {
            _fade = Math.Min(1, _fade + delta / FadeOut);
            Black();
            if (_fade < 1) return;
            Build();
            Shown?.Invoke(true);
            return;
        }
        if (_phase == Phase.Leaving && Built)
        {
            _fade = Math.Min(1, _fade + delta / FadeOut);
            Black();
            if (_fade < 1) return;
            Sfx?.Invoke("door_close");
            Leave();
            Clear();
            Shown?.Invoke(false);
            return;
        }
        // black has done its work, on the way in as on the way out
        _fade = Math.Max(0, _fade - delta / FadeIn);
        Black();
        if (_fade <= 0 && _phase == Phase.Entering) _phase = Phase.Inside;
        if (_phase == Phase.Leaving)
        {
            if (_fade > 0) return;
            (_phase, Visible) = (Phase.Closed, false);
            return;
        }
        // the host of this visit is gone: out again
        if (Guesting && !(Welcome?.Invoke(_me, _owner) ?? true))
        {
            Close();
            return;
        }
        var covered = Covered?.Invoke() ?? false;
        if (_hall is not null)
        {
            HallStep(delta, covered);
            return;
        }
        if (Staging)
        {
            StageStep(delta, covered);
            return;
        }
        _doing = Math.Max(0, _doing - delta);
        var (side, forward) = covered ? default : input.Move();
        var (turn, look) = covered ? default : input.Look(delta);
        Turn(turn, look);
        var length = Math.Sqrt(side * side + forward * forward);
        // walking off ends a bite or a rest on the couch
        if (length > 0.05 && (_sitting || _doing > 0)) Rise();
        var (was, wasZ) = (_x, _z);
        if (length > 0.05)
        {
            var step = TowerBuilding.IndoorPace(Speed, Running) * delta / Math.Max(1, length);
            double sin = Math.Sin(_yaw), cos = Math.Cos(_yaw);
            if (_flat is not null) _walk!.Move(ref _x, ref _z, (forward * sin - side * cos) * step, (forward * cos + side * sin) * step);
            else _walk!.Move(ref _x, ref _z, (side * cos - forward * sin) * step, (-side * sin - forward * cos) * step);
        }
        var moved = Math.Sqrt((_x - was) * (_x - was) + (_z - wasZ) * (_z - wasZ));
        _speed = delta > 0 ? moved / delta : 0;
        if (moved > 1e-4) _heading = Math.Atan2(_z - wasZ, _x - was);
        Prompt = covered || _flat is null ? "" : PromptFor(UseHere());
        Wander(delta);
        Place(delta);
        Tell(delta);
    }

    // where I stand, a few times a second, for whoever else is in this room
    private void Tell(double delta)
    {
        if ((_told -= delta) > 0) return;
        _told = 0.1;
        var (room, x, z) = _hall is null ? (_room, _x, _z)
            : (string.Create(System.Globalization.CultureInfo.InvariantCulture, $"{HallRoom}{_at.H:0.0}"), _at.X, _at.Z);
        Command?.Invoke(new Gde.Interiors.HomeStand(_me, room, x, z, _heading, Math.Min(_speed, TowerBuilding.IndoorPace(HallPace, true))));
    }

    private void Leave()
    {
        if (Built) Command?.Invoke(new Gde.Interiors.HomeStand(_me, "", 0, 0, 0, 0));
        _told = 0;
    }

    private bool Running => input.Held("foot_run");

    private string T(string key) => texts(new TextKey(key));

    private string? UseHere() => _visit is null ? FlatModel.UseAt(_x, _z, _fill) : _visit.UseAt(_x, _z);

    // a bite from the fridge or the fryer, and a rest on the couch
    private const double BiteSeconds = 2.6;
    private double _doing;
    private bool _sitting;
    private (double X, double Z) _stoodAt;

    private CharacterAction Doing => _sitting ? CharacterAction.Sit : _doing > 0 ? CharacterAction.Eat : CharacterAction.Move;

    /// <summary>The meal was served: the arm goes to the mouth.</summary>
    public void Ate()
    {
        if (!Open || _hall is not null) return;
        _doing = BiteSeconds;
    }

    private void Sit()
    {
        (_sitting, _stoodAt) = (true, (_x, _z));
        (_x, _z, _heading) = (FlatModel.Seat.X, FlatModel.Seat.Z, -Math.PI / 2);
        (_yaw, _pitch) = (Math.PI, 0.55);
    }

    private void Rise()
    {
        if (_sitting) (_x, _z) = _stoodAt;
        (_sitting, _doing) = (false, 0);
    }

    // who lives here walks from spot to spot in his own room and stops now and then
    private void Wander(double delta)
    {
        foreach (var f in _folk)
        {
            var (dx, dz) = (f.ToX - f.X, f.ToZ - f.Z);
            var far = Math.Sqrt(dx * dx + dz * dz);
            if (f.Wait > 0 || far < 0.15)
            {
                f.Speed = 0;
                if ((f.Wait -= delta) > 0) continue;
                (f.ToX, f.ToZ) = (f.Who.X0 + Random.Shared.NextDouble() * (f.Who.X1 - f.Who.X0), f.Who.Z0 + Random.Shared.NextDouble() * (f.Who.Z1 - f.Who.Z0));
                f.Wait = 0;
                continue;
            }
            var (x, z) = (f.X, f.Z);
            var step = Math.Min(far, 0.8 * delta);
            _walk!.Move(ref f.X, ref f.Z, dx / far * step, dz / far * step);
            var moved = Math.Sqrt((f.X - x) * (f.X - x) + (f.Z - z) * (f.Z - z));
            // stuck against the furniture: stay a while, then go elsewhere
            if (moved < step / 4) (f.ToX, f.ToZ, f.Wait) = (f.X, f.Z, f.Who.WaitMin);
            else (f.Heading, f.Speed) = (Math.Atan2(f.Z - z, f.X - x), moved / Math.Max(delta, 1e-6));
            if (moved >= step / 4 && far - step < 0.15) f.Wait = f.Who.WaitMin + Random.Shared.NextDouble() * (f.Who.WaitMax - f.Who.WaitMin);
        }
    }

    // a home with one bed of its own is for whoever lives there
    // the one mattress of the first day is for whoever lies down first
    private bool OwnBed(string use) => _fill == FlatFill.Bare && _visit is null || use == (_tessa && !(_own && _visit is not null && !_visit.Uses.ContainsKey("bed2")) ? "bed2" : "bed");

    private string PromptFor(string? use) => use switch
    {
        null => "",
        _ when _sitting => T("street.flat.sofa.up"),
        "sofa" => T(Bare ? "street.flat.box" : "street.flat.sofa"),
        // at somebody else's only the way out is for a visitor
        _ when (Guesting || _viewing) && use != "door" => "",
        "bed" when Bare => T("street.flat.mattress"),
        "wardrobe" when Bare => T("street.flat.clothesbox"),
        "desk" when Bare && _own => T("street.flat.laptop"),
        "bed" or "bed2" => T(OwnBed(use) ? "street.flat.bed" : _tessa ? "street.flat.bed.tammo" : "street.flat.bed.tessa"),
        "wardrobe" or "wardrobe2" => T("street.flat.closet"),
        "fridge" => T("street.flat.fridge"),
        "fryer" => T("street.flat.fryer"),
        "door" when _tower && !Guesting => T("street.flat.door.tower"),
        "door" => T(_visit is null ? "street.flat.door" : "street.visit.use.door"),
        "stove" or "radio" or "bench" => T("street.visit.use." + use),
        "desk" when !_own => T("street.visit.use.look"),
        _ => T("street.flat.desk"),
    };

    private bool Bare => _fill == FlatFill.Bare && _visit is null;

    private void Use(string use)
    {
        if ((Guesting || _viewing) && use is not ("door" or "sofa")) return;
        switch (use)
        {
            // by day the page asks until when; at night you just sleep till morning
            case "bed" or "bed2" when OwnBed(use):
                if (Hour!() is >= 6 and < 20) Desk?.Invoke();
                else Command?.Invoke(new Gde.Environment.ProposeTimeSkipCommand(_me, Gde.Environment.SkipKind.Sleep, 7.5));
                break;
            case "bed" or "bed2": Say?.Invoke(_tessa ? "street.flat.bed.not.tammo" : "street.flat.bed.not.tessa"); break;
            case "wardrobe" or "wardrobe2": Closet?.Invoke(); break;
            case "fridge" or "fryer": Command?.Invoke(new EatEierbalCommand(_me)); break;
            case "door" when _tower && !Guesting: ToCorridor(); break;
            case "door": Close(); break;
            case "sofa": Sit(); break;
            case "desk" when !_own: Say?.Invoke("street.visit.desk"); break;
            case "desk": Desk?.Invoke(); break;
            case "stove" or "radio" or "bench": Say?.Invoke("street.visit." + use); break;
        }
    }

    /// <summary>Night falls or the morning comes: through black, the light of the new hour behind it.</summary>
    public void Slept()
    {
        if (_phase != Phase.Inside || _hall is not null) return;
        if (!Guesting) _spot = "bed" + (_tessa && !Bare ? "2" : "");
        (_fade, _phase) = (1, Phase.Entering);
        Black();
        Build();
    }

    /// <summary>A finger that looks around in here, with the signs of the camera outside (LookSigns).</summary>
    public void Look(double yaw, double pitch)
    {
        if (!Open || Staging) return;
        if (_hall is not null) TurnInHall(yaw, pitch);
        else Turn(yaw, pitch);
    }

    // the same signs as the camera outside: yaw to the left grows, pitch is positive looking down
    private void Turn(double yaw, double pitch) =>
        (_yaw, _pitch) = _tower
            ? (_yaw + yaw, Math.Clamp(_pitch + pitch, 0.25, 1.2))
            : (_yaw + yaw, Math.Clamp(_pitch - pitch, -1.2, 1.2));

    // nothing of this reaches the street: E and the number keys do nothing out there while inside
    public override void _Input(InputEvent happened)
    {
        if (!Open || (Covered?.Invoke() ?? false)) return;
        // fingers are for the touch buttons: this room stands later in the tree and hears everything before them
        if (happened is InputEventScreenTouch or InputEventScreenDrag) return;
        // the run key goes on to GameInput, which keeps "tap to run"
        if (input.Pressed(happened, "foot_run")) return;
        // in the tower one leaves by a door: the pause key is the game's own, as anywhere
        var tower = _tower && !Guesting;
        if (input.Pressed(happened, "pause") || happened.IsActionPressed("ui_cancel"))
        {
            if (tower) return;
            Close();
        }
        else if (Staging) { }
        else if (_hall is not null && happened is InputEventMouseMotion look)
        {
            var (yaw, pitch) = input.Look(look);
            TurnInHall(yaw, pitch);
        }
        else if (_hall is not null)
        {
            if (_phase == Phase.Inside && input.Pressed(happened, "foot_interact") && TowerBuilding.UseAt(_at) is { } there) HallUse(there);
        }
        else if (_phase == Phase.Inside && tower && input.Pressed(happened, "foot_use") && !_sitting && UseHere() == "door")
        {
            // straight down in the lift to the front door
            Sfx?.Invoke("elevator_doors");
            EnterHall(_me, TowerBuilding.AtLift(0, 0), Math.PI / 2);
        }
        else if (_phase == Phase.Inside && _flat is not null && input.Pressed(happened, "foot_interact"))
        {
            if (_sitting) Rise();
            else if (UseHere() is { } use) Use(use);
        }
        else if (happened is InputEventMouseMotion motion)
        {
            var (yaw, pitch) = input.Look(motion);
            Turn(yaw, pitch);
        }
        GetViewport().SetInputAsHandled();
    }
}

/// <summary>Another player in the same home: who, how they look and where they stand in the room.</summary>
public sealed record RoomGuest(PlayerId Player, string Name, Color Colour, bool Tessa, PersonStyle Style, double X, double Z, double Heading, double Speed,
    double Height = 0)
{
    internal static Label3D Tag(RoomGuest guest) => new()
    {
        Text = guest.Name, Modulate = guest.Colour, Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.004f, OutlineSize = 10,
    };
}
