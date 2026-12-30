using Gde.Game.Ui;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Game.Characters;
using Gde.Game.Services;
using Gde.Interiors;
using Gde.Places;
using Godot;

namespace Gde.Game.Decor;

/// <summary>
/// The things that mark a place (game/js/interior_door_cue3d.js, deurplaat3d.js, bezitmarker3d.js,
/// farmmarker3d.js, missiedecor.js, flavour3d.js): doors, names, posts at own land, mission spots and the summer
/// days. Only picture, built from shared state, so every player sees the same.
/// </summary>
public sealed partial class DecorView(GameSession session, PlayerId me, CharacterRenderer people, Func<TextKey, string> words,
    Func<(double X, double Y)> origin, Func<(double X, double Y)> focus) : Node3D
{
    private const long People = 9_400_000_000;
    private const double DoorReach = 14, Refresh = 0.5, PicnicReach = 100;
    private const int Names = 16;
    private static readonly (double X, double Y) Market = (100.63, 76.18), Park = (167.98, -707.09);
    private static readonly Color Yellow = new("f9c80e"), Ink = new("1d1b17"), Paper = new("f3ead3"), OpenGreen = new("0e6b3c"), ShutRed = new("e8505b"), LobbyTeal = new("2f7f78");
    private static readonly Color[] Cloths = [new("d8433a"), new("3f7fc4"), new("f0c33c"), new("3fa56b"), new("e8e2d0"), new("9a4fb0")];

    /// <summary>A set of nodes round a world point, built once and dropped as a whole.</summary>
    private sealed class Group
    {
        public readonly List<Gde.Breakables.Prop> Props = [];
        public required Node3D Root;
        public double X, Y;
        public string Stamp = "";
    }

    private readonly Dictionary<string, Group> _groups = [];
    private readonly HashSet<string> _wanted = [];
    private readonly List<long> _buildings = [];
    private readonly List<(WorldPos At, double Heading, long Id, CharacterAction Action)> _figures = [];
    private List<(double X, double Y, double Yaw)>? _picnic;
    private double _wait, _time;

    // one material for every door, so that they breathe together (interior_door_cue3d.js)
    private readonly StandardMaterial3D _pulse = Unlit(Yellow with { A = 0.7f });
    private readonly StandardMaterial3D _spill = Unlit(new Color("fff0b0", 0), add: true);

    /// <summary>The standing horse of the animal models, or null without them.</summary>
    public Func<Mesh?> Horse = () => null;

    // the horse and cart on the market square of Bourtange: a slow round that follows from the tick count, so it stands
    // on the same spot in every game
    private const double CartReach = 250;
    private Node3D? _cart;

    /// <summary>Whether the player asked for less movement.</summary>
    public Func<bool> Calm = () => false;

    private static StandardMaterial3D Unlit(Color colour, bool add = false) => new()
    {
        AlbedoColor = colour, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
        BlendMode = add ? BaseMaterial3D.BlendModeEnum.Add : BaseMaterial3D.BlendModeEnum.Mix,
    };

    public override void _Process(double delta)
    {
        if ((_wait -= delta) <= 0)
        {
            _wait = Refresh;
            Plan();
        }
        _time += delta;
        var breath = Calm() ? 0.5f : 0.5f + 0.5f * (float)Math.Sin(_time * 2.4);
        _pulse.AlbedoColor = Yellow with { A = 0.5f + 0.4f * breath };
        var night = session.Clock.Hour is >= 19 or < 6;
        _spill.AlbedoColor = _spill.AlbedoColor with { A = 0.55f * (night ? 1 : 0.33f) * (0.8f + 0.2f * breath) };
        var (ox, oy) = origin();
        foreach (var g in _groups.Values) g.Root.Position = new Vector3((float)(g.X - ox), 0, (float)(g.Y - oy));
        DriveCart(ox, oy);
    }

    private void DriveCart(double ox, double oy)
    {
        var (x, y) = focus();
        var hour = session.Clock.Hour;
        var out_ = BourtangeCart.Out(hour) && Math.Abs(BourtangeCart.X - x) < CartReach && Math.Abs(BourtangeCart.Y - y) < CartReach && session.World.Terrain is not null;
        if (_cart is null && out_ && Horse() is { } horse) AddChild(_cart = Cart(horse));
        if (_cart is null) return;
        _cart.Visible = out_;
        if (!out_) return;
        var (px, py, heading) = BourtangeCart.At(session.Simulation.TickCount);
        _cart.Position = new Vector3((float)(px - ox), Height(px, py), (float)(py - oy));
        _cart.Rotation = new Vector3(0, -(float)heading, 0);
    }

    // the horse ahead (the models face +x), the flat cart with barrels and two spoked wheels behind it, shafts between
    private static Node3D Cart(Mesh horse)
    {
        var root = new Node3D();
        root.AddChild(new MeshInstance3D { Mesh = horse, Position = new Vector3(1.4f, 0, 0) });
        var paint = new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.9f };
        var shapes = new Countryside.AnimalMeshes.Shapes()
            .Box(-1.4f, 0.8f, 0, 2.1f, 0.14f, 1.3f, 0x6e4a2a).Box(-1.4f, 1.02f, 0.62f, 2.1f, 0.32f, 0.08f, 0x7d5630)
            .Box(-1.4f, 1.02f, -0.62f, 2.1f, 0.32f, 0.08f, 0x7d5630).Box(-2.42f, 1.02f, 0, 0.08f, 0.32f, 1.3f, 0x7d5630)
            // the shafts run along both flanks up to the collar, with the straps that hold the horse in them
            .Box(0.85f, 0.98f, 0.44f, 2.55f, 0.09f, 0.08f, 0x4a3322).Box(0.85f, 0.98f, -0.44f, 2.55f, 0.09f, 0.08f, 0x4a3322)
            .Box(1.98f, 1.25f, 0.34f, 0.12f, 0.62f, 0.1f, 0x2a1c10).Box(1.98f, 1.25f, -0.34f, 0.12f, 0.62f, 0.1f, 0x2a1c10)
            .Box(1.98f, 1.56f, 0, 0.12f, 0.1f, 0.78f, 0x2a1c10).Box(1.98f, 0.95f, 0, 0.12f, 0.1f, 0.78f, 0x2a1c10)
            .Box(1.0f, 1.42f, 0, 0.14f, 0.07f, 0.92f, 0x2a1c10).Box(1.0f, 1.2f, 0.44f, 0.08f, 0.46f, 0.05f, 0x2a1c10)
            .Box(1.0f, 1.2f, -0.44f, 0.08f, 0.46f, 0.05f, 0x2a1c10)
            .Box(0.9f, 1.55f, 0.3f, 2.6f, 0.025f, 0.025f, 0x2a1c10).Box(0.9f, 1.55f, -0.3f, 2.6f, 0.025f, 0.025f, 0x2a1c10)
            .Box(-1.9f, 1.18f, 0.28f, 0.5f, 0.6f, 0.5f, 0x8a5a2c).Box(-1.9f, 1.18f, -0.3f, 0.5f, 0.6f, 0.5f, 0x8a5a2c)
            .Box(-1.1f, 1.05f, 0.05f, 0.7f, 0.35f, 0.9f, 0xb89a62).Box(-0.45f, 1.0f, 0, 0.22f, 0.12f, 1.1f, 0x4a3322);
        foreach (var side in (ReadOnlySpan<float>)[-0.74f, 0.74f])
            shapes.Box(-1.45f, 0.5f, side, 1.0f, 0.09f, 0.08f, 0x3a2a1c).Box(-1.45f, 0.5f, side, 0.09f, 1.0f, 0.08f, 0x3a2a1c)
                .Box(-1.45f, 0.99f, side, 0.56f, 0.09f, 0.1f, 0x2a1e14).Box(-1.45f, 0.01f, side, 0.56f, 0.09f, 0.1f, 0x2a1e14)
                .Box(-1.94f, 0.5f, side, 0.09f, 0.56f, 0.1f, 0x2a1e14).Box(-0.96f, 0.5f, side, 0.09f, 0.56f, 0.1f, 0x2a1e14);
        root.AddChild(new MeshInstance3D { Mesh = shapes.Build(paint) });
        return root;
    }

    /// <summary>Call between Begin and Draw of the renderer of people.</summary>
    public void Actors()
    {
        people.Channel = StreetChannel.Decor;
        foreach (var (at, heading, id, action) in _figures) people.Set(id, at, heading, 0, (int)(id % 100000), action: action);
        people.Channel = StreetChannel.None;
    }

    private void Plan()
    {
        _wanted.Clear();
        _figures.Clear();
        var (x, y) = focus();
        Doors(x, y);
        Posts(x, y);
        Missions(x, y);
        Summer(x, y);
        Parks(x, y);
        Heritage(x, y);
        foreach (var (key, group) in _groups)
        {
            if (_wanted.Contains(key)) continue;
            Unplace(group);
            group.Root.QueueFree();
            _groups.Remove(key);
        }
    }

    // the node of a key, rebuilt when its stamp changed
    private void Show(string key, double x, double y, string stamp, Action<Node3D> build)
    {
        _wanted.Add(key);
        if (_groups.TryGetValue(key, out var known))
        {
            if (known.Stamp == stamp) return;
            Unplace(known);
            known.Root.QueueFree();
        }
        var group = new Group { Root = new Node3D(), X = x, Y = y, Stamp = stamp };
        var (ox, oy) = origin();
        group.Root.Position = new Vector3((float)(x - ox), 0, (float)(y - oy));
        AddChild(group.Root);
        build(group.Root);
        foreach (var child in group.Root.GetChildren())
            if (child is MeshInstance3D node && node.HasMeta(PropId)
                && PropBuilt?.Invoke((string)node.GetMeta(PropId), node, x + node.Position.X, y + node.Position.Z, node.Position.Y) is { } prop)
                group.Props.Add(prop);
        _groups[key] = group;
    }

    private const string PropId = "prop";

    /// <summary>Called for every thing that is placed: it can be hit from then on. Null for what has no collision.</summary>
    public Func<string, MeshInstance3D, double, double, float, Gde.Breakables.Prop?>? PropBuilt;

    private void Unplace(Group group)
    {
        foreach (var prop in group.Props) session.Breakables.Field.Remove(prop);
    }

    private float Height(double x, double y) => (float)session.World.Terrain!.TerrainHeight(x, y);

    // never in the water or in a house; off the road as well where the plan says so, and then not on top of each other
    private bool Stand(Gde.Places.Dressing set, List<(double X, double Y)> taken, double apart, ref double x, ref double y)
    {
        if (!set.OffRoad) return Free(x, y);
        bool Open(double px, double py) => Free(px, py) && !session.World.Terrain!.OnRoad(px, py)
            && taken.All(t => (t.X - px) * (t.X - px) + (t.Y - py) * (t.Y - py) >= apart * apart);
        if (Gde.Places.Dressing.Beside(x, y, Open) is not { } spot) return false;
        (x, y) = spot;
        taken.Add(spot);
        return true;
    }

    private readonly Dictionary<int, (double X, double Y, double Turn)?> _squares = [];

    // an off-road set moves as one piece to the nearest open pavement; without one, piece by piece (Stand)
    private (double X, double Y, double Turn)? Square(int index, Gde.Places.Dressing set)
    {
        if (!set.OffRoad) return null;
        if (!_squares.TryGetValue(index, out var at))
            _squares[index] = at = set.Square((x, y) => Free(x, y) && !session.World.Terrain!.OnRoad(x, y));
        return at;
    }

    private bool Free(double x, double y) => !session.World.Terrain!.InBuilding(x, y) && !session.World.Terrain.IsWater(x, y);

    private static MeshInstance3D Prop(Node3D on, string id, Vector3 at, double yaw, Color accent = default)
    {
        var node = new MeshInstance3D { Mesh = ServiceMeshes.Get(id, accent), Position = at, Rotation = new Vector3(0, (float)yaw, 0) };
        node.SetMeta(PropId, id);
        on.AddChild(node);
        return node;
    }

    private static readonly Dictionary<Color, StandardMaterial3D> Flat = [];

    private static void Box(Node3D on, Vector3 size, Vector3 at, Color colour, Material? own = null)
    {
        if (!Flat.TryGetValue(colour, out var material))
            Flat[colour] = material = new StandardMaterial3D { AlbedoColor = colour, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        on.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = own ?? material, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
    }

    private static void Words(Node3D on, string text, Vector3 at, double yaw, Color colour, float size = 0.14f) => on.AddChild(new WorldSign
    {
        Text = text, Position = at, Rotation = new Vector3(0, (float)yaw, 0), PixelSize = size / 48, FontSize = 48, Modulate = colour, OutlineSize = 0, DoubleSided = false,
        VisibilityRangeEnd = 60,
    });

    private void Doors(double x, double y)
    {
        if (session.InteriorSurroundings is not { } around) return;
        around.Buildings.Near(x, y, _buildings, load: false);
        foreach (var building in _buildings)
        {
            var b = around.Buildings.Info(building);
            if (b is null || Math.Abs(b.Ring[0].X - x) > 60 || Math.Abs(b.Ring[0].Y - y) > 60) continue;
            if (around.Buildings.Plan(building) is not { } plan) continue;
            var door = plan.Door;
            if (Math.Abs(door.X - x) > DoorReach || Math.Abs(door.Y - y) > DoorReach) continue;
            var enterable = session.Interiors.DoorOpen(me, plan) && !around.Closed(me, plan);
            if (DoorCue.For(plan.IsHome, enterable) is not { } cue) continue;
            Show("door" + building, door.X, door.Y, $"{cue.Glow}{cue.OpenSign}", root => Door(root, plan, cue));
        }
        // the bell panel of the flat where the story starts
        if (Math.Abs(HomeStart.LobbyX - x) < 60 && Math.Abs(HomeStart.LobbyY - y) < 60)
            Show("bells", HomeStart.LobbyX, HomeStart.LobbyY, "", root =>
            {
                // flat on the wall beside the lobby door, under its canopy; the number plate hangs on the other side
                var h = Height(HomeStart.DoorX, HomeStart.DoorY);
                var wall = new Node3D { Position = new Vector3(0, h, 0), Rotation = new Vector3(0, (float)Math.Atan2(HomeStart.LobbyNx, HomeStart.LobbyNy), 0) };
                root.AddChild(wall);
                // the glass front of the lobby is one baked pane: give it its two leaves, a kick plate and handles
                Box(wall, new Vector3(0.07f, 2.4f, 0.02f), new Vector3(0, 1.3f, 0.32f), LobbyTeal);
                Box(wall, new Vector3(2f, 0.07f, 0.02f), new Vector3(0, 2.1f, 0.32f), LobbyTeal);
                foreach (var side in (ReadOnlySpan<float>)[-0.52f, 0.52f])
                {
                    Box(wall, new Vector3(0.86f, 0.3f, 0.015f), new Vector3(side, 0.25f, 0.318f), LobbyTeal);
                    Box(wall, new Vector3(0.05f, 0.35f, 0.04f), new Vector3(side * 0.28f, 1.1f, 0.345f), Ink);
                }
                Box(wall, new Vector3(1.1f, 1.5f, 0.06f), new Vector3(2f, 1.35f, 0.03f), new Color("8a9096"));
                for (var i = 0; i < 8; i++)
                    Words(wall, i == 0 ? words(new("decor.name.own")) : words(new($"decor.name.{i}")), new Vector3(2f, 1.98f - i * 0.18f, 0.065f), 0,
                        i == 0 ? Yellow : Paper, 0.11f);
            });
    }

    private void Door(Node3D root, InteriorPlan plan, DoorCue cue)
    {
        const float T = 0.07f;
        // round the door the bake hung on the wall
        var W = plan.Baked is { } baked ? (float)baked.DoorWidth : 1.2f;
        var H = plan.Baked is { } made ? (float)made.DoorHeight + 0.08f : 2.3f;
        var f = plan.Frame;
        var yaw = Math.Atan2(f.Nx, f.Ny);
        var frame = new Node3D { Position = new Vector3(0, Height(plan.Door.X, plan.Door.Y), 0), Rotation = new Vector3(0, (float)yaw, 0) };
        root.AddChild(frame);
        if (cue.Glow)
        {
            Box(frame, new Vector3(T, H, 0.05f), new Vector3(-W / 2 - T / 2, H / 2, 0.06f), Yellow, _pulse);
            Box(frame, new Vector3(T, H, 0.05f), new Vector3(W / 2 + T / 2, H / 2, 0.06f), Yellow, _pulse);
            Box(frame, new Vector3(W + T * 2, T, 0.05f), new Vector3(0, H + T / 2, 0.06f), Yellow, _pulse);
            Box(frame, new Vector3(W + 0.5f, 0.03f, 0.9f), new Vector3(0, 0.02f, 0.62f), Yellow, _pulse);
            // the light of a shop window on the pavement
            if (!plan.IsHome && plan.Kind is "winkel" or "horeca")
                Box(frame, new Vector3(W + 1.4f, 0.004f, 2.2f), new Vector3(0, 0.012f, 1.45f), Yellow, _spill);
            Box(frame, new Vector3(W + 0.28f, 0.034f, 0.68f), new Vector3(0, 0.024f, 0.62f), Ink);
        }
        if (cue.OpenSign is { } open)
        {
            // the signs start in the wall, so no gap shows beside them
            Box(frame, new Vector3(0.5f, 0.25f, 0.08f), new Vector3(W / 2 + 0.5f, 1.6f, 0.035f), open ? OpenGreen : ShutRed);
            Words(frame, words(new(open ? "decor.door.open" : "decor.door.shut")), new Vector3(W / 2 + 0.5f, 1.6f, 0.08f), 0, Paper, open ? 0.13f : 0.09f);
        }
        if (!plan.IsHome) return;
        Box(frame, new Vector3(0.6f, 0.16f, 0.08f), new Vector3(-W / 2 - 0.45f, 1.5f, 0.035f), Paper);
        Words(frame, words(new($"decor.name.{plan.Seed % Names}")), new Vector3(-W / 2 - 0.45f, 1.5f, 0.08f), 0, Ink, 0.09f);
    }

    private void Posts(double x, double y)
    {
        var farm = session.Economy.Farm;
        var start = session.Economy.Catalog.Farm.StartField.Id;
        var players = session.Simulation.Players;
        foreach (var player in players)
        {
            if (!player.Connected) continue;
            foreach (var parcel in session.Economy.Property.ParcelsOf(player.Id).Append(start))
            {
                if (session.FarmDrive.Spot(parcel) is not { } spot || Math.Abs(spot.X - x) > 600 || Math.Abs(spot.Y - y) > 600) continue;
                var phase = farm.Phase(player.Id, parcel, session.Simulation.TickCount);
                // the start field is only somebody's once something was done with it
                if (parcel == start && phase == FieldPhase.Fallow && !session.Economy.Property.OwnsParcel(player.Id, parcel)) continue;
                var (cx, cy) = (spot.X - spot.Side / 2, spot.Y - spot.Side / 2);
                var label = player.Id == me ? words(new("decor.post.yours")) : words(new("decor.post.theirs")).Replace("{0}", player.Name);
                Show("parcel" + player.Id.Value + parcel, cx, cy, $"{phase}{label}", root =>
                {
                    var h = Height(cx, cy);
                    Prop(root, "bezitpaal", new Vector3(0, h, 0), 0, OpenGreen);
                    Words(root, label, new Vector3(0, h + 2.9f, 0.09f), 0, Paper, 0.45f);
                    Words(root, label, new Vector3(0, h + 2.9f, -0.09f), Math.PI, Paper, 0.45f);
                    var colour = phase switch { FieldPhase.Ripe => new Color("3fc97a"), FieldPhase.Growing => new Color("9fd05a"), FieldPhase.Ploughed => new Color("9a6a3a"), _ => new Color("c9a94a") };
                    Prop(root, "veldvlag", new Vector3((float)spot.Side, Height(cx + spot.Side, cy), 0), 0, colour);
                });
            }
        }
    }

    private void Missions(double x, double y)
    {
        foreach (var run in session.Story.Missions)
            for (var index = 0; index < session.StoryContent.Layers.Dressing.Length; index++)
            {
                var set = session.StoryContent.Layers.Dressing[index];
                if (!set.Shows(run.Step.Id, run.Stage) || Math.Abs(set.X - x) > 300 || Math.Abs(set.Y - y) > 300) continue;
                Show("mission" + index, set.X, set.Y, "", root =>
                {
                    var taken = new List<(double X, double Y)>();
                    foreach (var item in set.Props)
                    {
                        var square = Square(index, set);
                        var turn = square?.Turn ?? 0;
                        var (px, py) = square is { } open ? Gde.Places.Dressing.Turned(open.X, open.Y, turn, item) : set.Spot(set.X, set.Y, item);
                        if (square is null && !Stand(set, taken, 3, ref px, ref py)) continue;
                        var node = Prop(root, item.Kind, new Vector3((float)(px - set.X), Height(px, py) + (float)item.Up, (float)(py - set.Y)), -(item.Angle + turn), new Color("c8261e"));
                        if (item.Kind != "spandoek") continue;
                        var banner = item.Text ?? "decor.banner." + set.Banner;
                        node.Rotation = new Vector3(0, -Mathf.Pi / 2 - (float)turn, 0);
                        // as large as the cloth takes it
                        var letters = Math.Min(0.6f, 7f / words(new(banner)).Length);
                        Words(node, words(new(banner)), new Vector3(0, 3.1f, 0.04f), 0, new Color("7a1f1f"), letters);
                        Words(node, words(new(banner)), new Vector3(0, 3.1f, -0.04f), Math.PI, new Color("7a1f1f"), letters);
                    }
                });
                var crowd = new List<(double X, double Y)>();
                for (var i = 0; i < set.People.Length; i++)
                {
                    var square = Square(index, set);
                    var turn = square?.Turn ?? 0;
                    var (px, py) = square is { } open ? Gde.Places.Dressing.Turned(open.X, open.Y, turn, set.People[i]) : set.Spot(set.X, set.Y, set.People[i]);
                    if (square is null && !Stand(set, crowd, 1, ref px, ref py)) continue;
                    _figures.Add((new WorldPos(px, py, Height(px, py)), set.People[i].Angle + turn, People + 100_000 + index * 100 + i,
                        set.People[i].Kind switch
                        {
                            "speler" => CharacterAction.Talk,
                            "zwaaien" => CharacterAction.Wave,
                            "juichen" => CharacterAction.Clap,
                            _ => i % 3 == 0 ? CharacterAction.Wave : CharacterAction.Move,
                        }));
                }
            }
    }

    private void Summer(double x, double y)
    {
        var special = Calendar.Special(session.Clock.Day)?.Id;
        var nearMarket = Math.Abs(Market.X - x) < 520 && Math.Abs(Market.Y - y) < 520;
        if (nearMarket && special == "bloemetjesmarkt") Show("flowers", Market.X, Market.Y, "", FlowerMarket);
        if (nearMarket && special == "ontzet") Show("flags", Market.X, Market.Y, "", Flags);
        var hour = session.Clock.Hour;
        if (hour is < 11 or > 22 || Math.Abs(Park.X - x) > 480 || Math.Abs(Park.Y - y) > 480 || session.Weather.At(x, y).Rain > 0.05) return;
        if (_picnic is null) Picnic();
        if (_picnic is null) return;
        Show("picnic", Park.X, Park.Y, _picnic!.Count.ToString(), root =>
        {
            for (var i = 0; i < _picnic.Count; i++)
            {
                var s = _picnic[i];
                Prop(root, "deken", new Vector3((float)(s.X - Park.X), Height(s.X, s.Y), (float)(s.Y - Park.Y)), s.Yaw, Cloths[i % Cloths.Length]);
            }
        });
        var seated = 0;
        for (var i = 0; i < _picnic!.Count && seated < 10; i++)
        {
            var s = _picnic[i];
            if (Math.Abs(s.X - x) > PicnicReach || Math.Abs(s.Y - y) > PicnicReach) continue;
            seated++;
            _figures.Add((new WorldPos(s.X, s.Y, Height(s.X, s.Y)), -s.Yaw, People + 5000 + i, CharacterAction.SitGround));
        }
    }

    // benches and bins in the known city parks, only where the ground is free
    private void Parks(double x, double y)
    {
        foreach (var park in Gde.Places.ParkBenches.Parks)
        {
            if (Math.Abs(park.X - x) > 300 || Math.Abs(park.Y - y) > 300) continue;
            Show("park" + park.Name, park.X, park.Y, "", root =>
            {
                foreach (var spot in Gde.Places.ParkBenches.Of(park))
                {
                    if (!Free(spot.X, spot.Y)) continue;
                    // the back of the mesh is at its negative z, so it looks along positive z
                    Prop(root, "bank", new Vector3((float)(spot.X - park.X), Height(spot.X, spot.Y), (float)(spot.Y - park.Y)), Math.PI / 2 - spot.Facing);
                    var (bx, by) = (spot.X - Math.Sin(spot.Facing) * 1.3, spot.Y + Math.Cos(spot.Facing) * 1.3);
                    if (spot.Bin && Free(bx, by)) Prop(root, "ton", new Vector3((float)(bx - park.X), Height(bx, by), (float)(by - park.Y)), 0);
                }
            });
        }
    }

    // the people in old clothes in the fortress (game/js/monumentdecor.js); the guns, trees and lanterns are baked
    private static readonly (double X, double Y, double Facing, bool Talks)[] Costumed =
        [(42462, 22810, 0.4, true), (42464, 22812, 3.6, true), (42485, 22796, 1.2, false), (42496, 22878, 2.2, false),
            (42502, 22734, -1, false), (42446, 22710, 0.9, true), (42448, 22712, 4, false)];

    private void Heritage(double x, double y)
    {
        var hour = session.Clock.Hour;
        if (hour is < 9 or > 21) return;
        for (var i = 0; i < Costumed.Length; i++)
        {
            var c = Costumed[i];
            if (Math.Abs(c.X - x) > 150 || Math.Abs(c.Y - y) > 150 || !Free(c.X, c.Y)) continue;
            _figures.Add((new WorldPos(c.X, c.Y, Height(c.X, c.Y)), c.Facing, People + 6000 + i, c.Talks ? CharacterAction.Talk : CharacterAction.Move));
        }
    }

    // blankets on the grass of the Noorderplantsoen, fixed by their order
    private void Picnic()
    {
        var found = new List<(double X, double Y, double Yaw)>();
        var random = new DeterministicRandom(4242);
        for (var t = 0; t < 1600 && found.Count < 40; t++)
        {
            var (x, y) = (Park.X + (random.NextDouble() - 0.5) * 420, Park.Y + (random.NextDouble() - 0.5) * 420);
            var yaw = random.NextDouble() * Math.Tau;
            if (session.World.SurfaceAt(x, y) != Gde.Vehicles.Surface.Grass || !Free(x, y) || found.Any(o => Math.Abs(o.X - x) < 3.2 && Math.Abs(o.Y - y) < 3.2)) continue;
            found.Add((x, y, yaw));
        }
        // nothing found means the ground there is not read yet: then look again next time
        _picnic = found.Count > 0 ? found : null;
    }

    private void FlowerMarket(Node3D root)
    {
        var n = 0;
        foreach (var row in (ReadOnlySpan<int>)[-5, 5, -13, 13, -21, 21, -29, 29])
            for (var col = -38.0; col <= 38 && n < 16; col += 4.2)
            {
                var (x, y) = (Market.X + col, Market.Y + row);
                // clear of the daily market
                if (Math.Abs(x - 162.77) < 40 && Math.Abs(y - 76.17) < 40 || !Free(x, y)) continue;
                Prop(root, "bloemkraam", new Vector3((float)col, Height(x, y), row), row < 0 ? 0 : Math.PI, Cloths[n % 4]);
                if (n++ == 0)
                {
                    var sign = Prop(root, "spandoek", new Vector3((float)col, Height(x, y), row + (row < 0 ? 2.5f : -2.5f)), 0);
                    Words(sign, words(new("decor.banner.flowers")), new Vector3(0, 3.1f, 0.04f), 0, new Color("7a1f1f"), 0.35f);
                }
            }
    }

    private void Flags(Node3D root)
    {
        for (var i = 0; i < 20; i++)
        {
            var (a, d) = (i * Math.Tau / 20, 22 + i * 37 % 36);
            var (x, y) = (Market.X + Math.Cos(a) * d, Market.Y + Math.Sin(a) * d);
            if (Free(x, y)) Prop(root, "vlag", new Vector3((float)(x - Market.X), Height(x, y), (float)(y - Market.Y)), a);
        }
    }
}
