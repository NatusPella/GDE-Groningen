using Gde.Core;
using Gde.Economy;
using Gde.Game.Characters;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// The corridors and the stairwell of the home tower, seen from behind the shoulder. One floor is built once and stands
/// three times (the own level and the ones above and below); walking up only moves them and writes other door numbers,
/// so the stairs never wait for anything to be built. Apartments are not built here: a door that is opened shows the
/// flat (FlatScene). The measures are those of <see cref="TowerBuilding"/>.
/// </summary>
public sealed partial class TowerHallScene : Node3D
{
    private const float H = (float)TowerBuilding.Storey, W = (float)TowerBuilding.Width, L = (float)TowerBuilding.Length;
    private const float Stairs = (float)TowerBuilding.Stairs, From = (float)TowerBuilding.FlightFrom, To = (float)TowerBuilding.FlightTo;
    private const double Reach = 2.1;

    private enum Kind { Lobby, Floor, Hatch }

    // one storey as it stands somewhere in the building
    private sealed class Module(Kind kind)
    {
        public readonly Kind Kind = kind;
        public readonly Node3D Root = new() { Visible = false };
        public readonly List<WorldSign> Numbers = [];
        public WorldSign? Level;
        // what may stand between the camera and whoever walks the stairs, with its box in the module
        public readonly List<(MeshInstance3D Mesh, Aabb Box)> Flights = [];
        public int At = -1;
    }

    private static readonly Dictionary<Vector3, BoxMesh> Boxes = [];
    private static readonly Dictionary<Color, StandardMaterial3D> Paints = [];

    private static readonly Color Floor_ = new("8a8378"), Wall = new("e6ddc9"), Plinth = new("7d8b86"), Ceiling = new("cfc8b8"),
        Leaf = new("5f7d8c"), Trim = new("f2ede0"), Brass = new("d9a53a"), Steel = new("9aa0a6"), Dark = new("2b2d30"),
        Step = new("a7a096"), Mail = new("4d6b63"), Sky = new("a9d3ee");

    private readonly Module _lobby = new(Kind.Lobby), _hatch = new(Kind.Hatch);
    private readonly Module[] _floors = [new(Kind.Floor), new(Kind.Floor), new(Kind.Floor)];
    private readonly Camera3D _camera = new() { Fov = 68, Current = true, Near = 0.08f };
    private readonly CharacterRenderer _people = CharacterRenderer.Create();
    private readonly Dictionary<PlayerId, Label3D> _names = [];
    private double _distance = Reach, _clock;

    /// <summary>What stands on the plate of an apartment next to its number; null for none.</summary>
    public Func<int, string?>? Plate { get; init; }
    public Func<int, string>? LevelName { get; init; }

    public Camera3D Camera => _camera;

    public TowerHallScene()
    {
        Build(_lobby);
        Build(_hatch);
        foreach (var module in _floors) Build(module);
        AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment
            {
                BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = new Color(0.55f, 0.72f, 0.88f),
                AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(1, 0.96f, 0.9f), AmbientLightEnergy = 0.55f,
                TonemapMode = Godot.Environment.ToneMapper.Filmic,
            },
        });
        AddChild(new DirectionalLight3D { RotationDegrees = new Vector3(-62, 35, 0), LightEnergy = 0.3f });
        AddChild(_people);
        AddChild(_camera);
    }

    private static BoxMesh Mesh(Vector3 size)
    {
        if (!Boxes.TryGetValue(size, out var mesh)) Boxes[size] = mesh = new BoxMesh { Size = size };
        return mesh;
    }

    private static StandardMaterial3D Paint(Color colour)
    {
        if (!Paints.TryGetValue(colour, out var paint)) Paints[colour] = paint = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.9f };
        return paint;
    }

    // a block by its corners, in the module's own metres
    private static MeshInstance3D Box(Node3D on, float x0, float y0, float z0, float x1, float y1, float z1, Color colour)
    {
        var node = new MeshInstance3D
        {
            Mesh = Mesh(new Vector3(x1 - x0, y1 - y0, z1 - z0)), MaterialOverride = Paint(colour),
            Position = new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
        };
        on.AddChild(node);
        return node;
    }

    private static WorldSign Words(Node3D on, string text, Vector3 at, float turn, float size = 0.0022f)
    {
        var sign = new WorldSign
        {
            Text = text, Position = at, Rotation = new Vector3(0, turn, 0), PixelSize = size, FontSize = 64, Modulate = Dark, OutlineSize = 0, DoubleSided = false,
        };
        on.AddChild(sign);
        return sign;
    }

    private void Build(Module m)
    {
        var at = m.Root;
        AddChild(at);
        var corridor = m.Kind != Kind.Hatch;
        // the floor slab is the ceiling of the storey below; the stairwell stays open
        if (corridor)
        {
            Box(at, 0, -0.16f, 0, Stairs, 0, W, Floor_);
            for (var x = 3; x < 18; x += 6) Box(at, x - 0.5f, -0.175f, W / 2 - 0.12f, x + 0.5f, -0.16f, W / 2 + 0.12f, Trim);
        }
        Box(at, Stairs, -0.16f, 0, From, 0, W, Floor_);
        // the long walls, the ends
        Box(at, corridor ? 0 : Stairs, 0, -0.12f, L, H, 0, Wall);
        Box(at, corridor ? 0 : Stairs, 0, W, L, H, W + 0.12f, Wall);
        Box(at, L, 0, 0, L + 0.12f, H, W, Wall);
        Box(at, corridor ? -0.12f : Stairs - 0.12f, 0, -0.12f, corridor ? 0 : Stairs, H, W + 0.12f, Wall);
        if (corridor)
            foreach (var z in (ReadOnlySpan<float>)[0.005f, W - 0.015f]) Box(at, 0, 0, z, Stairs, 0.9f, z + 0.01f, Plinth);
        // the window on the half landing lets the day in
        Box(at, L - 0.02f, H / 2 + 0.9f, 0.5f, L, H / 2 + 2.1f, W - 0.5f, Sky);
        at.AddChild(new OmniLight3D { Position = new Vector3(21, 2.2f, W / 2), LightColor = new Color(1, 0.93f, 0.82f), LightEnergy = 0.5f, OmniRange = 5.5f });
        if (m.Kind != Kind.Hatch) Flights(m);
        m.Level = Words(at, "", new Vector3(Stairs + 0.7f, 2.05f, 0.02f), 0, 0.004f);
        if (corridor)
        {
            foreach (var x in (ReadOnlySpan<float>)[3, 9, 15])
                at.AddChild(new OmniLight3D { Position = new Vector3(x, 2.5f, W / 2), LightColor = new Color(1, 0.9f, 0.74f), LightEnergy = 0.55f, OmniRange = 4.5f });
            Lifts(at);
        }
        switch (m.Kind)
        {
            case Kind.Floor:
                for (var door = 1; door <= Tower.PerFloor; door++) Door(m, door);
                break;
            case Kind.Lobby:
                Box(at, 0.005f, 0, 0.5f, 0.04f, 2.3f, W - 0.5f, new Color("2f7f78"));
                Box(at, 0.04f, 0.9f, 0.62f, 0.05f, 2.15f, W - 0.62f, Sky);
                Box(at, 0.05f, 1.0f, W - 0.78f, 0.09f, 1.08f, W - 0.68f, Brass);
                // mailboxes and a mat
                for (var i = 0; i < 16; i++)
                    Box(at, 5 + i % 8 * 0.42f, 1.0f + i / 8 * 0.34f, 0.005f, 5.36f + i % 8 * 0.42f, 1.3f + i / 8 * 0.34f, 0.06f, Mail);
                Box(at, 0.3f, 0, 0.7f, 1.4f, 0.012f, W - 0.7f, Dark);
                break;
            case Kind.Hatch:
                Box(at, Stairs + 0.005f, 0, 0.6f, Stairs + 0.05f, 2.2f, W - 0.6f, Leaf);
                Box(at, Stairs + 0.05f, 1.0f, 0.75f, Stairs + 0.1f, 1.08f, 0.85f, Brass);
                Words(at, "DAK", new Vector3(Stairs + 0.06f, 1.75f, W / 2), Mathf.Pi / 2, 0.004f);
                Box(at, Stairs, H - 0.1f, 0, L, H, W, Ceiling);
                break;
        }
    }

    // south goes up to the half landing, north on to the next floor; a low rail between them
    private static void Flights(Module m)
    {
        const int steps = 8;
        var run = (To - From) / steps;
        void Piece(float x0, float y0, float z0, float x1, float y1, float z1, Color colour)
        {
            var mesh = Box(m.Root, x0, y0, z0, x1, y1, z1, colour);
            m.Flights.Add((mesh, new Aabb(new Vector3(x0, y0, z0), new Vector3(x1 - x0, y1 - y0, z1 - z0))));
        }
        for (var i = 0; i < steps; i++)
        {
            var (up, back) = ((i + 1) * H / 2 / steps, H - i * H / 2 / steps);
            Piece(From + i * run, up - 0.2f, W / 2 + 0.03f, From + (i + 1) * run, up, W, i % 2 == 0 ? Step : Step.Darkened(0.12f));
            Piece(From + i * run, back - H / 2 / steps - 0.2f, 0, From + (i + 1) * run, back - H / 2 / steps, W / 2 - 0.03f, i % 2 == 0 ? Step : Step.Darkened(0.12f));
        }
        Piece(To, H / 2 - 0.16f, 0, L, H / 2, W, Floor_);
        // posts and a handrail that climbs with each flight
        for (var i = 0; i <= 4; i++)
        {
            var x = From + i * (To - From) / 4;
            var y = H / 2 * i / 4;
            Piece(x - 0.02f, y, W / 2 - 0.02f, x + 0.02f, y + 0.95f, W / 2 + 0.02f, Steel);
            Piece(x - 0.02f, H - y, W / 2 - 0.02f, x + 0.02f, H - y + 0.95f, W / 2 + 0.02f, Steel);
        }
        var slope = Mathf.Atan2(H / 2, To - From);
        var length = new Vector2(To - From, H / 2).Length();
        foreach (var (y, turn) in (ReadOnlySpan<(float, float)>)[(H / 4 + 0.95f, slope), (H * 3 / 4 + 0.95f, -slope)])
            m.Root.AddChild(new MeshInstance3D
            {
                Mesh = Mesh(new Vector3(length, 0.05f, 0.06f)), MaterialOverride = Paint(Dark),
                Position = new Vector3((From + To) / 2, y, W / 2), Rotation = new Vector3(0, 0, turn),
            });
    }

    private static void Lifts(Node3D at)
    {
        for (var lift = 0; lift < TowerBuilding.Lifts; lift++)
        {
            var (x, z) = TowerBuilding.Lift(lift);
            var (px, inward) = ((float)x, lift == 0 ? 1f : -1f);
            var wall = (float)z;
            void Slab(float x0, float y0, float x1, float y1, float deep, Color colour) =>
                Box(at, x0, y0, Math.Min(wall, wall + inward * deep), x1, y1, Math.Max(wall, wall + inward * deep), colour);
            Slab(px - 0.66f, 0, px + 0.66f, 2.3f, 0.03f, Dark);
            Slab(px - 0.58f, 0, px - 0.01f, 2.2f, 0.05f, Steel);
            Slab(px + 0.01f, 0, px + 0.58f, 2.2f, 0.05f, Steel);
            Slab(px + 0.75f, 1.05f, px + 0.85f, 1.3f, 0.05f, Brass);
            Words(at, "LIFT", new Vector3(px, 2.45f, wall + inward * 0.02f), lift == 0 ? 0 : Mathf.Pi, 0.003f);
        }
    }

    private static void Door(Module m, int door)
    {
        var (x, z) = TowerBuilding.Door(door);
        var (px, wall, inward) = ((float)x, (float)z, door <= 4 ? 1f : -1f);
        void Slab(float x0, float y0, float x1, float y1, float deep, Color colour) =>
            Box(m.Root, x0, y0, Math.Min(wall, wall + inward * deep), x1, y1, Math.Max(wall, wall + inward * deep), colour);
        Slab(px - 0.56f, 0, px + 0.56f, 2.22f, 0.025f, Trim);
        Slab(px - 0.47f, 0, px + 0.47f, 2.12f, 0.045f, Leaf);
        Slab(px + 0.26f, 1.0f, px + 0.38f, 1.05f, 0.09f, Brass);
        m.Numbers.Add(Words(m.Root, "", new Vector3(px, 1.65f, wall + inward * 0.06f), door <= 4 ? 0 : Mathf.Pi));
    }

    // the module that shows this level, moved and renumbered if it showed another
    private void Show(Module m, int level)
    {
        m.Root.Visible = true;
        if (m.At == level) return;
        m.At = level;
        m.Root.Position = new Vector3(0, level * H, 0);
        for (var i = 0; i < m.Numbers.Count; i++)
        {
            var number = level * 100 + i + 1;
            m.Numbers[i].Text = Plate?.Invoke(number) is { } name ? $"{number}\n{name}" : number.ToString(System.Globalization.CultureInfo.InvariantCulture);
        }
        m.Level!.Text = LevelName?.Invoke(level) ?? "";
    }

    private void Levels(double h)
    {
        var own = (int)Math.Floor((h + 0.05) / TowerBuilding.Storey);
        var (lobby, hatch) = (false, false);
        Span<bool> used = stackalloc bool[3];
        for (var level = own - 1; level <= own + 2; level++)
        {
            if (level < 0 || level > TowerBuilding.RoofLevel) continue;
            if (level == 0) { Show(_lobby, 0); lobby = true; }
            else if (level == TowerBuilding.RoofLevel) { Show(_hatch, level); hatch = true; }
            // one level always keeps its module: nothing is renumbered that is in sight already
            else if (level <= own + 1)
            {
                Show(_floors[level % 3], level);
                used[level % 3] = true;
            }
        }
        _lobby.Root.Visible = lobby;
        _hatch.Root.Visible = hatch;
        for (var i = 0; i < 3; i++)
            if (!used[i]) _floors[i].Root.Visible = false;
    }

    // a flight or a half landing between the camera and the walker turns to glass
    private void Fade(Vector3 camera, Vector3 head, double delta)
    {
        foreach (var m in _floors.Append(_lobby))
        {
            if (!m.Root.Visible) continue;
            var lift = m.Root.Position;
            foreach (var (mesh, box) in m.Flights)
            {
                var there = new Aabb(box.Position + lift, box.Size);
                var wanted = there.IntersectsSegment(camera, head) || there.Grow(0.15f).HasPoint(camera) ? 0.8f : 0;
                mesh.Transparency = Mathf.MoveToward(mesh.Transparency, wanted, (float)delta * 5);
            }
        }
    }

    /// <summary>One frame: the levels round the walker, the camera, the people.</summary>
    public void Frame(PlayerId me, TowerSpot at, double heading, double speed, PersonStyle style, double yaw, double pitch, double delta,
        IReadOnlyList<RoomGuest> others)
    {
        _clock += delta;
        Levels(at.H);
        var eye = TowerBuilding.Eye(at, yaw, Reach);
        // in at once, so it never looks through a wall; out again gently
        _distance = eye.Distance < _distance || delta <= 0 ? eye.Distance : Math.Min(eye.Distance, _distance + delta * 1.8);
        var eased = TowerBuilding.Eye(at, yaw, _distance);
        var head = new Vector3((float)at.X, (float)at.H + 1.45f, (float)at.Z);
        var wanted = new Vector3((float)eased.X, (float)eased.Y, (float)eased.Z);
        _camera.Position = delta <= 0 ? wanted : new Vector3(wanted.X, Mathf.Lerp(_camera.Position.Y, wanted.Y, (float)Math.Min(1, delta * 10)), wanted.Z);
        var look = head + new Vector3((float)Math.Sin(yaw), 0, (float)Math.Cos(yaw)) * 0.9f + Vector3.Down * (float)((pitch - 0.3) * 1.6);
        _camera.LookAt(look, Vector3.Up);
        Fade(_camera.Position, head, delta);
        _people.Begin();
        // so close that the head would fill the picture: look past it
        if (_camera.Position.DistanceTo(head) > 0.55f) _people.Show(me, new WorldPos(at.X, at.Z, at.H), heading, speed, style, CharacterAction.Move);
        else _people.Hide(me);
        var level = TowerBuilding.Level(at.H);
        if (level is >= 1 and <= Tower.Floors)
            for (var n = 0; n < 2; n++)
            {
                if ((level + n) % 3 == 0) continue;
                var (x, z, facing) = TowerBuilding.Neighbour(level, n, _clock);
                _people.Set(1000 + n, new WorldPos(x, z, level * TowerBuilding.Storey), facing, 0.6, level * 31 + n * 7 + 5);
            }
        Guests(others);
        _people.Draw(1, 0, 0, _camera, delta);
    }

    private void Guests(IReadOnlyList<RoomGuest> others)
    {
        foreach (var gone in _names.Keys.Where(id => others.All(o => o.Player != id)).ToArray())
        {
            _people.Hide(gone);
            _names.Remove(gone, out var label);
            label!.QueueFree();
        }
        foreach (var o in others)
        {
            _people.Show(o.Player, new WorldPos(o.X, o.Z, o.Height), o.Heading, o.Speed, o.Style, CharacterAction.Move);
            if (!_names.TryGetValue(o.Player, out var name)) AddChild(_names[o.Player] = name = RoomGuest.Tag(o));
            name.Position = new Vector3((float)o.X, (float)o.Height + 2.05f, (float)o.Z);
        }
    }
}
