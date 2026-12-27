using Gde.Core;
using Gde.Moves;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// Draws any mix of moving vehicles: one multimesh per model and level of detail, smoothed between two simulation ticks.
/// <para>Per tick: <see cref="Begin"/>, then <see cref="Set"/> for everything that exists. Per frame: <see cref="Draw"/>.</para>
/// </summary>
public sealed class VehicleFleet(Node parent, VehicleCatalog catalog)
{
    /// <summary>Beyond this distance from the camera the far mesh is used.</summary>
    public float FarDistance { get; set; } = 90;
    /// <summary>Beyond this distance a vehicle is not drawn.</summary>
    public float MaxDistance { get; set; } = 900;

    private record struct State(string Model, bool Rider, WorldPos Position, double Heading, double Speed, float Steer, Color Paint, VehicleLights Lights, TuningParts Kit);

    private sealed class Batch
    {
        public required MultiMesh Mesh;
        public int Count;
    }

    private Dictionary<long, State> _previous = [], _current = [];
    private Dictionary<long, float> _spin = [], _spinNext = [];
    private readonly Dictionary<(string, bool Rider, VehicleLod), Batch> _batches = [];
    private readonly Dictionary<(string, TuningParts), Batch> _kits = [];

    public void Begin()
    {
        (_previous, _current) = (_current, _previous);
        _current.Clear();
    }

    /// <param name="id">Unique within this fleet.</param>
    /// <param name="heading">As the simulation has it: radians, 0 east, towards positive Y.</param>
    /// <param name="speed">Metres per second, turns the wheels; a plane or helicopter rotor turns while <paramref name="speed"/> is not 0.</param>
    /// <param name="steer">Front wheel angle in radians, positive to the left.</param>
    public void Set(long id, string model, WorldPos position, double heading, Color paint, double speed = 0, float steer = 0,
        VehicleLights lights = VehicleLights.None, bool rider = false, TuningParts kit = TuningParts.None) =>
        _current[id] = new State(model, rider, position, heading, speed, steer, paint, lights, kit);

    /// <summary>The boxes of the vehicles near a spot, as last set: what a walker cannot stand in, the same for host and guest.</summary>
    public int CopySolids(Span<Solid> into, double x, double y, double reach = 25)
    {
        var count = 0;
        foreach (var state in _current.Values)
        {
            if (count == into.Length) break;
            if (Math.Abs(state.Position.X - x) > reach || Math.Abs(state.Position.Y - y) > reach) continue;
            var spec = catalog[state.Model];
            if (spec.Family == VehicleFamily.Boat) continue;
            var tall = spec.Family is VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor or VehicleFamily.Trailer;
            into[count++] = new Solid(state.Position.X, state.Position.Y, state.Heading, spec.Length / 2, spec.Radius,
                state.Position.Height, state.Position.Height + (tall ? 2.8 : 1.6));
        }
        return count;
    }

    public void Draw(float blend, double delta, double originX, double originY, Vector3 camera)
    {
        foreach (var batch in _batches.Values) batch.Count = 0;
        foreach (var batch in _kits.Values) batch.Count = 0;
        _spinNext.Clear();
        float far = FarDistance * FarDistance, max = MaxDistance * MaxDistance;
        foreach (var (id, now) in _current)
        {
            var was = _previous.TryGetValue(id, out var p) ? p : now;
            var x = was.Position.X + (now.Position.X - was.Position.X) * blend - originX;
            var y = was.Position.Y + (now.Position.Y - was.Position.Y) * blend - originY;
            var height = was.Position.Height + (now.Position.Height - was.Position.Height) * blend;
            var at = new Vector3((float)x, (float)height, (float)y);
            var distance = at.DistanceSquaredTo(camera);
            if (distance > max) continue;

            var spec = catalog[now.Model];
            var batch = BatchFor(spec, now.Rider, distance > far ? VehicleLod.Far : VehicleLod.Near);
            var turned = _spin.GetValueOrDefault(id);
            if (!spec.Flies) turned += (float)(now.Speed * delta) / Models.WheelRadius(spec);
            else if (now.Speed != 0) turned += (float)delta * 24;
            turned %= MathF.Tau;
            _spinNext[id] = turned;
            var multimesh = batch.Mesh;
            if (batch.Count == multimesh.InstanceCount) Grow(multimesh);
            var heading = was.Heading + Math.IEEERemainder(now.Heading - was.Heading, Math.Tau) * blend;
            multimesh.SetInstanceTransform(batch.Count, new Transform3D(new Basis(Vector3.Up, (float)(Math.PI / 2 - heading)), at));
            multimesh.SetInstanceCustomData(batch.Count, Models.Pack(now.Paint, now.Lights, turned, now.Steer));
            batch.Count++;
            if (now.Kit == TuningParts.None || distance > far) continue;
            var kit = KitFor(spec, now.Kit);
            if (kit.Count == kit.Mesh.InstanceCount) Grow(kit.Mesh);
            kit.Mesh.SetInstanceTransform(kit.Count, multimesh.GetInstanceTransform(batch.Count - 1));
            kit.Mesh.SetInstanceCustomData(kit.Count, multimesh.GetInstanceCustomData(batch.Count - 1));
            kit.Count++;
        }
        (_spin, _spinNext) = (_spinNext, _spin);
        foreach (var batch in _batches.Values) batch.Mesh.VisibleInstanceCount = batch.Count;
        foreach (var batch in _kits.Values) batch.Mesh.VisibleInstanceCount = batch.Count;
    }

    // resizing a multimesh empties it, so the drawn instances are carried over
    private static void Grow(MultiMesh mesh)
    {
        var held = mesh.Buffer;
        mesh.InstanceCount *= 2;
        var buffer = mesh.Buffer;
        held.CopyTo(buffer, 0);
        mesh.Buffer = buffer;
    }

    private Batch BatchFor(VehicleSpec spec, bool rider, VehicleLod lod)
    {
        if (_batches.TryGetValue((spec.Id, rider, lod), out var batch)) return batch;
        return _batches[(spec.Id, rider, lod)] = Add(Models.Mesh(spec, lod, rider), lod == VehicleLod.Near);
    }

    private Batch KitFor(VehicleSpec spec, TuningParts parts) =>
        _kits.TryGetValue((spec.Id, parts), out var batch) ? batch : _kits[(spec.Id, parts)] = Add(Models.Kit(spec, parts), true);

    private Batch Add(Mesh shape, bool shadow)
    {
        var mesh = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D,
            UseCustomData = true,
            Mesh = shape,
            InstanceCount = 8,
            VisibleInstanceCount = 0,
        };
        parent.AddChild(new MultiMeshInstance3D
        {
            Multimesh = mesh,
            CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000)),
            CastShadow = shadow ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off,
        });
        return new Batch { Mesh = mesh };
    }
}
