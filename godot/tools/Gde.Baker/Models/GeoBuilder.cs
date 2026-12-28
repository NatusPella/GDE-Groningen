namespace Gde.Baker.Models;

/// <summary>
/// GeoBuilder of game/js/pixelart3d.js without the uv: coloured triangles in a few material groups. The order of the
/// triangles is that of the JavaScript builder, group after group.
/// </summary>
internal class GeoBuilder(int groupCount = 1)
{
    private readonly record struct Triangle(V3 A, V3 B, V3 C, Lin Colour);

    private readonly List<Triangle>[] _groups = Enumerable.Range(0, groupCount).Select(_ => new List<Triangle>()).ToArray();

    public int TriangleCount => _groups.Sum(g => g.Count);

    /// <summary>The corners and the linear colour of every triangle of a group, in the order they were added.</summary>
    public IEnumerable<(V3 A, V3 B, V3 C, Lin Colour)> Triangles(int group) => _groups[group].Select(t => (t.A, t.B, t.C, t.Colour));

    protected void Push(int group, V3 a, V3 b, V3 c, Lin colour) => _groups[group].Add(new(a, b, c, colour));

    public int Count(int group) => _groups[group].Count;

    /// <summary>Moves the corners of the triangles of a group from one triangle on.</summary>
    public void Move(int group, int from, Func<V3, V3> move)
    {
        var list = _groups[group];
        for (var i = from; i < list.Count; i++) list[i] = new(move(list[i].A), move(list[i].B), move(list[i].C), list[i].Colour);
    }

    /// <summary>The corners of the triangles from..to of a group.</summary>
    public IEnumerable<V3> Corners(int group, int from, int to)
    {
        for (var i = from; i < to; i++)
        {
            var t = _groups[group][i];
            yield return t.A;
            yield return t.B;
            yield return t.C;
        }
    }

    /// <summary>How many triangles each group holds now, for MoveSince.</summary>
    public int[] Marks() => _groups.Select(g => g.Count).ToArray();

    /// <summary>Moves every corner added after <paramref name="marks"/> (a leaning tower shears its own triangles).</summary>
    public void MoveSince(int[] marks, Func<V3, V3> move)
    {
        for (var g = 0; g < _groups.Length; g++)
            for (var i = marks[g]; i < _groups[g].Count; i++)
            {
                var t = _groups[g][i];
                _groups[g][i] = t with { A = move(t.A), B = move(t.B), C = move(t.C) };
            }
    }

    public void Tri(V3 a, V3 b, V3 c, int colour, int group = 0) => Push(group, a, b, c, Colour.Linear(colour));

    /// <summary>a, b, c, d counter-clockwise seen from the visible side.</summary>
    public void Quad(V3 a, V3 b, V3 c, V3 d, int colour, int group = 0)
    {
        var rgb = Colour.Linear(colour);
        Push(group, a, b, c, rgb);
        Push(group, a, c, d, rgb);
    }

    /// <summary>Quad, wound so that the face points along <paramref name="outward"/>.</summary>
    public void QuadOut(V3 a, V3 b, V3 c, V3 d, V3 outward, int colour, int group = 0)
    {
        if (V3.Dot(V3.Cross(b - a, c - a), outward) >= 0) Quad(a, b, c, d, colour, group);
        else Quad(a, d, c, b, colour, group);
    }

    public void TriOut(V3 a, V3 b, V3 c, V3 outward, int colour, int group = 0)
    {
        if (V3.Dot(V3.Cross(b - a, c - a), outward) >= 0) Tri(a, b, c, colour, group);
        else Tri(a, c, b, colour, group);
    }

    /// <summary>geo(): the corners of a shape (Shapes), moved by a matrix.</summary>
    public GeoBuilder Geo(IReadOnlyList<V3> corners, Matrix4? matrix, int colour, int group = 0)
    {
        var rgb = Colour.Linear(colour);
        return Geo(corners, matrix, _ => rgb, group);
    }

    /// <summary>geo() with a colour function: the hex colour at each triangle's centroid.</summary>
    public GeoBuilder Geo(IReadOnlyList<V3> corners, Matrix4? matrix, Func<V3, int> colour, int group = 0) =>
        Geo(corners, matrix, centroid => Colour.Linear(colour(centroid)), group);

    private GeoBuilder Geo(IReadOnlyList<V3> corners, Matrix4? matrix, Func<V3, Lin> colour, int group)
    {
        var flip = matrix is not null && matrix.Determinant < 0;
        for (var i = 0; i + 2 < corners.Count; i += 3)
        {
            V3 a = corners[i], b = corners[i + 1], c = corners[i + 2];
            if (matrix is not null) (a, b, c) = (matrix.Apply(a), matrix.Apply(b), matrix.Apply(c));
            var rgb = colour(new((a.X + b.X + c.X) / 3, (a.Y + b.Y + c.Y) / 3, (a.Z + b.Z + c.Z) / 3));
            if (flip) Push(group, a, c, b, rgb);
            else Push(group, a, b, c, rgb);
        }
        return this;
    }

    private static List<V3>? _unitBox;

    /// <summary>A box by centre and size, with an optional rotation.</summary>
    public GeoBuilder Box(double x, double y, double z, double sx, double sy, double sz, int colour, int group = 0, double rx = 0, double ry = 0, double rz = 0) =>
        Geo(_unitBox ??= Shapes.Box(1, 1, 1), Matrix4.Compose(x, y, z, rx, ry, rz, sx, sy, sz), colour, group);

    /// <summary>The model as the frozen file holds it (hero_export.mjs fromBuilder): float positions, packed colours.</summary>
    public Framing.Model Model()
    {
        var model = new Framing.Model();
        for (var g = 0; g < _groups.Length; g++)
            foreach (var t in _groups[g])
            {
                foreach (var p in (ReadOnlySpan<V3>)[t.A, t.B, t.C])
                {
                    model.Pos.Add((float)p.X);
                    model.Pos.Add((float)p.Y);
                    model.Pos.Add((float)p.Z);
                }
                model.Col.Add(Colour.Pack(t.Colour, g));
            }
        return model;
    }
}
