using Godot;

namespace Gde.Game.Map;

/// <summary>Textures of the base map pyramid and of the explored map; main thread only.</summary>
public sealed class ProvinceImages(ProvinceData province)
{
    private readonly Pyramid? pyramid = province.Pyramid;
    private ArrayMesh? _ground;
    private bool[]? _land;
    private const int Capacity = 96, LoadsPerDraw = 1, Decoders = 6, FogAlpha = 140;
    /// <summary>Unseen land: greyed paper that still lets water and streets through.</summary>
    private static readonly Color Mist = new("e4dfd2");

    private readonly Dictionary<(int, int, int), (ImageTexture? Texture, long Used)> _textures = [];
    private long _use;
    // decoded on a worker: reading and unpacking a picture on the game thread costs several milliseconds each
    private readonly Dictionary<(int, int, int), Task<Image?>> _decoding = [];
    private ArrayMesh? _fog;
    private FogMask? _fogOf;
    private int _fogStamp;
    private ulong _fogAt;

    /// <summary>Draws the base map around the view centre; false while tiles are still to be read.</summary>
    public bool Base(CanvasItem canvas, in MapView view, float reach, int loads = LoadsPerDraw)
    {
        Ground(canvas, view);
        // never under the vector tiles: what shows between them is the flat land, not a blown-up picture
        if (pyramid is null || view.Scale >= MapPainter.CountryScale) return true;
        var metres = reach / view.Scale;
        var want = pyramid.LevelFor(view.Scale);
        var complete = true;
        var transform = new Transform2D(view.Rotation, new Vector2(view.Scale, view.Scale), 0, view.ToScreen(view.X, view.Y));
        canvas.DrawSetTransformMatrix(transform);
        // the coarsest level lies underneath, as stand-in while finer tiles come in
        for (var level = 0; level <= want; level = level == want ? want + 1 : want)
        {
            var span = pyramid.Span(level);
            for (var y = (int)Math.Floor((view.Y - metres - pyramid.Y0) / span); y <= (int)Math.Floor((view.Y + metres - pyramid.Y0) / span); y++)
            for (var x = (int)Math.Floor((view.X - metres - pyramid.X0) / span); x <= (int)Math.Floor((view.X + metres - pyramid.X0) / span); x++)
            {
                if (!pyramid.Levels[level].Tiles.Contains((x, y))) continue;
                if (Texture(level, x, y, ref loads) is not { } texture)
                {
                    complete = false;
                    continue;
                }
                var at = new Vector2((float)(pyramid.X0 + x * span - view.X), (float)(pyramid.Y0 + y * span - view.Y));
                canvas.DrawTextureRect(texture, new Rect2(at, texture.GetSize() * (float)pyramid.Levels[level].M), false);
            }
        }
        canvas.DrawSetTransformMatrix(Transform2D.Identity);
        return complete;
    }

    /// <summary>Under everything: neighbouring land, the province and the sea, each in its own colour.</summary>
    private void Ground(CanvasItem canvas, in MapView view)
    {
        if (province.Outline.Count == 0) return;
        _ground ??= Shape();
        var transform = new Transform2D(view.Rotation, new Vector2(view.Scale, view.Scale), 0, view.ToScreen(0, 0));
        canvas.DrawMesh(_ground, null, transform);
        // the lines are turned into points once; only the width follows the zoom
        _borders ??= [.. province.Outline.Select(Points)];
        _coast ??= Points(province.Shoreline);
        canvas.DrawSetTransformMatrix(transform);
        var width = 2 / view.Scale;
        foreach (var ring in _borders) canvas.DrawPolyline(ring, MapStyle.Rail, width);
        if (_coast.Length > 1) canvas.DrawPolyline(_coast, MapStyle.WaterEdge, width);
        canvas.DrawSetTransformMatrix(Transform2D.Identity);
    }

    private Vector2[][]? _borders;
    private Vector2[]? _coast;

    private static Vector2[] Points(Gde.World.Point[] line) => [.. line.Select(p => new Vector2((float)p.X, (float)p.Y))];

    private ArrayMesh Shape()
    {
        var vertices = new List<Vector2>();
        var colors = new List<Color>();
        void Fill(Vector2[] ring, Color color)
        {
            if (ring.Length > 2 && ring[0] == ring[^1]) ring = ring[..^1];
            if (ring.Length < 3) return;
            foreach (var i in Geometry2D.TriangulatePolygon(ring))
            {
                vertices.Add(ring[i]);
                colors.Add(color);
            }
        }
        const float far = 250000;
        Fill([new(-far, -far), new(far, -far), new(far, far), new(-far, far)], MapStyle.Outside);
        foreach (var ring in province.Outline) Fill(Points(ring), MapStyle.Meadow);
        Fill(Points(province.Sea), MapStyle.Sea);
        foreach (var ring in province.Islands) Fill(Points(ring), MapStyle.Meadow);
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = vertices.ToArray();
        arrays[(int)Mesh.ArrayType.Color] = colors.ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
        return mesh;
    }

    // the middle of every cell against the outlines, a row at a time: testing each of the 754,000 cells against
    // every point of the outlines held the game for four seconds at the first look at the map
    private bool[] LandCells()
    {
        var cells = new bool[FogMask.Width * FogMask.Height];
        if (province.Outline.Count == 0)
        {
            Array.Fill(cells, true);
            return cells;
        }
        var crossings = new List<double>();
        var row = new bool[FogMask.Width];
        var wet = new bool[FogMask.Width];
        for (var j = 0; j < FogMask.Height; j++)
        {
            var y = FogMask.Y0 + (j + 0.5) * FogMask.Res;
            Array.Clear(row);
            Array.Clear(wet);
            foreach (var ring in province.Outline) Mark(ring, y, row, crossings);
            Mark(province.Sea, y, wet, crossings);
            for (var i = 0; i < row.Length; i++) row[i] &= !wet[i];
            foreach (var ring in province.Islands) Mark(ring, y, row, crossings);
            row.CopyTo(cells, j * FogMask.Width);
        }
        return cells;
    }

    // sets the cells of this row whose middle lies inside the ring (the same even-odd rule as ProvinceData)
    private static void Mark(Gde.World.Point[] ring, double y, bool[] row, List<double> crossings)
    {
        crossings.Clear();
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
        {
            var (a, b) = (ring[i], ring[j]);
            if (a.Y > y != b.Y > y) crossings.Add((b.X - a.X) * (y - a.Y) / (b.Y - a.Y) + a.X);
        }
        crossings.Sort();
        var passed = 0;
        for (var i = 0; i < row.Length; i++)
        {
            var x = FogMask.X0 + (i + 0.5) * FogMask.Res;
            while (passed < crossings.Count && crossings[passed] <= x) passed++;
            if ((crossings.Count - passed & 1) != 0) row[i] = true;
        }
    }

    private ImageTexture? Texture(int level, int x, int y, ref int loads)
    {
        var key = (level, x, y);
        if (_textures.TryGetValue(key, out var entry))
        {
            _textures[key] = (entry.Texture, ++_use);
            return entry.Texture;
        }
        if (!_decoding.TryGetValue(key, out var decoding))
        {
            if (_decoding.Count >= Decoders && !Forget()) return null;
            var path = pyramid!.File(level, x, y);
            _decoding[key] = Task.Run(() => System.IO.File.Exists(path) ? Image.LoadFromFile(path) : null);
            return null;
        }
        if (!decoding.IsCompleted || loads-- <= 0) return null;
        _decoding.Remove(key);
        var texture = decoding.IsCompletedSuccessfully && decoding.Result is { } image ? ImageTexture.CreateFromImage(image) : null;
        if (_textures.Count >= Capacity) _textures.Remove(_textures.MinBy(t => t.Value.Used).Key);
        _textures[key] = (texture, ++_use);
        return texture;
    }

    // one that is done and was not asked for again: the view has moved on
    private bool Forget()
    {
        foreach (var (key, decoding) in _decoding)
        {
            if (!decoding.IsCompleted) continue;
            _decoding.Remove(key);
            return true;
        }
        return false;
    }

    /// <summary>Paper over everything this player has not seen; rebuilt at most twice a second.</summary>
    public void Fog(CanvasItem canvas, in MapView view, FogMask mask)
    {
        var now = Time.GetTicksMsec();
        if (_fogOf != mask || (_fogStamp != mask.Stamp && now - _fogAt > 500))
        {
            // no mist outside the province: there sea and land must stay apart
            _land ??= LandCells();
            _fog = FogMesh(mask, _land);
            (_fogOf, _fogStamp, _fogAt) = (mask, mask.Stamp, now);
        }
        if (_fog is null) return;
        canvas.DrawMesh(_fog, null, new Transform2D(view.Rotation, new Vector2(view.Scale, view.Scale), 0, view.ToScreen(FogMask.X0, FogMask.Y0)));
    }

    // shapes with a crisp edge in one flat tone: a picture of the cells, scaled up, gave soft gradients
    private static ArrayMesh? FogMesh(FogMask mask, bool[] land)
    {
        var vertices = new List<Vector2>();
        FogContour.Trace(FogMask.Width, FogMask.Height, (i, j) => !mask.Cell(j * FogMask.Width + i) && land[j * FogMask.Width + i], shape =>
        {
            for (var k = 2; k < shape.Length; k++)
                foreach (var (x, y) in (ReadOnlySpan<(float, float)>)[shape[0], shape[k - 1], shape[k]])
                    vertices.Add(new Vector2(x, y) * (float)FogMask.Res);
        });
        if (vertices.Count == 0) return null;
        var colors = new Color[vertices.Count];
        Array.Fill(colors, Color.Color8((byte)Mist.R8, (byte)Mist.G8, (byte)Mist.B8, FogAlpha));
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = vertices.ToArray();
        arrays[(int)Mesh.ArrayType.Color] = colors;
        var mesh = new ArrayMesh();
        mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
        return mesh;
    }
}
