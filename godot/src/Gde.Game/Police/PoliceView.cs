using Gde.Core;
using Gde.Game.Countryside;
using Gde.Game.VehicleModels;
using Gde.Police;
using Godot;

namespace Gde.Game.Police;

/// <summary>
/// What the police bring besides cars: the motor agent, the helicopter with its searchlight (at night) or search ring
/// (by day, zoekcirkel.js) and the barriers and cones of a roadblock. Per tick <see cref="Begin"/> and <see cref="Set"/>,
/// per frame <see cref="Draw"/>.
/// </summary>
public partial class PoliceView : Node3D
{
    private const float HeliHeight = 30, HeliBehind = 9;
    private const double RingSearching = 24, RingSeeing = 11, RingMax = 260;
    private const int MaxHelis = 4, MaxBlocks = 32;

    private static readonly Color Paint = new("eceae4");

    private readonly record struct Heli(int Id, WorldPos Spot, WorldPos Previous, float Ground, bool Sees);

    private sealed class Light
    {
        public required MeshInstance3D Beam, Ring;
        public required StandardMaterial3D RingPaint;
    }

    private readonly List<Heli> _helis = [];

    /// <summary>Where the police helicopters hang, for their sound.</summary>
    public IEnumerable<(WorldPos Spot, float Ground)> HeliSpots => _helis.Select(h => (h.Spot, h.Ground));
    private readonly Dictionary<int, WorldPos> _spots = [];
    private readonly List<(WorldPos At, double Facing)> _blocks = [];
    private readonly Light[] _lights = new Light[MaxHelis];
    private MultiMesh _barriers = null!, _cones = null!, _spikes = null!, _glass = null!;

    public override void _Ready()
    {
        var material = new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.8f };
        var barrier = new AnimalMeshes.Shapes().Box(0, 0.45f, 1.1f, 0.1f, 0.9f, 0.1f, 0x3a3a3a).Box(0, 0.45f, -1.1f, 0.1f, 0.9f, 0.1f, 0x3a3a3a);
        for (var i = 0; i < 6; i++) barrier.Box(0, 0.85f, -1.0f + i * 0.4f, 0.12f, 0.28f, 0.4f, i % 2 == 0 ? 0xd92f2f : 0xf4f1e8);
        _barriers = Many(barrier.Build(material), MaxBlocks);
        var cone = new AnimalMeshes.Shapes().Box(0, 0.03f, 0, 0.42f, 0.06f, 0.42f, 0x222222).Box(0, 0.2f, 0, 0.26f, 0.28f, 0.26f, 0xf06a1d)
            .Box(0, 0.4f, 0, 0.18f, 0.12f, 0.18f, 0xf4f1e8).Box(0, 0.56f, 0, 0.11f, 0.2f, 0.11f, 0xf06a1d);
        _cones = Many(cone.Build(material), MaxBlocks * 3);

        var mat = new AnimalMeshes.Shapes().Box(0, 0.02f, 0, 0.9f, 0.04f, 7, 0x1c1c1e);
        for (var i = 0; i < 22; i++)
            foreach (var x in (ReadOnlySpan<float>)[-0.22f, 0.22f])
                mat.Box(x, 0.1f, -3.3f + i * 0.31f, 0.04f, 0.12f, 0.04f, 0xc7cbd0);
        _spikes = Many(mat.Build(material), 4);
        _glass = Many(Shards(), 4);

        _streaks = Many(new BoxMesh { Size = new Vector3(0.03f, 0.03f, 1), Material = Flat(new Color(1, 0.92f, 0.6f, 0.8f)) }, MaxTracers);

        var beam = new CylinderMesh { TopRadius = 0.4f, BottomRadius = 5.5f, Height = 1, RadialSegments = 16, CapTop = false, CapBottom = false };
        var ring = new TorusMesh { InnerRadius = 0.96f, OuterRadius = 1, Rings = 48, RingSegments = 4 };
        for (var i = 0; i < MaxHelis; i++)
        {
            var paint = Flat(new Color(0.94f, 0.82f, 0.29f, 0.45f));
            var light = new Light
            {
                Beam = new MeshInstance3D { Mesh = beam, MaterialOverride = Flat(new Color(1, 0.97f, 0.8f, 0.13f)), Visible = false },
                Ring = new MeshInstance3D { Mesh = ring, MaterialOverride = paint, Visible = false },
                RingPaint = paint,
            };
            AddChild(light.Beam);
            AddChild(light.Ring);
            _lights[i] = light;
        }
    }

    // apart from the ids of the fleets
    private readonly List<(int Unit, WorldPos At, double Heading, double Speed)> _mounted = [];

    /// <summary>Draws the officers on the horses of <see cref="MountedHorses"/>.</summary>
    public IRiderSink? Riders { get; set; }

    private static StandardMaterial3D Flat(Color color) => new()
    {
        AlbedoColor = color, Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
        CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    private MultiMesh Many(Mesh mesh, int capacity)
    {
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = capacity, VisibleInstanceCount = 0 };
        AddChild(new MultiMeshInstance3D { Multimesh = multi, CustomAabb = new Aabb(new Vector3(-5000, -20, -5000), new Vector3(10000, 100, 10000)) });
        return multi;
    }

    /// <summary>The strips that lie now; <paramref name="height"/> is the ground under each.</summary>
    public void Spikes(IReadOnlyList<Gde.Vehicles.VehicleSystem.SpikeStrip> strips, Func<WorldPos, double> height, double originX, double originY)
    {
        int n = 0, shards = 0;
        foreach (var strip in strips)
        {
            var mesh = strip.Glass ? _glass : _spikes;
            var count = strip.Glass ? shards : n;
            if (count == mesh.InstanceCount) continue;
            var at = new Vector3((float)(strip.X - originX), (float)height(new WorldPos(strip.X, strip.Y)), (float)(strip.Y - originY));
            mesh.SetInstanceTransform(count, new Transform3D(new Basis(Vector3.Up, (float)-strip.Angle), at));
            if (strip.Glass) shards++;
            else n++;
        }
        (_spikes.VisibleInstanceCount, _glass.VisibleInstanceCount) = (n, shards);
    }

    // splinters of a windscreen, strewn flat; the same pattern every time
    private static Mesh Shards()
    {
        var points = new Vector3[180];
        var normals = new Vector3[180];
        for (var i = 0; i < 60; i++)
        {
            var at = new Vector3((float)(i * 0.618 % 1 - 0.5) * 1.6f, 0.02f, (float)(i * 0.377 % 1 - 0.5) * 6);
            var turn = new Basis(Vector3.Up, i * 2.4f);
            var size = 0.05f + (i % 3) * 0.025f;
            var (a, b, c) = (new Vector3(size, 0, 0), new Vector3(-size * 0.7f, 0, size * 0.6f), new Vector3(-size * 0.4f, 0, -size));
            (points[i * 3], points[i * 3 + 1], points[i * 3 + 2]) = (at + turn * a, at + turn * b, at + turn * c);
            (normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]) = (Vector3.Up, Vector3.Up, Vector3.Up);
        }
        using var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        (arrays[(int)Mesh.ArrayType.Vertex], arrays[(int)Mesh.ArrayType.Normal]) = (points, normals);
        var mesh = new ArrayMesh();
        mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
        mesh.SurfaceSetMaterial(0, new StandardMaterial3D { AlbedoColor = new Color(0.75f, 0.88f, 0.9f), Metallic = 0.3f, Roughness = 0.2f, CullMode = BaseMaterial3D.CullModeEnum.Disabled });
        return mesh;
    }

    private const int MaxTracers = 16;
    private const double TracerSeconds = 0.12;
    private readonly (WorldPos From, WorldPos To, double Until)[] _tracers = new (WorldPos, WorldPos, double)[MaxTracers];
    private int _nextTracer;
    private MultiMesh _streaks = null!;

    /// <summary>A short streak from the officer's window towards where they aimed.</summary>
    public void Shot(WorldPos from, WorldPos to, double now, float ground)
    {
        _tracerGround = ground;
        _tracers[_nextTracer++ % MaxTracers] = (from, to, now + TracerSeconds);
    }

    private float _tracerGround;

    private void DrawTracers(double originX, double originY, double time, float ground)
    {
        var n = 0;
        foreach (var (from, to, until) in _tracers)
        {
            if (until <= time) continue;
            var a = new Vector3((float)(from.X - originX), ground + 1.12f, (float)(from.Y - originY));
            var b = new Vector3((float)(to.X - originX), ground + 1.12f, (float)(to.Y - originY));
            var along = b - a;
            if (along.LengthSquared() < 0.01f) continue;
            var basis = Basis.LookingAt(along.Normalized()).ScaledLocal(new Vector3(1, 1, along.Length()));
            _streaks.SetInstanceTransform(n++, new Transform3D(basis, (a + b) / 2));
        }
        _streaks.VisibleInstanceCount = n;
    }

    public void Begin()
    {
        _spots.Clear();
        foreach (var heli in _helis) _spots[heli.Id] = heli.Spot;
        _helis.Clear();
        _blocks.Clear();
        _mounted.Clear();
    }

    /// <summary>
    /// Puts a unit that is no ordinary police car into the fleet. <paramref name="ground"/> is the unit's place on the
    /// terrain, <paramref name="target"/> where its suspect is. False: draw it as a car.
    /// </summary>
    public bool Set(in PoliceUnitView unit, long id, VehicleFleet fleet, WorldPos ground, WorldPos? target)
    {
        switch (unit.Kind)
        {
            case PoliceUnitKind.Motor:
                fleet.Set(id, "stormvogel", ground, unit.Heading, Paint, unit.Speed, lights: VehicleLights.Siren, rider: true, who: new RiderWho(unit.Id, Police: true));
                return true;
            case PoliceUnitKind.Boat:
                // on the water, not on the bed below it
                fleet.Set(id, "politieboot", new WorldPos(ground.X, ground.Y, unit.Position.Height), unit.Heading, Paint, unit.Speed, lights: VehicleLights.Siren);
                return true;
            case PoliceUnitKind.Horse:
                _mounted.Add((unit.Id, ground, unit.Heading, unit.Speed));
                return true;
            case PoliceUnitKind.Helicopter:
                // the unit is the spot of the searchlight; the machine hangs above and a little behind it
                var at = new WorldPos(ground.X - Math.Cos(unit.Heading) * HeliBehind, ground.Y - Math.Sin(unit.Heading) * HeliBehind, ground.Height + HeliHeight);
                fleet.Set(id, "wiekenwubbo", at, unit.Heading, Paint, 20, lights: VehicleLights.Siren);
                _helis.Add(new Heli(unit.Id, ground, _spots.GetValueOrDefault(unit.Id, ground), (float)ground.Height, unit.SeesTarget));
                return true;
            case PoliceUnitKind.Roadblock:
                fleet.Set(id, Models.PoliceModel(unit.Id), ground, unit.Heading, Paint, 0, lights: VehicleLights.Siren);
                // the car stands across the road; the barrier goes on the side the suspect comes from
                var side = unit.Heading + Math.PI / 2;
                if (target is { } from && (from.X - ground.X) * Math.Cos(side) + (from.Y - ground.Y) * Math.Sin(side) < 0) side -= Math.PI;
                if (_blocks.Count < MaxBlocks) _blocks.Add((ground, side));
                return true;
            default:
                return false;
        }
    }

    private MountedHorses? _horses;

    private void DrawMounted(double originX, double originY, Vector3 camera)
    {
        if (_horses is null)
        {
            if (_mounted.Count == 0) return;
            AddChild(_horses = new MountedHorses(GamePaths.Asset("models", "dieren")));
        }
        _horses.Begin();
        foreach (var (unit, at, heading, speed) in _mounted)
            _horses.Set(unit, new Vector3((float)(at.X - originX), (float)at.Height, (float)(at.Y - originY)), (float)heading, speed, camera, Riders);
        _horses.End();
    }

    public void Draw(float blend, double originX, double originY, double night, Vector3 camera, double time)
    {
        DrawTracers(originX, originY, time, _tracerGround);
        DrawMounted(originX, originY, camera);
        var barriers = 0;
        var cones = 0;
        foreach (var (at, facing) in _blocks)
        {
            var (fx, fy) = (Math.Cos(facing), Math.Sin(facing));
            var turn = new Basis(Vector3.Up, (float)-facing);
            Vector3 Place(double ahead, double across) =>
                new((float)(at.X + fx * ahead - fy * across - originX), (float)at.Height, (float)(at.Y + fy * ahead + fx * across - originY));
            _barriers.SetInstanceTransform(barriers++, new Transform3D(turn, Place(2.1, 0)));
            for (var i = -1; i <= 1; i++) _cones.SetInstanceTransform(cones++, new Transform3D(turn, Place(3.4, i * 1.6)));
        }
        _barriers.VisibleInstanceCount = barriers;
        _cones.VisibleInstanceCount = cones;

        for (var i = 0; i < MaxHelis; i++)
        {
            var light = _lights[i];
            light.Beam.Visible = light.Ring.Visible = false;
            if (i >= _helis.Count) continue;
            var heli = _helis[i];
            var x = heli.Previous.X + (heli.Spot.X - heli.Previous.X) * blend;
            var y = heli.Previous.Y + (heli.Spot.Y - heli.Previous.Y) * blend;
            var spot = new Vector3((float)(x - originX), heli.Ground + 0.2f, (float)(y - originY));
            if (night > 0.3)
            {
                var from = spot + new Vector3(0, HeliHeight - 0.2f, 0);
                light.Beam.Visible = true;
                light.Beam.Position = (from + spot) / 2;
                light.Beam.Scale = new Vector3(1, HeliHeight, 1);
                continue;
            }
            if (new Vector2(spot.X - camera.X, spot.Z - camera.Z).Length() > RingMax) continue;
            // size and not only colour tells whether they have you
            var radius = (float)((heli.Sees ? RingSeeing : RingSearching) * (1 + 0.06 * Math.Sin(time * (heli.Sees ? 4 : 1.6))));
            light.Ring.Visible = true;
            light.Ring.Position = spot;
            light.Ring.Scale = new Vector3(radius, 1, radius);
            light.RingPaint.AlbedoColor = heli.Sees ? new Color(0.91f, 0.31f, 0.23f, 0.7f) : new Color(0.94f, 0.82f, 0.29f, 0.4f);
        }
    }
}
