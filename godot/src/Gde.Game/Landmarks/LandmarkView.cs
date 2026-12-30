using Gde.Interiors;
using Godot;

namespace Gde.Game.Landmarks;

/// <summary>A sign with letters on a landmark: where in its frame, which way it faces (about the vertical) and its size.</summary>
internal readonly record struct Sign(Vector3 At, float Turn, string Text, float Height, uint Colour = 0xf4efe2);

/// <summary>
/// One landmark in its own frame. <see cref="Far"/> is the silhouette from a distance, <see cref="Near"/> the walls and
/// windows, <see cref="Fine"/> what is only seen close by, <see cref="Inside"/> the rooms of a hall one can walk into.
/// </summary>
internal abstract class Landmark
{
    public abstract double X { get; }
    public abstract double Y { get; }
    public virtual double Angle => 0;
    /// <summary>The hall (halls.bin) whose rooms this landmark draws itself.</summary>
    public virtual string? Hall => null;

    public abstract void Far(Kit kit);
    public abstract void Near(Kit kit, Kit fine, IReadOnlyList<HallRoom> rooms);
    public virtual void Inside(Kit kit, IReadOnlyList<HallRoom> rooms) { }
    public virtual IEnumerable<Sign> Signs() => [];
    public virtual IEnumerable<Sign> InsideSigns(IReadOnlyList<HallRoom> rooms) => [];

    /// <summary>A hall room in this frame: its middle, its long and cross axis and half sizes.</summary>
    protected (Vector2 At, Vector2 U, Vector2 V) Frame(HallRoom room)
    {
        double c = Math.Cos(Angle), s = Math.Sin(Angle);
        var u = new Vector2((float)(room.Ux * c + room.Uy * s), (float)(room.Uy * c - room.Ux * s));
        return (Local(room.X, room.Y), u, new Vector2(-u.Y, u.X));
    }

    /// <summary>
    /// Floor, ceiling and walls of the walk-in rooms: a wall stands where no other room lies behind it, a lintel where
    /// a lower room does. Nothing is built where <paramref name="outside"/> says the street begins.
    /// </summary>
    protected void Shell(Kit kit, IReadOnlyList<HallRoom> rooms, Func<HallRoom, (uint Floor, uint Wall, uint Ceiling)> paint, Func<Vector2, bool> outside,
        (Vector2 At, float Radius, bool Floor, bool Ceiling)? well = null)
    {
        foreach (var room in rooms)
        {
            var (at, u, v) = Frame(room);
            var (floor, wall, ceiling) = paint(room);
            float hl = (float)room.HalfLength, hw = (float)room.HalfWidth;
            Vector2[] corners = [at - u * hl - v * hw, at + u * hl - v * hw, at + u * hl + v * hw, at - u * hl + v * hw];
            // rooms overlap at their doors: a hair apart, the floors and ceilings do not flicker
            var lift = 0.03 + 0.002 * IndexOf(rooms, room);
            Slab(kit, corners, lift, floor, Skin.Paving, false, well is { Floor: true } w ? (w.At, w.Radius) : null);
            Slab(kit, corners, room.Height - lift, ceiling, Skin.Plain, true, well is { Ceiling: true } c ? (c.At, c.Radius) : null);
            for (var i = 0; i < 4; i++)
            {
                Vector2 a = corners[i], b = corners[(i + 1) % 4];
                var along = (b - a).Normalized();
                var outward = ((a + b) / 2 - at).Normalized();
                var face = Kit.Face.Of(a, b, -outward);
                var length = (b - a).Length();
                int n = (int)Math.Ceiling(length / 0.2f);
                double start = 0, open = Open(rooms, room, a + along * (length / n * 0.5f) + outward * 0.15f, outside);
                for (var k = 1; k <= n; k++)
                {
                    var next = k == n ? -2 : Open(rooms, room, a + along * (length / n * (k + 0.5f)) + outward * 0.15f, outside);
                    if (next == open) continue;
                    var end = length / (double)n * k;
                    if (open < room.Height)
                        kit.Quad(face.At(start, open), face.At(end, open), face.At(end, room.Height), face.At(start, room.Height), face.Normal, wall);
                    (start, open) = (end, next);
                }
            }
        }
    }

    // a floor or ceiling, with a round hole where a stair goes through
    private static void Slab(Kit kit, Vector2[] corners, double y, uint colour, Skin skin, bool down, (Vector2 At, float Radius)? hole)
    {
        if (hole is not var (at, radius) || !Geometry2D.IsPointInPolygon(at, corners))
        {
            Vector3 P(int i) => Kit.V(corners[i].X, y, corners[i].Y);
            kit.Quad(P(0), P(1), P(2), P(3), down ? Vector3.Down : Vector3.Up, colour, skin);
            return;
        }
        // in two halves through the middle of the hole: each is one outline without a hole in it
        var circle = Enumerable.Range(0, 32).Select(i => at + Vector2.FromAngle(i * Mathf.Tau / 32) * radius).ToArray();
        var across = (corners[1] - corners[0]).Normalized() * 200;
        var up = new Vector2(-across.Y, across.X);
        foreach (var side in new[] { up, -up })
            foreach (var half in Geometry2D.IntersectPolygons(corners, new[] { at - across, at + across, at + across + side, at - across + side }))
                foreach (var ring in Geometry2D.ClipPolygons(half, circle))
                    kit.Cap(ring, y, colour, skin, down);
    }

    private static int IndexOf(IReadOnlyList<HallRoom> rooms, HallRoom room)
    {
        for (var i = 0; i < rooms.Count; i++)
            if (ReferenceEquals(rooms[i], room)) return i;
        return 0;
    }

    // how high the way through is at a spot just beyond a wall: 0 is a closed wall
    private double Open(IReadOnlyList<HallRoom> rooms, HallRoom own, Vector2 spot, Func<Vector2, bool> outside)
    {
        if (outside(spot)) return own.Height;
        var high = 0.0;
        foreach (var other in rooms)
            if (!ReferenceEquals(other, own) && Has(other, spot.X, spot.Y)) high = Math.Max(high, Math.Min(own.Height, other.Height));
        return high;
    }

    /// <summary>A spot of the map in this landmark's frame.</summary>
    public Vector2 Local(double x, double y)
    {
        double dx = x - X, dy = y - Y, c = Math.Cos(Angle), s = Math.Sin(Angle);
        return new((float)(dx * c + dy * s), (float)(dy * c - dx * s));
    }

    /// <summary>Holes where the walk-in door rooms of the hall cross a wall, so the doors are where one can walk.</summary>
    protected List<Hole> Ways(Kit.Face face, IReadOnlyList<HallRoom> rooms, double foot = 0)
    {
        var holes = new List<Hole>();
        foreach (var room in rooms.Where(r => r.Door))
        {
            double? first = null, last = null;
            for (double s = 0; s <= face.Length; s += 0.1)
            {
                var at = face.At(s, 0);
                if (!Has(room, at.X, at.Z)) continue;
                first ??= s;
                last = s;
            }
            if (first is { } a && last is { } b && b - a > 1.2) holes.Add(new Hole(a, b, foot, foot + room.Height));
        }
        return holes;
    }

    protected bool Has(HallRoom room, float x, float z)
    {
        double c = Math.Cos(Angle), s = Math.Sin(Angle);
        return room.Has(X + x * c - z * s, Y + x * s + z * c);
    }
}

/// <summary>
/// The landmarks of the city the game builds itself: station, museum, Academiegebouw and stadium. The silhouette is
/// always there; walls, details and rooms are made when the player comes near. Fixed data only, so the same for everyone.
/// </summary>
public sealed partial class LandmarkView(Func<double, double, double> ground, HallSet halls, Func<string, string> text) : Node3D
{
    private const float NearTo = 420, FineTo = 140, InsideTo = 110;

    private readonly Landmark[] _all = [new Station(), new Museum(), new Academy(), new Stadium()];
    private Node3D?[] _far = [], _near = [], _inside = [];
    private readonly double?[] _heights = new double?[4];

    private static ShaderMaterial? _material, _indoor;
    private static ShaderMaterial Material => _material ??= new ShaderMaterial { Shader = GD.Load<Shader>("res://Landmarks/landmark.gdshader") };

    private static ShaderMaterial Indoor
    {
        get
        {
            if (_indoor is null)
            {
                _indoor = new ShaderMaterial { Shader = Material.Shader };
                _indoor.SetShaderParameter("indoor", 1f);
            }
            return _indoor;
        }
    }

    public static IReadOnlySet<string> Halls { get; } = new HashSet<string> { "hoofdstation", "groningermuseum" };

    public override void _Ready()
    {
        (_far, _near, _inside) = (new Node3D?[_all.Length], new Node3D?[_all.Length], new Node3D?[_all.Length]);
        for (var i = 0; i < _all.Length; i++)
        {
            var kit = new Kit();
            _all[i].Far(kit);
            _far[i] = Holder(_all[i], kit.Instance(Material));
        }
    }

    private Node3D Holder(Landmark landmark, Node3D? child)
    {
        var node = new Node3D { Rotation = new Vector3(0, (float)-landmark.Angle, 0) };
        if (child is not null) node.AddChild(child);
        AddChild(node);
        return node;
    }

    private IReadOnlyList<HallRoom> Rooms(Landmark landmark) =>
        halls.All.FirstOrDefault(h => h.Id == landmark.Hall)?.Rooms ?? [];

    /// <summary>Call every frame with the focus of the view (world metres) and the floating origin.</summary>
    public void Update(double x, double y, double originX, double originY)
    {
        for (var i = 0; i < _all.Length; i++)
        {
            var landmark = _all[i];
            // asked once, or the tiles under it are read again from wherever the player is (see MarktView)
            var height = _heights[i] ??= ground(landmark.X, landmark.Y);
            var at = new Vector3((float)(landmark.X - originX), (float)height, (float)(landmark.Y - originY));
            var distance = Math.Sqrt(Math.Pow(x - landmark.X, 2) + Math.Pow(y - landmark.Y, 2));
            if (distance < NearTo && _near[i] is null) Build(i);
            _far[i]!.Visible = _near[i] is null || distance >= NearTo;
            _far[i]!.Position = at;
            if (_near[i] is { } near)
            {
                near.Visible = distance < NearTo;
                near.Position = at;
                near.GetNode<Node3D>("fine").Visible = distance < FineTo + 90;
            }
            if (distance < InsideTo && _inside[i] is null && landmark.Hall is not null) BuildInside(i);
            if (_inside[i] is { } inside)
            {
                inside.Visible = distance < InsideTo + 20;
                inside.Position = at;
            }
        }
    }

    private void Build(int i)
    {
        Kit near = new(), fine = new();
        _all[i].Near(near, fine, Rooms(_all[i]));
        var holder = Holder(_all[i], near.Instance(Material));
        var details = new Node3D { Name = "fine" };
        if (fine.Instance(Material) is { } mesh) details.AddChild(mesh);
        holder.AddChild(details);
        foreach (var sign in _all[i].Signs()) details.AddChild(Label(sign));
        _near[i] = holder;
        GD.Print($"landmark {_all[i].GetType().Name}: {near.Triangles} + {fine.Triangles} triangles");
    }

    private void BuildInside(int i)
    {
        var rooms = Rooms(_all[i]);
        if (rooms.Count == 0) return;
        var kit = new Kit();
        _all[i].Inside(kit, rooms);
        _inside[i] = Holder(_all[i], kit.Instance(Indoor));
        foreach (var sign in _all[i].InsideSigns(rooms)) _inside[i]!.AddChild(Label(sign));
        GD.Print($"landmark {_all[i].GetType().Name} inside: {kit.Triangles} triangles");
    }

    private Label3D Label(Sign sign) => new()
    {
        Text = sign.Text.StartsWith("landmarks.", StringComparison.Ordinal) ? text(sign.Text) : sign.Text,
        FontSize = 96,
        PixelSize = sign.Height / 96,
        OutlineSize = 12,
        Modulate = new Color((sign.Colour << 8) | 0xff),
        Position = sign.At,
        Rotation = new Vector3(0, sign.Turn, 0),
        DoubleSided = false,
    };
}
