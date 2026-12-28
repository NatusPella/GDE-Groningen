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
    public Action<string>? Say { get; set; }
    public Action? Closet { get; set; }
    /// <summary>The page of the home: sleeping, the garage, the board with homes.</summary>
    public Action? Desk { get; set; }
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
    private PersonStyle? _style;
    private bool _tessa;
    private int _companion;

    private static IReadOnlyDictionary<string, VisitPlan>? _visits;
    private static Dictionary<string, FlatVertex[]>? _plans;

    /// <summary>The homes of the story with their own inside.</summary>
    public static IReadOnlyDictionary<string, VisitPlan> Visits => _visits ??= HomeVisits.Load(GamePaths.DataSource("home"));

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

    public bool Open => _phase != Phase.Closed;

    /// <summary>The others in the room that is open: the home of this owner (0 for a home of the story).</summary>
    public Func<int, string, IReadOnlyList<RoomGuest>>? Others { get; set; }
    /// <summary>May this screen still be in the home of that player.</summary>
    public Func<PlayerId, PlayerId, bool>? Welcome { get; set; }

    private const double PoseSeconds = 0.1;

    private PlayerId _owner;
    private bool _told;
    private double _tellLeft;
    private (double X, double Z, double Heading, bool Walking) _toldPose;
    private (int Owner, string Home) _key;
    private readonly List<RoomGuest> _guests = [];
    private readonly Dictionary<PlayerId, Label3D> _names = [];
    private SubViewport? _plain;
    private CharacterRenderer? _plainPeople;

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
        _me = _owner = me;
        _home = own;
        _spot = spot;
        _phase = Phase.Entering;
        _fade = 0;
        Visible = true;
        Black();
    }

    private string? _spot, _visitId, _home;

    /// <summary>Walks into the home of another player, who asked.</summary>
    public void VisitFriend(PlayerId me, PlayerId owner, string home)
    {
        if (Open) return;
        Show(me, home == HomeSystem.Flat ? null : home);
        _owner = owner;
    }

    private void Leave()
    {
        if (!_told) return;
        _told = false;
        Command?.Invoke(new LeaveHomeRoom(_me));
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
        else if (Array.Find(FlatModel.Uses, u => u.Id == spot) is { Id: not null } use) (_x, _z) = _walk.Entrance(use.X, use.Z);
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
        _black.Color = new Color(0, 0, 0, (float)_fade);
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
        var screen = new SubViewportContainer { Stretch = true };
        screen.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(screen);
        var viewport = new SubViewport { OwnWorld3D = true };
        Atmosphere.EdgeSmoothing.Apply(viewport);
        screen.AddChild(viewport);
        _plain = viewport;
        _key = _visitId is not null ? (0, _visitId) : (_owner.Value, _home ?? HomeSystem.Flat);

        _flat = null;
        var wall = Hex(palette.Wall);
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
            viewport.AddChild(_flat = new FlatScene(plan.Walls, wall, plan.W, plan.D, Hour!()));
            if (Backdrop is not null) _flat.AddChild(Backdrop());
        }
        else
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
            Box(viewport, width / 2, -0.05f, depth / 2, width, 0.1f, depth, Hex(palette.Floor));
            // the plan leaves the window side open; here it is a wall as well
            foreach (var w in plan.Walls.Append([0, 0, width, 0]))
            {
                var length = new Vector2(w[2] - w[0], w[3] - w[1]).Length();
                Box(viewport, (w[0] + w[2]) / 2, Height / 2, (w[1] + w[3]) / 2, Math.Abs(w[2] - w[0]) > 0.01f ? length : 0.12f, Height,
                    Math.Abs(w[3] - w[1]) > 0.01f ? length : 0.12f, wall);
            }
        }

        var pieces = new List<FloorBox>();
        foreach (var s in _visit?.Solids ?? plan.Solids)
        {
            var box = new FloorBox(s[0], s[1], s[2], s[3]);
            pieces.Add(box);
            // the baked flat has its own furniture on these spots
            if (_flat is null) Box(viewport, (float)box.X, 0.35f, (float)box.Z, s[2] - s[0], 0.7f, s[3] - s[1], Hex(palette.Fabric));
        }
        // bought furniture has its spots in the flats of the tower
        foreach (var piece in HomeSystem.Furniture)
        {
            if (!InTower(id) || home.SpotOf(_owner, piece.Id) is not { } spot) continue;
            var (tall, colour) = Look(piece.Id);
            _flat?.Replace(piece.Id);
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

        _walk = _visit is null ? new RoomWalk(plan.W, plan.D, plan.Walls, pieces) : new RoomWalk(_visit.Width, _visit.Depth, _visit.Walls, pieces);
        var start = _visit?.Entry ?? (_tower ? FlatModel.Entry : (X: plan.W / 2, Z: 3.0));
        if (_tower && _spot is not null && Array.Find(FlatModel.Uses, u => u.Id == _spot) is { Id: not null } use) start = (use.X, use.Z);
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
        }
        Command?.Invoke(new EnterHomeRoom(_me, _key.Owner, _key.Home));
        (_told, _tellLeft, _toldPose) = (true, 0, default);
        Place(0);
        Black();
        MouseGrab.Capture();
    }

    private static bool InTower(string plan) => plan is "toren" or "galerij" or "hoek" or "dak";

    private static Color Hex(int rgb) => new(((uint)rgb << 8) | 0xffu);

    /// <summary>Out through black.</summary>
    public void Close()
    {
        if (_phase is Phase.Closed or Phase.Leaving) return;
        if (_phase == Phase.Entering && _walk is null) Abort();
        else _phase = Phase.Leaving;
    }

    /// <summary>Gone at once: a film, another saved game or a jump elsewhere took over.</summary>
    public void Abort()
    {
        if (_phase == Phase.Closed) return;
        var was = _walk is not null;
        Leave();
        Clear();
        Visible = false;
        (_phase, _fade, Prompt) = (Phase.Closed, 0, "");
        if (was) Shown?.Invoke(false);
    }

    private void Clear()
    {
        foreach (var child in GetChildren())
            if (child != _black) child.QueueFree();
        (_flat, _walk, _plain, _plainPeople) = (null, null, null, null);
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

    private void Place(double delta)
    {
        Gather(delta);
        // the other hero played by somebody stands there already: no companion beside them
        var taken = false;
        foreach (var guest in _guests) taken |= guest.Tessa != _tessa;
        if (_flat is not null)
            _flat.Frame(_me, _x, _z, _heading, _speed, _style!, _visit is null && !taken ? _companion : null, _yaw, _pitch, delta,
                [.. _folk.Select(f => (f.Seed, f.Figure, f.X, f.Z, f.Heading, f.Speed))], _guests);
        else
        {
            _camera.Position = new Vector3((float)_x, Eye, (float)_z);
            _camera.Rotation = new Vector3((float)_pitch, (float)_yaw, 0);
            if (_plain is null || _guests.Count == 0 && _plainPeople is null) return;
            if (_plainPeople is null) _plain.AddChild(_plainPeople = CharacterRenderer.Create());
            _plainPeople.Begin();
            foreach (var g in _guests) _plainPeople.Show(g.Id, new WorldPos(g.X, g.Z), g.Heading, g.Speed, g.Style, CharacterAction.Move);
            _plainPeople.Draw(1, 0, 0, _camera, delta);
        }
    }

    // the others where they are now, smoothed between two messages, each with their name over them
    private void Gather(double delta)
    {
        var fresh = Others?.Invoke(_key.Owner, _key.Home) ?? [];
        var step = Math.Min(1, delta * 12);
        for (var i = 0; i < fresh.Count; i++)
        {
            var g = fresh[i];
            var old = _guests.FindIndex(o => o.Id == g.Id);
            if (old >= 0 && step > 0) g = g with { X = _guests[old].X + (g.X - _guests[old].X) * step, Z = _guests[old].Z + (g.Z - _guests[old].Z) * step };
            if (old >= 0) _guests[old] = g;
            else _guests.Add(g);
        }
        _guests.RemoveAll(g => !fresh.Any(f => f.Id == g.Id));
        foreach (var (id, label) in _names.ToArray())
            if (!_guests.Any(g => g.Id == id))
            {
                label.QueueFree();
                _names.Remove(id);
            }
        // the flat names its own guests
        foreach (var g in _flat is null ? _guests : [])
        {
            if (!_names.TryGetValue(g.Id, out var label))
                _plain!.AddChild(_names[g.Id] = label = new Label3D
                {
                    Text = g.Name, Modulate = g.Colour, Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.003f, FontSize = 48, OutlineSize = 10,
                });
            label.Position = new Vector3((float)g.X, 2.1f, (float)g.Z);
        }
    }

    // where this player stands, a few times a second while it changes
    private void Tell(double delta)
    {
        var pose = (_x, _z, _heading, _speed > 0.1);
        if (!_told || (_tellLeft -= delta) > 0 || pose == _toldPose) return;
        (_tellLeft, _toldPose) = (PoseSeconds, pose);
        Command?.Invoke(new MoveHomeRoom(_me, _x, _z, _heading, _speed));
    }

    public override void _Process(double delta)
    {
        if (!Open) return;
        if (_phase == Phase.Entering && _walk is null)
        {
            _fade = Math.Min(1, _fade + delta / FadeOut);
            Black();
            if (_fade < 1) return;
            Build();
            Shown?.Invoke(true);
            return;
        }
        if (_phase == Phase.Leaving && _walk is not null)
        {
            _fade = Math.Min(1, _fade + delta / FadeOut);
            Black();
            if (_fade < 1) return;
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
        var (side, forward) = covered ? default : input.Move();
        var (turn, look) = covered ? default : input.Look(delta);
        Turn(turn, look);
        var length = Math.Sqrt(side * side + forward * forward);
        var (was, wasZ) = (_x, _z);
        if (length > 0.05)
        {
            var step = Speed * delta / Math.Max(1, length);
            double sin = Math.Sin(_yaw), cos = Math.Cos(_yaw);
            if (_flat is not null) _walk!.Move(ref _x, ref _z, (forward * sin - side * cos) * step, (forward * cos + side * sin) * step);
            else _walk!.Move(ref _x, ref _z, (side * cos - forward * sin) * step, (-side * sin - forward * cos) * step);
        }
        var moved = Math.Sqrt((_x - was) * (_x - was) + (_z - wasZ) * (_z - wasZ));
        _speed = delta > 0 ? moved / delta : 0;
        if (moved > 1e-4) _heading = Math.Atan2(_z - wasZ, _x - was);
        Prompt = covered || _flat is null ? "" : PromptFor(UseHere());
        Wander(delta);
        Tell(delta);
        Place(delta);
    }

    private string T(string key) => texts(new TextKey(key));

    private string? UseHere() => _visit is null ? FlatModel.UseAt(_x, _z) : _visit.UseAt(_x, _z);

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
    private bool OwnBed(string use) => use == (_tessa && !(_own && _visit is not null && !_visit.Uses.ContainsKey("bed2")) ? "bed2" : "bed");

    private string PromptFor(string? use) => use switch
    {
        null => "",
        // at somebody else's only the way out is for a visitor
        _ when Guesting && use != "door" => "",
        "bed" or "bed2" => T(OwnBed(use) ? "street.flat.bed" : _tessa ? "street.flat.bed.tammo" : "street.flat.bed.tessa"),
        "wardrobe" or "wardrobe2" => T("street.flat.closet"),
        "fridge" or "fryer" => T("street.flat.eierbal"),
        "door" => T(_visit is null ? "street.flat.door" : "street.visit.use.door"),
        "roof" => T("street.flat.roof"),
        "stove" or "radio" or "bench" => T("street.visit.use." + use),
        "desk" when !_own => T("street.visit.use.look"),
        _ => T("street.flat.desk"),
    };

    private void Use(string use)
    {
        if (Guesting && use != "door") return;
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
            case "door": Close(); break;
            case "roof": Say?.Invoke("street.flat.roof.empty"); break;
            case "desk" when !_own: Say?.Invoke("street.visit.desk"); break;
            case "desk": Desk?.Invoke(); break;
            case "stove" or "radio" or "bench": Say?.Invoke("street.visit." + use); break;
        }
    }

    /// <summary>Night falls or the morning comes: through black, the light of the new hour behind it.</summary>
    public void Slept()
    {
        if (_phase != Phase.Inside) return;
        if (!Guesting) _spot = "bed" + (_tessa ? "2" : "");
        (_fade, _phase) = (1, Phase.Entering);
        Black();
        Build();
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
        if (input.Pressed(happened, "pause") || happened.IsActionPressed("ui_cancel")) Close();
        else if (_phase == Phase.Inside && _flat is not null && input.Pressed(happened, "foot_interact"))
        {
            if (UseHere() is { } use) Use(use);
        }
        else if (happened is InputEventMouseMotion motion)
        {
            var (yaw, pitch) = input.Look(motion);
            Turn(yaw, pitch);
        }
        GetViewport().SetInputAsHandled();
    }
}
