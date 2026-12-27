using Gde.Countryside;
using Godot;

namespace Gde.Game.Countryside;

/// <summary>
/// What grows around the camera's focus. Every field within reach is one merged mesh of rows as high as the crop, one draw
/// call each; close by the rows lie flat and single plants stand instead, as multimeshes. Meadows get a fence and tufts.
/// Positions follow from the parcel alone, so nothing shifts when the camera moves.
/// </summary>
internal partial class CropLayer : Node3D
{
    private const double Reach = 450, PlantReach = 46, Moved = 4;
    private const int MaxPlants = 14000, Stride = 16;
    private const float Piece = 30, Margin = 1.5f;
    private const double BuildMs = 4;

    private sealed class Field
    {
        public required Parcel Parcel;
        public MeshInstance3D? Mesh;
        public CropLook Look;
        public double Cos, Sin, CutBelow = double.MinValue;
        public (string Crop, CropStage Stage, int Cut) Built;
        public int Seen;
    }

    private sealed class Plants
    {
        public required MultiMesh Multi;
        public readonly float[] Buffer = new float[MaxPlants * Stride];
        public int Count;
    }

    private readonly CountrysideSystem _system;
    private readonly Func<double, double, float> _height;
    private readonly Dictionary<long, Field> _fields = [];
    private readonly Dictionary<CropLook, Plants> _plants = [];
    private readonly List<Parcel> _parcels = [];
    private readonly List<Field> _queue = [];
    private readonly List<long> _gone = [];
    private readonly List<double> _crossings = [];
    private readonly ShaderMaterial _material = new() { Shader = GD.Load<Shader>("res://Countryside/crops.gdshader") };
    private double _originX, _originY, _plantedX = double.MaxValue, _plantedY, _timer;
    private int _pass, _day = 1;

    public CropLayer(CountrysideSystem system, Func<double, double, float> height)
    {
        (_system, _height) = (system, height);
    }

    public void Update(double originX, double originY, double focusX, double focusY, int day, ReadOnlySpan<FarmerView> farmers, double delta)
    {
        var rebased = originX != _originX || originY != _originY;
        (_originX, _originY) = (originX, originY);
        _material.SetShaderParameter("focus", new Vector3((float)(focusX - originX), 0, (float)(focusY - originY)));
        if (rebased)
            foreach (var field in _fields.Values)
                if (field.Mesh is { } mesh) mesh.Position = Origin(field.Parcel);
        _timer -= delta;
        var changed = false;
        if (_timer <= 0 || day != _day)
        {
            _timer = 1;
            _day = day;
            changed = Survey(focusX, focusY, farmers);
        }
        // building is spread over frames: a few milliseconds each, at least one field
        var started = System.Diagnostics.Stopwatch.GetTimestamp();
        while (_queue.Count > 0)
        {
            var field = _queue[^1];
            _queue.RemoveAt(_queue.Count - 1);
            Build(field);
            changed = true;
            if (System.Diagnostics.Stopwatch.GetElapsedTime(started).TotalMilliseconds > BuildMs) break;
        }
        if (changed || rebased || Math.Abs(focusX - _plantedX) > Moved || Math.Abs(focusY - _plantedY) > Moved) Plant(focusX, focusY);
    }

    private Vector3 Origin(Parcel parcel) => new((float)(parcel.CentreX - _originX), 0, (float)(parcel.CentreY - _originY));

    // which fields are near, and which of those need a new mesh
    private bool Survey(double focusX, double focusY, ReadOnlySpan<FarmerView> farmers)
    {
        _pass++;
        _system.ParcelsNear(focusX, focusY, Reach, _parcels);
        _queue.Clear();
        var changed = false;
        foreach (var parcel in _parcels)
        {
            if (!_fields.TryGetValue(parcel.Id, out var field))
            {
                var angle = Fields.RowAngle(parcel);
                _fields[parcel.Id] = field = new Field { Parcel = parcel, Cos = Math.Cos(angle), Sin = Math.Sin(angle) };
                changed = true;
            }
            field.Seen = _pass;
            var crop = _system.Fields.CropOf(parcel);
            var stage = _system.Fields.StageOf(parcel, _day);
            var cut = 0;
            field.CutBelow = double.MinValue;
            foreach (var f in farmers)
                if (f is { Machine: true, Task: FieldTask.Harvest or FieldTask.Mow } && f.Parcel == parcel.Id)
                {
                    field.CutBelow = Rows.CutBelow(parcel, f.Progress);
                    cut = 1 + (int)((field.CutBelow + 2000) / Fields.RowSpacing);
                }
            // a meadow looks the same all summer, apart from being mown
            field.Look = CropShapes.Look(crop, parcel.Use == ParcelUse.Meadow ? CropStage.Ripe : stage);
            if (field.Mesh is null || field.Built != (crop, stage, cut))
            {
                field.Built = (crop, stage, cut);
                _queue.Add(field);
            }
        }
        _gone.Clear();
        foreach (var (id, field) in _fields)
            if (field.Seen != _pass) _gone.Add(id);
        foreach (var id in _gone)
        {
            _fields[id].Mesh?.QueueFree();
            _fields.Remove(id);
        }
        // the nearest is built first: it is taken from the end
        _queue.Sort((a, b) => Distance(b.Parcel, focusX, focusY).CompareTo(Distance(a.Parcel, focusX, focusY)));
        return changed || _gone.Count > 0;
    }

    private static double Distance(Parcel p, double x, double y)
    {
        var dx = Math.Max(0, Math.Max(p.MinX - x, x - p.MaxX));
        var dy = Math.Max(0, Math.Max(p.MinY - y, y - p.MaxY));
        return dx * dx + dy * dy;
    }

    private readonly List<Vector3> _positions = [], _normals = [];
    private readonly List<Color> _colors = [];
    private readonly List<Vector2> _rise = [];

    private void Build(Field field)
    {
        if (!_fields.ContainsKey(field.Parcel.Id)) return;
        _positions.Clear();
        _normals.Clear();
        _colors.Clear();
        _rise.Clear();
        if (field.Parcel.Use == ParcelUse.Meadow) Fence(field.Parcel);
        else RowsOf(field);
        field.Mesh?.QueueFree();
        field.Mesh = new MeshInstance3D { Position = Origin(field.Parcel), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        AddChild(field.Mesh);
        if (_positions.Count == 0) return;
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = _positions.ToArray();
        arrays[(int)Mesh.ArrayType.Normal] = _normals.ToArray();
        arrays[(int)Mesh.ArrayType.Color] = _colors.ToArray();
        arrays[(int)Mesh.ArrayType.TexUV] = _rise.ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        mesh.SurfaceSetMaterial(0, _material);
        field.Mesh.Mesh = mesh;
        // the shader lifts the rows above their flat box
        field.Mesh.ExtraCullMargin = field.Look.Height + 0.5f;
    }

    // far rows: one ridge for two rows of plants, its crown a little uneven
    private void RowsOf(Field field)
    {
        var parcel = field.Parcel;
        var look = field.Look;
        var bare = CropShapes.Look("", CropStage.Stubble);
        var spacing = look.RowSpacing * (look.Crop == "fruit" ? 1 : 2);
        var (from, to) = Rows.Across(parcel, field.Cos, field.Sin);
        var row = 0;
        for (var v = from + Margin + spacing / 2; v <= to - Margin; v += spacing, row++)
        {
            var cut = v < field.CutBelow;
            var (height, low, high) = cut ? (bare.Height, bare.Leaf, bare.Top) : (look.Height, look.Leaf.Lerp(look.Top, 0.3f).Darkened(0.25f), look.Top);
            var shade = 0.92f + 0.16f * (Parcel.Hash((ulong)parcel.Id, (ulong)row) % 100) / 100f;
            (low, high) = (new Color(low * shade, 1), new Color(high * shade, 1));
            var half = spacing * (look.Crop == "fruit" ? 0.22f : 0.5f);
            Rows.Cross(parcel, field.Cos, field.Sin, v, _crossings);
            for (var c = 0; c + 1 < _crossings.Count; c += 2)
            {
                double start = _crossings[c] + Margin, end = _crossings[c + 1] - Margin;
                if (end - start < 2) continue;
                var pieces = (int)Math.Ceiling((end - start) / Piece);
                var a = Section(parcel, field, start, v, half, height, row, 0);
                for (var k = 1; k <= pieces; k++)
                {
                    var b = Section(parcel, field, start + (end - start) * k / pieces, v, half, height, row, k);
                    var across = new Vector3((float)-field.Sin, 0, (float)field.Cos);
                    Quad(a.Left, b.Left, b.TopLeft, a.TopLeft, (-across + Vector3.Up).Normalized(), low, low, high, high, 0, 0, b.Rise, a.Rise);
                    Quad(a.TopLeft, b.TopLeft, b.TopRight, a.TopRight, Vector3.Up, high, high, high, high, a.Rise, b.Rise, b.Rise, a.Rise);
                    Quad(a.TopRight, b.TopRight, b.Right, a.Right, (across + Vector3.Up).Normalized(), high, high, low, low, a.Rise, b.Rise, 0, 0);
                    var along = new Vector3((float)field.Cos, 0, (float)field.Sin);
                    if (k == 1) Quad(a.Right, a.Left, a.TopLeft, a.TopRight, -along, low, low, high, high, 0, 0, a.Rise, a.Rise);
                    if (k == pieces) Quad(b.Left, b.Right, b.TopRight, b.TopLeft, along, low, low, high, high, 0, 0, b.Rise, b.Rise);
                    a = b;
                }
            }
        }
    }

    // the cross section of a ridge; the top corners lie on the ground here and are lifted by the shader
    private (Vector3 Left, Vector3 TopLeft, Vector3 TopRight, Vector3 Right, float Rise) Section(Parcel parcel, Field field, double u, double v,
        float half, float height, int row, int k)
    {
        Vector3 At(double side)
        {
            var (x, y) = Rows.World(parcel, field.Cos, field.Sin, u, v + side);
            return new Vector3((float)(x - parcel.CentreX), _height(x, y) + 0.02f, (float)(y - parcel.CentreY));
        }
        var rise = height * (0.86f + 0.2f * (Parcel.Hash((ulong)row, (ulong)k) % 100) / 100f);
        return (At(-half), At(-half * 0.55), At(half * 0.55), At(half), rise);
    }

    private void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 normal, Color ca, Color cb, Color cc, Color cd, float ra, float rb, float rc, float rd)
    {
        _positions.Add(a); _positions.Add(b); _positions.Add(c); _positions.Add(a); _positions.Add(c); _positions.Add(d);
        _colors.Add(ca); _colors.Add(cb); _colors.Add(cc); _colors.Add(ca); _colors.Add(cc); _colors.Add(cd);
        _rise.Add(new(ra, 0)); _rise.Add(new(rb, 0)); _rise.Add(new(rc, 0)); _rise.Add(new(ra, 0)); _rise.Add(new(rc, 0)); _rise.Add(new(rd, 0));
        for (var i = 0; i < 6; i++) _normals.Add(normal);
    }

    // posts and two rails just inside the edge of a meadow (fenceOf in parcelfield.js)
    private void Fence(Parcel parcel)
    {
        const double step = 3.6;
        var perimeter = 0.0;
        for (int i = 0, j = parcel.Ring.Length - 1; i < parcel.Ring.Length; j = i++)
            perimeter += Math.Sqrt(Math.Pow(parcel.Ring[i].X - parcel.Ring[j].X, 2) + Math.Pow(parcel.Ring[i].Y - parcel.Ring[j].Y, 2));
        // a very large meadow is bounded by its ditches
        if (perimeter > 1200 || parcel.Area < 600 || Parcel.Hash((ulong)parcel.Id, 11) % 3 == 0) return;
        Color wood = AnimalMeshes.Rgb(0x6e5438), rail = AnimalMeshes.Rgb(0x94795a);
        for (int i = 0, j = parcel.Ring.Length - 1; i < parcel.Ring.Length; j = i++)
        {
            double ax = parcel.Ring[j].X, ay = parcel.Ring[j].Y, bx = parcel.Ring[i].X, by = parcel.Ring[i].Y;
            var length = Math.Sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
            if (length < 1) continue;
            var posts = Math.Max(1, (int)Math.Round(length / step));
            var last = Foot(ax, ay);
            for (var k = 1; k <= posts; k++)
            {
                var next = Foot(ax + (bx - ax) * k / posts, ay + (by - ay) * k / posts);
                var along = (next - last).Normalized();
                var side = new Vector3(-along.Z, 0, along.X);
                Board(next - along * 0.07f, next + along * 0.07f, 0, 1.15f, side, wood);
                Board(next - side * 0.07f, next + side * 0.07f, 0, 1.15f, along, wood);
                Board(last, next, 0.45f, 0.55f, side, rail);
                Board(last, next, 0.9f, 1.0f, side, rail);
                last = next;
            }
        }
        Vector3 Foot(double x, double y)
        {
            // drawn inwards, so that two neighbours each keep their own fence
            double dx = parcel.CentreX - x, dy = parcel.CentreY - y;
            var far = Math.Max(1, Math.Sqrt(dx * dx + dy * dy));
            (x, y) = (x + dx / far * 0.8, y + dy / far * 0.8);
            return new Vector3((float)(x - parcel.CentreX), _height(x, y), (float)(y - parcel.CentreY));
        }
        void Board(Vector3 a, Vector3 b, float low, float high, Vector3 normal, Color color) =>
            Quad(a + Vector3.Up * low, b + Vector3.Up * low, b + Vector3.Up * high, a + Vector3.Up * high, normal, color, color, color, color, 0, 0, 0, 0);
    }

    private void Plant(double focusX, double focusY)
    {
        (_plantedX, _plantedY) = (focusX, focusY);
        foreach (var plants in _plants.Values) plants.Count = 0;
        foreach (var field in _fields.Values)
        {
            var parcel = field.Parcel;
            if (Distance(parcel, focusX, focusY) > PlantReach * PlantReach) continue;
            var meadow = parcel.Use == ParcelUse.Meadow;
            var look = field.Look;
            var standing = PlantsOf(look);
            var cut = field.CutBelow > double.MinValue ? PlantsOf(CropShapes.Look("", CropStage.Stubble)) : standing;
            var (u0, v0) = Rows.Local(parcel, field.Cos, field.Sin, focusX, focusY);
            var (from, to) = Rows.Across(parcel, field.Cos, field.Sin);
            var spacing = look.RowSpacing;
            var first = from + Margin + spacing / 2;
            var row = Math.Max(0, (int)Math.Floor((v0 - PlantReach - first) / spacing));
            for (var v = first + row * spacing; v <= Math.Min(to - Margin, v0 + PlantReach); v += spacing, row++)
            {
                var chord = Math.Sqrt(Math.Max(0, PlantReach * PlantReach - (v - v0) * (v - v0)));
                Rows.Cross(parcel, field.Cos, field.Sin, v, _crossings);
                for (var c = 0; c + 1 < _crossings.Count; c += 2)
                {
                    var end = Math.Min(_crossings[c + 1] - Margin, u0 + chord);
                    var start = Math.Max(_crossings[c] + Margin, u0 - chord);
                    for (var n = (long)Math.Ceiling(start / look.Step); n * look.Step <= end; n++)
                    {
                        var h = Parcel.Hash((ulong)n, (ulong)row ^ (ulong)parcel.Id);
                        float a = (h & 1023) / 1023f, b = (h >> 10 & 1023) / 1023f;
                        var jitter = meadow ? 1.6 : 0.2;
                        var (x, y) = Rows.World(parcel, field.Cos, field.Sin, n * look.Step + (a - 0.5) * jitter, v + (b - 0.5) * jitter);
                        Add(v < field.CutBelow ? cut : standing, x, y, a, b);
                    }
                }
            }
        }
        foreach (var plants in _plants.Values)
        {
            if (plants.Count > 0) plants.Multi.Buffer = plants.Buffer;
            plants.Multi.VisibleInstanceCount = plants.Count;
        }
    }

    private void Add(Plants plants, double x, double y, float a, float b)
    {
        if (plants.Count >= MaxPlants) return;
        var turn = a * MathF.Tau;
        float size = 0.85f + 0.3f * b, cos = MathF.Cos(turn) * size, sin = MathF.Sin(turn) * size, shade = 0.9f + 0.2f * a;
        var data = plants.Buffer.AsSpan(plants.Count++ * Stride, Stride);
        data[0] = cos; data[1] = 0; data[2] = sin; data[3] = (float)(x - _originX);
        data[4] = 0; data[5] = size; data[6] = 0; data[7] = _height(x, y);
        data[8] = -sin; data[9] = 0; data[10] = cos; data[11] = (float)(y - _originY);
        data[12] = shade; data[13] = shade; data[14] = shade * (0.9f + 0.1f * b); data[15] = 1;
    }

    private Plants PlantsOf(CropLook look)
    {
        if (_plants.TryGetValue(look, out var plants)) return plants;
        var multi = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = CropShapes.Plant(look, _material),
            InstanceCount = MaxPlants, VisibleInstanceCount = 0,
        };
        AddChild(new MultiMeshInstance3D
        {
            Multimesh = multi, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            CustomAabb = new Aabb(new Vector3(-2000, -20, -2000), new Vector3(4000, 100, 4000)),
        });
        return _plants[look] = new Plants { Multi = multi };
    }
}
