using Gde.Core;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// Moving things that are not in the vehicle register (rail carriages, service buses, the tour boat), drawn from the
/// baked models: one multimesh per model, smoothed between two simulation ticks.
/// </summary>
public sealed class ExtraFleet(Node parent, int capacity)
{
    private Dictionary<long, (string Model, WorldPos Position, double Heading, Color Paint, float Ajar)> _previous = [], _current = [];
    private readonly Dictionary<(string Model, VehicleLod Lod), (MultiMesh Mesh, int Count)> _batches = [];
    private readonly List<(string, VehicleLod)> _keys = [];
    // where each was drawn last and how far its wheels have turned
    private Dictionary<long, (double X, double Y, double Heading, float Turned, float Steer)> _drawn = [], _drawnNext = [];
    private const double FarDistance = 150;
    private TrafficInsides? _insides;
    private readonly CrewDraw _crew = new();

    /// <summary>Where the figures go and what these are, for a fleet with people in it: the service buses.</summary>
    public (IRiderSink Riders, Gde.Vehicles.VehicleSpec Spec)? Cab { get; set; }

    /// <summary>Who draws the drivers of the leading carriages in a train.</summary>
    public IRiderSink? Drivers { get; set; }

    /// <summary>Where each was drawn in the last <see cref="Draw"/>, in the frame of the parent.</summary>
    public readonly Dictionary<long, Transform3D> Poses = [];

    /// <summary>Call once per simulation tick, then <see cref="Set"/> for everything that exists.</summary>
    public void Begin()
    {
        (_previous, _current) = (_current, _previous);
        _current.Clear();
    }

    /// <summary>Heading as the simulation has it: radians, 0 east, towards positive Y.</summary>
    /// <param name="doors">The doors of a bus or a train stand open, or are on their way.</param>
    public void Set(long id, string model, WorldPos position, double heading, Color paint, bool doors = false)
    {
        // eight tenths of a second from shut to open, counted per tick
        var step = (float)(Gde.Core.Simulation.TickSeconds / 0.8);
        var ajar = Math.Clamp((_previous.TryGetValue(id, out var was) ? was.Ajar : 0) + (doors ? step : -step), 0, 1);
        _current[id] = (model, position, heading, paint, ajar);
    }

    /// <param name="x">Where the viewer is, in the world: what is far from it gets the light model.</param>
    public void Draw(float blend, double x0, double y0, double originX, double originY)
    {
        foreach (var key in _keys) _batches[key] = (_batches[key].Mesh, 0);
        _drawnNext.Clear();
        Poses.Clear();
        if (Cab is not null || Drivers is not null) (_insides ??= new TrafficInsides(parent)).Begin();
        foreach (var (id, now) in _current)
        {
            var lod = Math.Abs(now.Position.X - x0) > FarDistance || Math.Abs(now.Position.Y - y0) > FarDistance ? VehicleLod.Far : VehicleLod.Near;
            var key = (now.Model, lod);
            if (!_batches.TryGetValue(key, out var batch)) batch = Add(now.Model, lod);
            if (batch.Count == capacity) continue;
            var was = _previous.TryGetValue(id, out var p) ? p : now;
            var x = was.Position.X + (now.Position.X - was.Position.X) * blend - originX;
            var y = was.Position.Y + (now.Position.Y - was.Position.Y) * blend - originY;
            var height = was.Position.Height + (now.Position.Height - was.Position.Height) * blend;
            var heading = was.Heading + Math.IEEERemainder(now.Heading - was.Heading, Math.Tau) * blend;
            var pose = new Transform3D(new Basis(Vector3.Up, (float)(Math.PI / 2 - heading)), new Vector3((float)x, (float)height, (float)y));
            batch.Mesh.SetInstanceTransform(batch.Count, pose);
            Poses[id] = pose;
            if (Cab is { } cab)
            {
                double dx = x + originX - x0, dy = y + originY - y0;
                _crew.Draw(cab.Riders, _insides!, id, cab.Spec, pose, (float)heading, (float)(dx * dx + dy * dy), 1, true, false, null, false, default);
            }
            // the driver behind the windscreen of the leading carriage; what stands on a siding (id below zero) has none
            if (Drivers is not null && id >= 0 && now.Model.StartsWith("trein-", StringComparison.Ordinal) && now.Model.EndsWith("-kop", StringComparison.Ordinal))
                DriveTrain(id, now.Model, pose, (float)heading, x + originX - x0, y + originY - y0);
            // wheels by the way it went, the front wheels by how it turned
            var (lastX, lastY, lastHeading, turned, steer) = _drawn.GetValueOrDefault(id, (x + originX, y + originY, heading, 0, 0));
            var rolled = WheelSpin.Rolled(0, x + originX - lastX, y + originY - lastY, heading, 0);
            if (rolled != 0)
            {
                turned = WheelSpin.Advance(turned, rolled, Models.ExtraWheel(now.Model));
                steer = WheelAngle.FromPath(Math.IEEERemainder(heading - lastHeading, Math.Tau), rolled, 8);
                _drawnNext[id] = (x + originX, y + originY, heading, turned, steer);
            }
            // standing still keeps the point it was last seen rolling from, so a crawl adds up
            else _drawnNext[id] = (lastX, lastY, lastHeading, turned, steer);
            batch.Mesh.SetInstanceCustomData(batch.Count, Models.Pack(now.Paint, spin: turned, steer: steer, loose: 16 * (int)MathF.Round(now.Ajar * 15)));
            _batches[key] = (batch.Mesh, batch.Count + 1);
            // no wheel angle goes to the shader here: what rolls over road or rail slides
            if (Audit.AuditProbe.Movers is { } movers && lod == VehicleLod.Near && !now.Model.Contains("boot")
                && Math.Abs(now.Position.X - x0) < 60 && Math.Abs(now.Position.Y - y0) < 60)
                movers.Add(new(("extra" + GetHashCode(), id), now.Model, now.Position.X, now.Position.Y, now.Position.Height, [0f]));
        }
        foreach (var key in _keys) _batches[key].Mesh.VisibleInstanceCount = _batches[key].Count;
        _insides?.End();
        (_drawn, _drawnNext) = (_drawnNext, _drawn);
    }

    private void DriveTrain(long id, string model, in Transform3D pose, float heading, double dx, double dy)
    {
        var distance = dx * dx + dy * dy;
        // behind the windscreen of the nose (game/js/vehicle_train.js): the sill is higher in a double-decker
        var seat = new Gde.Traffic.CabSeat(Models.ExtraLength(model) / 2 - (model.Contains("virm") ? 1.6 : 1.3), 0.45,
            model.Contains("virm") ? 2.15 : 1.55, false);
        var seed = (int)(id % 100_003) + 1;
        if (distance < VehicleFleet.RiderDistance * VehicleFleet.RiderDistance)
        {
            var at = pose * new Vector3(-(float)seat.Right, (float)seat.Hip - Characters.RideSeats.HipOf(Characters.RideSeats.Wheel) * Characters.RideSeats.CabScale, (float)seat.Along);
            Drivers!.Ride(1L << 56 | id, "streekbus", at, heading, 0, new RiderWho(seed), Characters.RideSeats.Wheel);
        }
        else _insides!.Figure(pose, seat, seed);
    }

    private (MultiMesh Mesh, int Count) Add(string model, VehicleLod lod)
    {
        var mesh = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D,
            UseCustomData = true, UseColors = Instancing.Colours,
            Mesh = Models.Extra(model, lod),
            InstanceCount = capacity,
            VisibleInstanceCount = 0,
        };
        Instancing.Whiten(mesh);
        parent.AddChild(new MultiMeshInstance3D { Multimesh = mesh, CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000)) });
        _keys.Add((model, lod));
        return _batches[(model, lod)] = (mesh, 0);
    }
}
