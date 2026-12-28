using Gde.World;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// What lies round the tower, seen from the flat on the eleventh floor: the real footprints, roads and water of the
/// neighbourhood with trees in between, in the metres of the floor plan. One mesh, built once.
/// </summary>
public sealed class FlatBackdrop
{
    // the corner of the tower the floor plan starts in, and the direction of its glass front (homefootprint.js, home.js)
    private const double CornerX = -1303.66, CornerY = -1090.58, AlongX = 0.87158, AlongY = -0.49026;
    public const double CentreX = -1288, CentreY = -1082;
    private const float Ground = -37.15f;
    private const double Reach = 420, Cell = 6, Clear = 24;

    private readonly ArrayMesh _mesh;

    private FlatBackdrop(ArrayMesh mesh) => _mesh = mesh;

    public Node3D Node() => new MeshInstance3D { Mesh = _mesh, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };

    public static FlatBackdrop Build(IEnumerable<(IReadOnlyList<(double X, double Y)> Ring, double Height)> buildings, NavGraph roads, Func<double, double, bool> water)
    {
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        var taken = new HashSet<(int, int)>();
        static (int, int) CellOf(double x, double y) => ((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell));
        static bool Near(double x, double y, double reach) => (x - CentreX) * (x - CentreX) + (y - CentreY) * (y - CentreY) < reach * reach;

        Vector3 At(double x, double y, float height)
        {
            double dx = x - CornerX, dy = y - CornerY;
            return new Vector3((float)(dx * AlongX + dy * AlongY), height, (float)(dy * AlongX - dx * AlongY));
        }
        void Triangle(Vector3 a, Vector3 b, Vector3 c, Color colour)
        {
            var normal = (c - a).Cross(b - a).Normalized();
            foreach (var p in (ReadOnlySpan<Vector3>)[a, b, c])
            {
                tool.SetColor(colour);
                tool.SetNormal(normal);
                tool.AddVertex(p);
            }
        }
        void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Color colour)
        {
            Triangle(a, b, c, colour);
            Triangle(a, c, d, colour);
        }

        var walls = new Color[] { new("b5654a"), new("d39b55"), new("9a5a48"), new("c9bfae"), new("a8a29a") };
        var roofs = new Color[] { new("6b6e70"), new("7d5a4c"), new("55585c"), new("8a8478") };
        var count = 0;
        foreach (var (ring, tall) in buildings)
        {
            if (ring.Count < 3) continue;
            double x = ring.Average(p => p.X), y = ring.Average(p => p.Y);
            if (!Near(x, y, Reach) || Near(x, y, Clear)) continue;
            var height = (float)Math.Clamp(tall > 0 ? tall : 6, 3, 45);
            var top = Ground + height;
            var wall = walls[count % walls.Length];
            var area = 0.0;
            for (var i = 0; i < ring.Count; i++)
            {
                var (p, q) = (ring[i], ring[(i + 1) % ring.Count]);
                area += p.X * q.Y - q.X * p.Y;
                for (double t = 0, step = Cell / Math.Max(Cell, Math.Sqrt((q.X - p.X) * (q.X - p.X) + (q.Y - p.Y) * (q.Y - p.Y))); t <= 1; t += step)
                    taken.Add(CellOf(p.X + (q.X - p.X) * t, p.Y + (q.Y - p.Y) * t));
            }
            taken.Add(CellOf(x, y));
            for (var i = 0; i < ring.Count; i++)
            {
                var (p, q) = area > 0 ? (ring[i], ring[(i + 1) % ring.Count]) : (ring[(i + 1) % ring.Count], ring[i]);
                var a = At(p.X, p.Y, Ground);
                var b = At(q.X, q.Y, Ground);
                Quad(a, b, b with { Y = top }, a with { Y = top }, wall);
                // rows of windows, one band a storey
                var out_ = (b - a).Cross(Vector3.Up).Normalized();
                if (out_.Dot(new Vector3(a.X - At(x, y, Ground).X, 0, a.Z - At(x, y, Ground).Z)) < 0) out_ = -out_;
                for (var storey = 1.1f; storey + 1.2f < height; storey += 3)
                {
                    Vector3 c = a + out_ * 0.05f + Vector3.Up * storey, d = b + out_ * 0.05f + Vector3.Up * storey;
                    Quad(c.Lerp(d, 0.05f), c.Lerp(d, 0.95f), c.Lerp(d, 0.95f) + Vector3.Up * 1.2f, c.Lerp(d, 0.05f) + Vector3.Up * 1.2f, new Color("46586a"));
                }
            }
            var flat = ring.Select(p => new Vector2((float)(p.X - CentreX), (float)(p.Y - CentreY))).ToArray();
            var corners = Geometry2D.TriangulatePolygon(flat);
            for (var i = 0; i + 2 < corners.Length; i += 3)
                Triangle(At(ring[corners[i]].X, ring[corners[i]].Y, top), At(ring[corners[i + 1]].X, ring[corners[i + 1]].Y, top),
                    At(ring[corners[i + 2]].X, ring[corners[i + 2]].Y, top), roofs[count % roofs.Length]);
            count++;
        }

        var drawn = new HashSet<(int, int)>();
        foreach (var edge in roads.Edges)
        {
            var (p, q) = (roads.Nodes[edge.From], roads.Nodes[edge.To]);
            if (!Near(p.X, p.Y, Reach) || !drawn.Add((Math.Min(edge.From, edge.To), Math.Max(edge.From, edge.To)))) continue;
            double dx = q.X - p.X, dy = q.Y - p.Y, length = Math.Sqrt(dx * dx + dy * dy);
            if (length < 0.1) continue;
            var half = edge.SpeedMps > 9 ? 3.5 : 2.0;
            double sx = -dy / length * half, sy = dx / length * half, ex = dx / length * half * 0.6, ey = dy / length * half * 0.6;
            for (var t = 0.0; t <= 1; t += Cell / Math.Max(Cell, length))
                taken.Add(CellOf(p.X + dx * t, p.Y + dy * t));
            var lift = Ground + (half > 3 ? 0.14f : 0.1f);
            Quad(At(p.X - ex + sx, p.Y - ey + sy, lift), At(q.X + ex + sx, q.Y + ey + sy, lift), At(q.X + ex - sx, q.Y + ey - sy, lift),
                At(p.X - ex - sx, p.Y - ey - sy, lift), half > 3 ? new Color("55595e") : new Color("8c8880"));
        }

        var random = new Random(11);
        var leaves = new Color[] { new("4f7a3a"), new("5d8a42"), new("3f6a35") };
        for (var x = CentreX - Reach; x < CentreX + Reach; x += Cell)
        for (var y = CentreY - Reach; y < CentreY + Reach; y += Cell)
        {
            if (!Near(x, y, Reach)) continue;
            if (water(x, y))
            {
                Quad(At(x - Cell / 2, y - Cell / 2, Ground + 0.06f), At(x + Cell / 2, y - Cell / 2, Ground + 0.06f),
                    At(x + Cell / 2, y + Cell / 2, Ground + 0.06f), At(x - Cell / 2, y + Cell / 2, Ground + 0.06f), new Color("4d7f9e"));
                continue;
            }
            var (i, j) = CellOf(x, y);
            if (Near(x, y, Clear + 4) || random.NextDouble() > 0.22 || taken.Contains((i, j)) || taken.Contains((i + 1, j)) || taken.Contains((i, j + 1))) continue;
            // a tree: a trunk and a rough crown
            var size = 1.6f + (float)random.NextDouble() * 1.8f;
            var foot = At(x + random.NextDouble() * 3, y + random.NextDouble() * 3, Ground);
            var crown = foot + Vector3.Up * (size + 1.2f);
            var colour = leaves[random.Next(leaves.Length)];
            Vector3[] round = [crown + Vector3.Right * size, crown + Vector3.Back * size, crown + Vector3.Left * size, crown + Vector3.Forward * size];
            for (var k = 0; k < 4; k++)
            {
                Triangle(crown + Vector3.Up * size, round[(k + 1) % 4], round[k], colour);
                Triangle(crown + Vector3.Down * size * 0.7f, round[k], round[(k + 1) % 4], colour.Darkened(0.2f));
            }
            Quad(foot + Vector3.Left * 0.2f, foot + Vector3.Right * 0.2f, crown + Vector3.Right * 0.2f, crown + Vector3.Left * 0.2f, new Color("5b4632"));
        }

        tool.SetMaterial(new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 1, CullMode = BaseMaterial3D.CullModeEnum.Disabled });
        return new FlatBackdrop(tool.Commit());
    }
}
