using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.VehicleModels;
using Gde.Story;
using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The people and things of one player's story: whoever is visited, Tammo or Tessa walking along, props at the
/// spots, the vehicle being chased and the column. Presentation only; what stands where comes from
/// <see cref="StoryWorld.Cast"/>. People and vehicles go through the shared renderers every tick.
/// </summary>
public partial class StoryStage : Node3D
{
    private const long People = 9_000_000_000, Mounts = 9_100_000_000;
    private const double FollowBehind = 1.8, FollowSpeed = 6.5, Lost = 25, Spacing = 9;

    private static readonly string[] Women =
    [
        "tessa", "oma-trijntje", "tante-aaltje", "geesje", "willemien", "mem-terpstra", "femke", "hettie", "beppe", "anneke", "annemarie",
        "ypie-boekema", "dina", "noor", "roelfien", "ria-mollema", "wietske-doornbos", "jikke-mulderij", "hennie-zwiers", "aukje-dijkema",
        "mintje", "harmke", "annechien-lanting", "jantina", "gea", "stien", "lieke", "buurvrouw",
    ];

    private readonly GameSession _session = null!;
    private readonly PlayerId _me;
    private readonly StoryCast _cast = new();
    private readonly Dictionary<(double, double, int), WorldPos> _spots = [];
    private readonly List<(StoryPropKind Kind, Node3D Node)> _props = [];
    private readonly List<(double X, double Y)> _trail = [];
    private readonly Dictionary<bool, int> _leads = [];
    private readonly StandardMaterial3D[] _paint = new StandardMaterial3D[8];
    private double _mateX, _mateY, _mateHeading, _mateSpeed;
    private bool _placed, _mateTessa;

    public StoryStage() => throw new NotSupportedException();

    public StoryStage(GameSession session, PlayerId me) => (_session, _me) = (session, me);

    private bool Tessa => _session.Story.IsTessa(_me);

    /// <summary>Where the own companion walks; null while they are not beside the player.</summary>
    public WorldPos? Mate => _placed ? new WorldPos(_mateX, _mateY, _session.World.Terrain!.TerrainHeight(_mateX, _mateY)) : null;

    /// <summary>The name of the companion, for what is said about them.</summary>
    public TextKey CompanionName => new(Tessa ? "speaker.tammo" : "speaker.tessa");

    /// <summary>The look of the player: Tammo, or Tessa after switching.</summary>
    public int LeadSeed => Seed(Tessa ? "speaker.tessa" : "speaker.tammo");

    /// <summary>Call once per tick between Begin and Draw of the renderers. <paramref name="riding"/>: the player is in something.</summary>
    public void Tick(CharacterRenderer people, VehicleFleet fleet, WorldPos focus, bool riding)
    {
        _session.StoryWorld.Cast(_me, _session.StoryContent, _cast);
        foreach (var figure in _cast.Figures)
        {
            var at = Stand(figure.X, figure.Y, figure.Place);
            if (at.DistanceTo(focus) > 200) continue;
            var near = at.DistanceTo(focus) < 9;
            var heading = Math.Atan2(focus.Y - at.Y, focus.X - at.X);
            people.Set(People + Seed(figure.Speaker), at, heading, 0, Seed(figure.Speaker), action: near ? CharacterAction.Talk : CharacterAction.Move);
        }
        foreach (var mount in _cast.Mounts)
        {
            var at = Ground(mount.X, mount.Y);
            var bike = mount.Model.EndsWith("fiets", StringComparison.Ordinal);
            fleet.Set(Mounts + mount.Index, mount.Model, at, mount.Heading, Paint(mount.Model), mount.Speed, rider: bike);
        }
        Companion(people, focus, riding);
        Column(fleet, focus, riding);
    }

    private Color Paint(string model) => Models.DefaultPaint(_session.VehicleCatalog[model]);

    private WorldPos Ground(double x, double y) => new(x, y, _session.World.Terrain!.TerrainHeight(x, y));

    // the spot the story names, or the nearest place beside it where somebody can stand
    private WorldPos Stand(double x, double y, int place)
    {
        if (_spots.TryGetValue((x, y, place), out var known)) return known;
        var terrain = _session.World.Terrain!;
        var (bx, by) = (x + place * 1.4, y + place * 0.6);
        for (var r = 0.0; r < 40; r += 1.5)
        for (var a = 0.0; a < 6.28; a += r == 0 ? 7 : 1.5 / r)
        {
            var (px, py) = (bx + Math.Cos(a) * r, by + Math.Sin(a) * r);
            if (terrain.CanStand(px, py, terrain.GroundHeight(px, py))) return _spots[(x, y, place)] = new WorldPos(px, py, terrain.GroundHeight(px, py));
        }
        return _spots[(x, y, place)] = Ground(x, y);
    }

    // follows the footsteps of the player, so it walks around the walls the player walked around
    private void Companion(CharacterRenderer people, WorldPos focus, bool riding)
    {
        if (riding)
        {
            _placed = false;
            return;
        }
        if (!_placed || _mateTessa != Tessa || focus.DistanceTo(new WorldPos(_mateX, _mateY)) > Lost)
        {
            var other = _mateTessa != Tessa && _placed;
            var spot = other ? new WorldPos(_mateX, _mateY) : Stand(focus.X + 1.3, focus.Y, 0);
            (_mateX, _mateY, _placed, _mateTessa) = (spot.X, spot.Y, true, Tessa);
            _trail.Clear();
        }
        if (_trail.Count == 0 || focus.DistanceTo(new WorldPos(_trail[^1].X, _trail[^1].Y)) > 0.6) _trail.Add((focus.X, focus.Y));
        if (_trail.Count > 80) _trail.RemoveAt(0);
        var step = FollowSpeed * Simulation.TickSeconds;
        _mateSpeed = 0;
        if (focus.DistanceTo(new WorldPos(_mateX, _mateY)) > FollowBehind && _trail.Count > 0)
        {
            var (tx, ty) = _trail[0];
            double dx = tx - _mateX, dy = ty - _mateY, d = Math.Sqrt(dx * dx + dy * dy);
            if (d <= step) _trail.RemoveAt(0);
            if (d > 1e-3)
            {
                var move = Math.Min(step, d);
                (_mateX, _mateY) = (_mateX + dx / d * move, _mateY + dy / d * move);
                _mateHeading = Math.Atan2(dy, dx);
                _mateSpeed = focus.DistanceTo(new WorldPos(_mateX, _mateY)) > 5 ? FollowSpeed : 2.4;
            }
        }
        var seed = Seed(Tessa ? "speaker.tammo" : "speaker.tessa");
        people.Set(People - 1, new WorldPos(_mateX, _mateY, _session.World.Terrain!.GroundHeight(_mateX, _mateY, focus.Height)),
            _mateHeading, _mateSpeed, seed);
    }

    private readonly List<(double X, double Y)> _road = [];

    // vehicles that drive where the player drove, one behind the other
    private void Column(VehicleFleet fleet, WorldPos focus, bool riding)
    {
        if (_cast.Convoy.Length == 0)
        {
            _road.Clear();
            return;
        }
        if (riding && (_road.Count == 0 || focus.DistanceTo(new WorldPos(_road[^1].X, _road[^1].Y)) > 1.5)) _road.Add((focus.X, focus.Y));
        if (_road.Count > 200) _road.RemoveAt(0);
        var behind = 0.0;
        var next = 0;
        for (var i = _road.Count - 1; i > 0 && next < _cast.Convoy.Length; i--)
        {
            double dx = _road[i].X - _road[i - 1].X, dy = _road[i].Y - _road[i - 1].Y;
            behind += Math.Sqrt(dx * dx + dy * dy);
            if (behind < Spacing * (next + 1)) continue;
            var model = _cast.Convoy[next];
            fleet.Set(Mounts + 10 + next, model, Ground(_road[i - 1].X, _road[i - 1].Y), Math.Atan2(dy, dx), Paint(model), 8,
                rider: model.EndsWith("fiets", StringComparison.Ordinal));
            next++;
        }
    }

    // a seed whose look is a woman or a man, the same for one name on every screen (CharacterLook.From picks the rig by its hash)
    private int Seed(string speaker)
    {
        var woman = Array.Exists(Women, w => speaker.EndsWith("." + w, StringComparison.Ordinal)) || speaker.Contains(".mevrouw-", StringComparison.Ordinal);
        var seed = 0;
        foreach (var c in speaker) seed = (seed * 31 + c) & 0xfffff;
        for (; ; seed++)
        {
            var x = Math.Sin(seed * 12.9898 + 78.233) * 43758.5453;
            if ((x - Math.Floor(x) < 0.5) == woman) return seed;
        }
    }

    /// <summary>Once per frame: the props at their spots.</summary>
    public void Draw(double originX, double originY)
    {
        for (var i = 0; i < _cast.Props.Count; i++)
        {
            var prop = _cast.Props[i];
            if (i == _props.Count) _props.Add((prop.Kind, Build(prop.Kind)));
            else if (_props[i].Kind != prop.Kind)
            {
                _props[i].Node.QueueFree();
                _props[i] = (prop.Kind, Build(prop.Kind));
            }
            var node = _props[i].Node;
            node.Visible = true;
            var height = _session.World.Terrain!.TerrainHeight(prop.X, prop.Y);
            node.Position = new Vector3((float)(prop.X - originX), (float)height, (float)(prop.Y - originY));
        }
        for (var i = _cast.Props.Count; i < _props.Count; i++) _props[i].Node.Visible = false;
    }

    private Node3D Build(StoryPropKind kind)
    {
        var node = new Node3D();
        AddChild(node);
        void Box(float w, float h, float d, float x, float y, float z, int colour) =>
            Part(new BoxMesh { Size = new Vector3(w, h, d) }, new Vector3(x, y, z), colour);
        void Part(Mesh mesh, Vector3 at, int colour) =>
            node.AddChild(new MeshInstance3D { Mesh = mesh, Position = at, MaterialOverride = Material(colour) });
        switch (kind)
        {
            case StoryPropKind.Bird:
                Box(0.22f, 0.18f, 0.34f, 0, 0.14f, 0, 3);
                Box(0.14f, 0.14f, 0.14f, 0, 0.28f, 0.16f, 3);
                Box(0.04f, 0.04f, 0.1f, 0, 0.27f, 0.27f, 2);
                break;
            case StoryPropKind.Safe:
                Box(0.9f, 1, 0.8f, 0, 0.5f, 0, 4);
                Box(0.22f, 0.22f, 0.06f, 0, 0.6f, 0.42f, 2);
                break;
            case StoryPropKind.Cabinet:
                Box(0.8f, 1.4f, 0.35f, 0, 0.7f, 0, 3);
                Box(0.3f, 0.2f, 0.05f, 0, 1.1f, 0.2f, 2);
                break;
            case StoryPropKind.Crate:
                Box(0.8f, 0.6f, 0.8f, 0, 0.3f, 0, 5);
                Box(0.5f, 0.4f, 0.5f, 0.2f, 0.8f, 0, 5);
                break;
            case StoryPropKind.Oven:
                Box(1.4f, 0.9f, 0.7f, 0, 0.45f, 0, 4);
                Box(1.2f, 0.06f, 0.55f, 0, 0.93f, 0, 1);
                Box(0.16f, 0.14f, 0.16f, -0.3f, 1.03f, 0, 2);
                Box(0.16f, 0.14f, 0.16f, 0.1f, 1.03f, 0.1f, 2);
                break;
            case StoryPropKind.Lasers:
                for (var i = 0; i < 4; i++) Box(5, 0.03f, 0.03f, 0, 0.35f + i * 0.35f, i % 2 * 1.2f - 0.6f, 1);
                Box(0.2f, 1.7f, 0.2f, -2.6f, 0.85f, 0, 4);
                Box(0.2f, 1.7f, 0.2f, 2.6f, 0.85f, 0, 4);
                break;
            case StoryPropKind.Ball:
                Part(new SphereMesh { Radius = 0.15f, Height = 0.3f, RadialSegments = 8, Rings = 4 }, new Vector3(0, 0.15f, 0), 0);
                break;
            case StoryPropKind.Net:
                Box(0.1f, 1, 0.1f, -3, 0.5f, 0, 4);
                Box(0.1f, 1, 0.1f, 3, 0.5f, 0, 4);
                Box(6, 0.5f, 0.02f, 0, 0.7f, 0, 0);
                break;
            case StoryPropKind.Egg:
                Part(new SphereMesh { Radius = 0.16f, Height = 0.42f, RadialSegments = 8, Rings = 5 }, new Vector3(0, 0.9f, 0), 2);
                Box(0.4f, 0.7f, 0.4f, 0, 0.35f, 0, 5);
                break;
            case StoryPropKind.Flag:
                Box(0.1f, 2.4f, 0.1f, 0, 1.2f, 0, 0);
                Box(0.9f, 0.55f, 0.04f, 0.5f, 2.1f, 0, 1);
                break;
            case StoryPropKind.Ring:
                node.AddChild(new MeshInstance3D
                {
                    Mesh = new TorusMesh { InnerRadius = 11, OuterRadius = 12.5f },
                    Position = new Vector3(0, 40, 0),
                    Rotation = new Vector3(Mathf.Pi / 2, -1.33f + Mathf.Pi / 2, 0),
                    MaterialOverride = Material(2),
                });
                break;
        }
        return node;
    }

    // white, red, gold, slate, steel, wood
    private StandardMaterial3D Material(int colour) => _paint[colour] ??= new StandardMaterial3D
    {
        AlbedoColor = colour switch
        {
            0 => new Color(0.9f, 0.9f, 0.86f), 1 => new Color(0.85f, 0.15f, 0.1f), 2 => new Color(1, 0.75f, 0.15f),
            3 => new Color(0.35f, 0.4f, 0.48f), 4 => new Color(0.55f, 0.56f, 0.58f), _ => new Color(0.55f, 0.38f, 0.2f),
        },
        Roughness = 0.8f,
    };
}
