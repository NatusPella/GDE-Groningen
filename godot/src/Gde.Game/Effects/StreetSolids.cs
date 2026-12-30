using Gde.Breakables;
using Gde.Core;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// Gives everything that the views of <see cref="SolidCoverage.Solid"/> draw, and whatever is in the group "solid", a
/// collision: by its size it breaks or stops the car. A view is listed once a second and its parts are taken in a few
/// per frame within <see cref="Budget"/>, so that it never makes a frame late.
/// </summary>
public sealed partial class StreetSolids(GameSession session, BreakableView breakables, Func<(double X, double Y)> origin,
    Func<(double X, double Y)> focus) : Node
{
    public const string Group = "solid";
    private const double Reach = 45, Every = 1.0, Long = 8, Cell = 1, Tell = 12, Budget = 0.4;
    private const int Meshes = 256;

    private sealed class Entry
    {
        public required Prop Prop;
        public required SolidShape Shape;
        public double Heading;
        public int Pass;
        public bool Told;
        public readonly List<(Node3D Node, int Instance, Transform3D Was)> Parts = [];
    }

    private sealed class Root
    {
        public required Node Node;
        public double Due;
        public int Pass;
        public readonly Dictionary<long, Entry> Entries = [];
        // where a part was at the last pass: what moves is not a fixed thing
        public Dictionary<(ulong, int), Vector3> Seen = [], Next = [];
    }

    private readonly List<Root> _roots = [];
    private readonly Dictionary<Mesh, Vector3[]> _meshes = [];
    private readonly Queue<(Node3D Node, int Instance, Mesh Mesh, Transform3D At, Material? Paint)> _work = new();
    private Root? _doing;
    private int _at;
    private double _now;

    public override void _Ready()
    {
        GetTree().NodeAdded += Added;
        Find(GetTree().Root);
    }

    public override void _ExitTree() => GetTree().NodeAdded -= Added;

    private void Find(Node node)
    {
        Added(node);
        for (int i = 0, n = node.GetChildCount(); i < n; i++) Find(node.GetChild(i));
    }

    private void Added(Node node)
    {
        if (node is not Node3D) return;
        for (var type = node.GetType(); type is not null && type != typeof(Node3D); type = type.BaseType)
            if (SolidCoverage.Solid.Contains(type.Name))
            {
                _roots.Add(new Root { Node = node });
                return;
            }
        if (node.IsInGroup(Group)) _roots.Add(new Root { Node = node });
    }

    public override void _Process(double delta)
    {
        _now += delta;
        if (_doing is null)
        {
            if (_roots.Count == 0) return;
            _at = (_at + 1) % _roots.Count;
            var root = _roots[_at];
            if (!IsInstanceValid(root.Node))
            {
                foreach (var entry in root.Entries.Values) session.Breakables.Field.Remove(entry.Prop);
                _roots.RemoveAt(_at);
                return;
            }
            if (_now < root.Due || !root.Node.IsInsideTree()) return;
            root.Due = _now + Every;
            root.Pass++;
            _doing = root;
            Walk(root, root.Node);
            return;
        }
        var started = System.Diagnostics.Stopwatch.GetTimestamp();
        while (_work.Count > 0)
        {
            var (node, instance, mesh, at, paint) = _work.Dequeue();
            if (IsInstanceValid(node)) Part(_doing, node, instance, mesh, at, paint);
            if (System.Diagnostics.Stopwatch.GetElapsedTime(started).TotalMilliseconds >= Budget) return;
        }
        Finish(_doing);
        _doing = null;
    }

    private void Finish(Root root)
    {
        (root.Seen, root.Next) = (root.Next, root.Seen);
        root.Next.Clear();
        var broken = session.Breakables.Broken;
        foreach (var (key, entry) in root.Entries)
        {
            if (entry.Pass == root.Pass) continue;
            // what lies flat is hidden by ourselves and stays known while its node exists
            if (broken.ContainsKey(key) && entry.Parts.Any(p => IsInstanceValid(p.Node))) continue;
            session.Breakables.Field.Remove(entry.Prop);
            root.Entries.Remove(key);
        }
    }

    private void Walk(Root root, Node node)
    {
        // what has a collision of its own already
        if (node is Characters.CharacterRenderer || node.HasMeta("prop")) return;
        if (node is Node3D { Visible: false }) return;
        if (node is MeshInstance3D { Mesh: { } mesh } single) _work.Enqueue((single, -1, mesh, single.GlobalTransform, single.MaterialOverride));
        else if (node is MultiMeshInstance3D { Multimesh: { Mesh: { } shared } many } multi)
        {
            var count = many.VisibleInstanceCount < 0 ? many.InstanceCount : many.VisibleInstanceCount;
            var (ox, oy) = origin();
            var (fx, fy) = focus();
            var near = new Vector3((float)(fx - ox), 0, (float)(fy - oy));
            var from = multi.GlobalTransform;
            for (var i = 0; i < count; i++)
            {
                var at = from * many.GetInstanceTransform(i);
                if (Math.Abs(at.Origin.X - near.X) < Reach && Math.Abs(at.Origin.Z - near.Z) < Reach) _work.Enqueue((multi, i, shared, at, multi.MaterialOverride));
            }
        }
        // not GetChildren: its array has a finalizer, and this runs over every node once a second
        for (int i = 0, n = node.GetChildCount(); i < n; i++) Walk(root, node.GetChild(i));
    }

    private void Part(Root root, Node3D node, int instance, Mesh mesh, Transform3D at, Material? paint)
    {
        var (ox, oy) = origin();
        var (fx, fy) = focus();
        double x = at.Origin.X + ox, y = at.Origin.Z + oy;
        // the far end of a long thing still counts
        if (Math.Abs(x - fx) > Reach * 2 || Math.Abs(y - fy) > Reach * 2) return;
        // beams, rings and other see-through markers are not things
        if ((paint ?? (mesh.GetSurfaceCount() > 0 ? mesh.SurfaceGetMaterial(0) : null)) is BaseMaterial3D { Transparency: not BaseMaterial3D.TransparencyEnum.Disabled }) return;

        var id = (node.GetInstanceId(), instance);
        root.Next[id] = at.Origin;
        if (!root.Seen.TryGetValue(id, out var was) || was.DistanceSquaredTo(at.Origin) > 0.01f) return;

        var box = mesh.GetAabb();
        var centre = at * box.GetCenter();
        Vector3 ex = at.Basis.X * box.Size.X / 2, ey = at.Basis.Y * box.Size.Y / 2, ez = at.Basis.Z * box.Size.Z / 2;
        var tall = Math.Abs(ex.Y) + Math.Abs(ey.Y) + Math.Abs(ez.Y);
        double cx = centre.X + ox, cy = centre.Z + oy;
        var ground = session.World.Terrain!.TerrainHeight(cx, cy);
        double bottom = centre.Y - tall - ground, top = centre.Y + tall - ground;
        // a thing that lies on its side shows its height on the ground
        var flat = new[] { new Vector2(ex.X, ex.Z), new Vector2(ey.X, ey.Z), new Vector2(ez.X, ez.Z) };
        Array.Sort(flat, (a, b) => b.LengthSquared().CompareTo(a.LengthSquared()));
        double length = flat[0].Length() * 2, width = flat[1].Length() * 2;
        var kind = SolidShapes.Classify(length, width, bottom, top);
        if (kind == SolidShape.None) return;

        if (length <= Long)
        {
            var radius = Math.Max(0.08, width / 2);
            Put(root, node, instance, at, mesh, kind, cx, cy, ground, Math.Atan2(flat[0].Y, flat[0].X), radius, length / 2 - radius, top);
            return;
        }
        // a long or many-sided piece: a solid post in every metre its sides stand in, so that an arch leaves the road free
        var cells = new HashSet<(int, int)>();
        // reading the triangles back is slow, so only the long pieces do it, once per mesh
        if (!_meshes.TryGetValue(mesh, out var faces))
        {
            if (_meshes.Count >= Meshes) _meshes.Clear();
            _meshes[mesh] = faces = mesh.GetFaces();
        }
        for (var f = 0; f + 2 < faces.Length && cells.Count < 160; f += 3)
            for (var e = 0; e < 3; e++)
            {
                Vector3 a = at * faces[f + e], b = at * faces[f + (e + 1) % 3];
                var steps = Math.Min(40, 1 + (int)(a.DistanceTo(b) / Cell));
                for (var s = 0; s < steps; s++)
                {
                    var p = a.Lerp(b, (float)s / steps);
                    var above = p.Y - ground;
                    if (above is > 0.35 and < 2) cells.Add(((int)Math.Floor((p.X + ox) / Cell), (int)Math.Floor((p.Z + oy) / Cell)));
                }
            }
        foreach (var (i, j) in cells)
            Put(root, node, instance, at, mesh, SolidShape.Solid, (i + 0.5) * Cell, (j + 0.5) * Cell, ground, 0, Cell / 2, 0, Math.Min(top, 3));
    }

    private void Put(Root root, Node3D node, int instance, Transform3D at, Mesh mesh, SolidShape shape, double x, double y, double ground, double heading,
        double radius, double half, double height)
    {
        var prop = SolidShapes.Make(shape, x, y, ground, heading, radius, half, height);
        if (!root.Entries.TryGetValue(prop.Key, out var entry))
        {
            // what a view draws on or in a vehicle goes with it and is not a thing of the street
            foreach (var v in session.Vehicles.Vehicles)
                if (Math.Abs(v.X - x) < 1.6 && Math.Abs(v.Y - y) < 1.6) return;
            root.Entries[prop.Key] = entry = new Entry { Prop = prop, Shape = shape, Heading = heading };
            session.Breakables.Field.Add(prop);
            var fallen = new TileStreamer.Fallen(prop.Kind, x, y, at.Basis, (float)at.Origin.Y, Colors.White, mesh, prop.Class);
            var parts = entry.Parts;
            breakables.Stand(prop.Key, () => parts.Any(p => IsInstanceValid(p.Node)), down => Show(parts, down), fallen);
        }
        if (entry.Pass != root.Pass)
        {
            entry.Pass = root.Pass;
            if (!session.Breakables.Broken.ContainsKey(prop.Key)) entry.Parts.Clear();
        }
        // a car's cell of a long piece never breaks, so its node is not listed twice
        if (!entry.Parts.Any(p => p.Node == node && p.Instance == instance)) entry.Parts.Add((node, instance, at));
    }

    private static void Show(List<(Node3D Node, int Instance, Transform3D Was)> parts, bool down)
    {
        foreach (var (node, instance, was) in parts)
        {
            if (!IsInstanceValid(node)) continue;
            if (node is MultiMeshInstance3D multi)
            {
                var local = multi.GlobalTransform.AffineInverse() * was;
                multi.Multimesh.SetInstanceTransform(instance, down ? new Transform3D(local.Basis.Scaled(Vector3.Zero), local.Origin) : local);
            }
            else node.Visible = !down;
        }
    }

    /// <summary>For a guest, who does the hitting nowhere: the host learns what stands round the own car.</summary>
    public void TellHost(PlayerId me, double x, double y, Action<ICommand> send)
    {
        foreach (var root in _roots)
            foreach (var entry in root.Entries.Values)
            {
                var p = entry.Prop;
                if (entry.Told || Math.Abs(p.X - x) > Tell || Math.Abs(p.Y - y) > Tell) continue;
                entry.Told = true;
                send(new PlaceSolid(me, entry.Shape, p.X, p.Y, p.Z, entry.Heading, p.Class.Radius, p.Class.Half, p.Class.Height));
            }
    }
}
