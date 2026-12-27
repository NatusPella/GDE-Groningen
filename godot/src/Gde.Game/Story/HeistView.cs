using Gde.Core;
using Gde.Game.Characters;
using Gde.Story;
using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The museum at night as one player sees it: guards, cameras, their beams of sight, the lasers and the "seen" meter.
/// Drawn through walls, because the job happens inside the building. What moves comes from <see cref="HeistPlan"/>.
/// </summary>
public partial class HeistView : Node3D
{
    private const long Guards = 9_200_000_000;
    private const int Beams = 4;

    private readonly GameSession _session = null!;
    private readonly PlayerId _me;
    private readonly HeistWatcher[] _watchers = new HeistWatcher[HeistPlan.MaxWatchers];
    private readonly List<(MeshInstance3D Cone, MeshInstance3D Camera)> _nodes = [];
    private readonly Dictionary<(double, double), ArrayMesh> _fans = [];
    private readonly List<MeshInstance3D>[] _rows = new List<MeshInstance3D>[HeistPlan.Rows.Length];
    private readonly ProgressBar _meter = new() { ShowPercentage = false, Visible = false, MaxValue = 1, Step = 0.01 };
    private int _count, _stage = -1;
    private StandardMaterial3D _sight = null!, _red = null!, _steel = null!;

    public HeistView() => throw new NotSupportedException();

    public HeistView(GameSession session, PlayerId me) => (_session, _me) = (session, me);

    private static StandardMaterial3D Flat(Color colour, bool through = true) => new()
    {
        AlbedoColor = colour, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, NoDepthTest = through,
        Transparency = colour.A < 1 ? BaseMaterial3D.TransparencyEnum.Alpha : BaseMaterial3D.TransparencyEnum.Disabled,
        CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    public override void _Ready()
    {
        _sight = Flat(new Color(1, 0.89f, 0.63f, 0.22f));
        _red = Flat(new Color(1, 0.18f, 0.12f, 0.8f));
        _steel = Flat(new Color(0.75f, 0.76f, 0.76f), false);
        var layer = new CanvasLayer();
        AddChild(layer);
        layer.AddChild(_meter);
        _meter.AnchorLeft = _meter.AnchorRight = 0.5f;
        (_meter.OffsetLeft, _meter.OffsetRight, _meter.OffsetTop, _meter.OffsetBottom) = (-100, 100, 110, 122);
        _meter.AddThemeStyleboxOverride("fill", new StyleBoxFlat { BgColor = new Color(1, 0.35f, 0.2f) });
        for (var r = 0; r < _rows.Length; r++)
        {
            var row = HeistPlan.Rows[r];
            _rows[r] = [];
            // a sweeping row is two pieces on either side of its opening
            for (var i = 0; i < Beams * (row.Gap > 0 ? 2 : 1); i++)
            {
                var beam = new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(1, 0.025f, 0.025f) }, MaterialOverride = _red, Visible = false };
                AddChild(beam);
                _rows[r].Add(beam);
            }
        }
    }

    public void Tick(CharacterRenderer people)
    {
        _stage = _session.Story.MissionOf(_me) is { } run && run.Step.Id == HeistPlan.Mission ? run.Stage : -1;
        var seconds = _session.StoryWorld.Now(_session.Simulation.TickCount) * Simulation.TickSeconds;
        var heist = _session.StoryWorld.Heist;
        _count = _stage < 0 || (heist?.LookingAway(_me) ?? false) ? 0 : HeistPlan.Watchers(_stage, seconds, heist?.DistractedAt(_me) ?? -1, _watchers);
        for (var i = 0; i < _count; i++)
        {
            var w = _watchers[i];
            if (w.Camera) continue;
            var at = new WorldPos(w.X, w.Y, _session.World.Terrain!.TerrainHeight(w.X, w.Y));
            people.Set(Guards + i, at, w.Angle, w.Speed, 2207 + i, action: w.Asleep ? CharacterAction.Sit : CharacterAction.Move);
        }
    }

    public void Draw(double originX, double originY)
    {
        if (_stage < 0 && !Visible) return;
        Visible = _stage >= 0;
        var meter = _stage < 0 ? 0 : _session.StoryWorld.Heist?.Meter(_me) ?? 0;
        _meter.Visible = meter > 0.01;
        _meter.Value = meter;
        if (_stage < 0) return;
        while (_nodes.Count < _count) _nodes.Add((Add(new MeshInstance3D { MaterialOverride = _sight }), Add(CameraOnPole())));
        for (var i = 0; i < _nodes.Count; i++)
        {
            var (cone, camera) = _nodes[i];
            cone.Visible = i < _count && !_watchers[i].Asleep;
            camera.Visible = i < _count && _watchers[i].Camera;
            if (i >= _count) continue;
            var w = _watchers[i];
            var at = Place(w.X, w.Y, originX, originY);
            cone.Mesh = Fan(w.Range * (!w.Camera && Disguised ? HeistPlan.Disguise : 1), w.Half);
            cone.Position = at + new Vector3(0, 0.12f, 0);
            cone.Rotation = camera.Rotation = new Vector3(0, -(float)w.Angle, 0);
            camera.Position = at;
        }
        Lasers(originX, originY);
    }

    private bool Disguised => _session.Story.MissionOf(_me)?.HasTag("vermomd") ?? false;

    private T Add<T>(T node) where T : Node
    {
        AddChild(node);
        return node;
    }

    private Vector3 Place(double x, double y, double originX, double originY) =>
        new((float)(x - originX), (float)_session.World.Terrain!.TerrainHeight(x, y), (float)(y - originY));

    private MeshInstance3D CameraOnPole()
    {
        var pole = new MeshInstance3D
        {
            Mesh = new CylinderMesh { TopRadius = 0.05f, BottomRadius = 0.06f, Height = 3.4f, RadialSegments = 6 }, MaterialOverride = _steel,
        };
        var root = new MeshInstance3D();
        root.AddChild(pole);
        pole.Position = new Vector3(0, 1.7f, 0);
        root.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.45f, 0.2f, 0.2f) }, MaterialOverride = _steel, Position = new Vector3(0.18f, 3.45f, 0) });
        root.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.06f, 0.06f, 0.06f) }, MaterialOverride = _red, Position = new Vector3(0.42f, 3.5f, 0) });
        return root;
    }

    // a flat fan along +X, the shape of what a watcher sees
    private ArrayMesh Fan(double range, double half)
    {
        if (_fans.TryGetValue((range, half), out var known)) return known;
        const int parts = 16;
        var points = new Vector3[parts * 3];
        Vector3 Edge(int i) => new((float)(Math.Cos(-half + i * half * 2 / parts) * range), 0, (float)(Math.Sin(-half + i * half * 2 / parts) * range));
        for (var i = 0; i < parts; i++) (points[i * 3], points[i * 3 + 1], points[i * 3 + 2]) = (Vector3.Zero, Edge(i), Edge(i + 1));
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = points;
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        return _fans[(range, half)] = mesh;
    }

    private void Lasers(double originX, double originY)
    {
        var seconds = _session.StoryWorld.Now(_session.Simulation.TickCount) * Simulation.TickSeconds;
        var room = HeistPlan.Zaal3;
        var half = HeistPlan.LaserHalf;
        for (var r = 0; r < _rows.Length; r++)
        {
            var row = HeistPlan.Rows[r];
            var on = _stage is HeistPlan.Lasers or HeistPlan.Entrance && !(_session.StoryWorld.Heist?.RowDead(_me, r) ?? false) && HeistPlan.RowActive(row, seconds);
            var gap = HeistPlan.GapAt(row, seconds);
            for (var i = 0; i < _rows[r].Count; i++)
            {
                var beam = _rows[r][i];
                beam.Visible = on;
                if (!on) continue;
                var (from, to) = row.Gap <= 0 ? (-half, half) : i < Beams ? (-half, gap - row.Gap / 2) : (gap + row.Gap / 2, half);
                var (x, y) = HeistPlan.At(room, (from + to) / 2, row.C);
                beam.Position = Place(x, y, originX, originY) + new Vector3(0, 0.35f + i % Beams * 0.45f, 0);
                beam.Rotation = new Vector3(0, -(float)HeistPlan.RoomAngle, 0);
                beam.Scale = new Vector3((float)Math.Max(0.01, to - from), 1, 1);
            }
        }
    }
}
