using Godot;

namespace Gde.Game.Transit;

/// <summary>Draws the track near the viewer, in square chunks built on demand (rails are not part of the baked tiles).</summary>
public sealed class TrackMesh
{
    private const double ChunkSize = 500, Near = 1200, Far = 1600, Piece = 40;

    private readonly TransitData _data;
    private readonly Node3D _parent;
    private readonly Dictionary<(int, int), List<(double Ax, double Ay, double Bx, double By)>> _segments = [];
    private readonly Dictionary<(int, int), MeshInstance3D> _built = [];
    private readonly List<(int, int)> _gone = [];
    private readonly StandardMaterial3D _material = new() { VertexColorUseAsAlbedo = true, Roughness = 0.8f, CullMode = BaseMaterial3D.CullModeEnum.Disabled };

    public TrackMesh(Node3D parent, TransitData data)
    {
        (_parent, _data) = (parent, data);
        foreach (var track in data.Tracks)
            for (var i = 1; i < track.Length; i++)
            {
                var (ax, ay) = track[i - 1];
                var (bx, by) = track[i];
                var pieces = Math.Max(1, (int)Math.Ceiling(Math.Sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)) / Piece));
                for (var p = 0; p < pieces; p++)
                {
                    double t = (double)p / pieces, u = (double)(p + 1) / pieces;
                    var segment = (ax + (bx - ax) * t, ay + (by - ay) * t, ax + (bx - ax) * u, ay + (by - ay) * u);
                    var key = ((int)Math.Floor(segment.Item1 / ChunkSize), (int)Math.Floor(segment.Item2 / ChunkSize));
                    if (!_segments.TryGetValue(key, out var list)) _segments[key] = list = [];
                    list.Add(segment);
                }
            }
    }

    private static double Distance((int X, int Y) key, double x, double y)
    {
        var dx = Math.Max(Math.Max(key.X * ChunkSize - x, x - (key.X + 1) * ChunkSize), 0);
        var dy = Math.Max(Math.Max(key.Y * ChunkSize - y, y - (key.Y + 1) * ChunkSize), 0);
        return Math.Sqrt(dx * dx + dy * dy);
    }

    /// <summary>Builds at most one chunk per call and keeps every chunk placed against the floating origin.</summary>
    public void Update(double x, double y, double originX, double originY)
    {
        _gone.Clear();
        foreach (var (key, mesh) in _built)
        {
            if (Distance(key, x, y) > Far) _gone.Add(key);
            else mesh.Position = At(key, originX, originY);
        }
        foreach (var key in _gone)
        {
            _built[key].QueueFree();
            _built.Remove(key);
        }
        int reach = (int)Math.Ceiling(Near / ChunkSize), cx = (int)Math.Floor(x / ChunkSize), cy = (int)Math.Floor(y / ChunkSize);
        for (var i = cx - reach; i <= cx + reach; i++)
        for (var j = cy - reach; j <= cy + reach; j++)
        {
            var key = (i, j);
            if (_built.ContainsKey(key) || !_segments.TryGetValue(key, out var list) || Distance(key, x, y) > Near) continue;
            var mesh = Build(key, list);
            mesh.Position = At(key, originX, originY);
            _parent.AddChild(mesh);
            _built[key] = mesh;
            return;
        }
    }

    private static Vector3 At((int X, int Y) key, double originX, double originY) =>
        new((float)(key.X * ChunkSize - originX), 0, (float)(key.Y * ChunkSize - originY));

    // whole arrays at once: a chunk at the station has tens of thousands of vertices, and one call each
    // into the engine for position, normal and colour would cost a frame tens of milliseconds
    private readonly List<Vector3> _vertices = [];
    private readonly List<Color> _colors = [];

    private MeshInstance3D Build((int X, int Y) key, List<(double Ax, double Ay, double Bx, double By)> segments)
    {
        _vertices.Clear();
        _colors.Clear();
        Color ballast = new(0.36f, 0.33f, 0.3f), rail = new(0.62f, 0.63f, 0.66f), sleeper = new(0.2f, 0.14f, 0.1f);
        foreach (var s in segments)
        {
            double ox = key.X * ChunkSize, oy = key.Y * ChunkSize;
            var a = new Vector3((float)(s.Ax - ox), (float)_data.RailHeight(s.Ax, s.Ay) + 0.1f, (float)(s.Ay - oy));
            var b = new Vector3((float)(s.Bx - ox), (float)_data.RailHeight(s.Bx, s.By) + 0.1f, (float)(s.By - oy));
            var along = b - a;
            var length = along.Length();
            if (length < 0.05f) continue;
            along /= length;
            var side = new Vector3(-along.Z, 0, along.X).Normalized();
            Strip(a, b, side, 0, 1.7f, ballast);
            for (var d = 0.3f; d < length; d += 1.2f)
                Strip(a + along * d + Vector3.Up * 0.04f, a + along * Math.Min(d + 0.3f, length) + Vector3.Up * 0.04f, side, 0, 1.25f, sleeper);
            Strip(a + Vector3.Up * 0.12f, b + Vector3.Up * 0.12f, side, -0.75f, 0.05f, rail);
            Strip(a + Vector3.Up * 0.12f, b + Vector3.Up * 0.12f, side, 0.75f, 0.05f, rail);
        }
        var normals = new Vector3[_vertices.Count];
        Array.Fill(normals, Vector3.Up);
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = _vertices.ToArray();
        arrays[(int)Mesh.ArrayType.Normal] = normals;
        arrays[(int)Mesh.ArrayType.Color] = _colors.ToArray();
        var mesh = new ArrayMesh();
        if (normals.Length > 0) mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        return new MeshInstance3D { Mesh = mesh, MaterialOverride = _material };
    }

    private void Strip(Vector3 a, Vector3 b, Vector3 side, float offset, float half, Color color)
    {
        Vector3 al = a + side * (offset - half), ar = a + side * (offset + half), bl = b + side * (offset - half), br = b + side * (offset + half);
        foreach (var v in (ReadOnlySpan<Vector3>)[al, br, bl, al, ar, br])
        {
            _vertices.Add(v);
            _colors.Add(color);
        }
    }
}
