using Gde.Core;
using Gde.Moves;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>Sees every vehicle of a fleet where it is drawn, in world coordinates (x east, y south).</summary>
public interface IFleetWatcher
{
    void See(long id, VehicleSpec spec, double x, double y, double up, double heading, VehicleLights lights);
}

/// <summary>Who is on a two wheeler: the look follows from this, so every screen shows the same rider.</summary>
/// <param name="Seed">A passer-by of the street.</param>
/// <param name="Player">A player (dressed from their own wardrobe), or 0.</param>
public readonly record struct RiderWho(int Seed, int Player = 0, bool Police = false);

/// <summary>Draws the people on the two wheelers of a fleet; the fleet then draws the vehicles without anybody on them.</summary>
public interface IRiderSink
{
    /// <param name="at">The vehicle on screen, in scene space.</param>
    /// <param name="spin">How far the wheels have turned, in radians; the pedals go at half of it.</param>
    /// <param name="seat">A seat of the figure poses, or -1 for the saddle that belongs to the model.</param>
    /// <param name="nose">How far the vehicle has its nose up, in radians: on a bank the rider leans with it.</param>
    void Ride(long id, string model, Vector3 at, float heading, float spin, in RiderWho who, int seat = -1, float nose = 0);
}

/// <summary>
/// Draws any mix of moving vehicles: one multimesh per model and level of detail, smoothed between two simulation ticks.
/// <para>Per tick: <see cref="Begin"/>, then <see cref="Set"/> for everything that exists. Per frame: <see cref="Draw"/>.</para>
/// </summary>
public sealed class VehicleFleet(Node parent, VehicleCatalog catalog)
{
    /// <summary>Beyond this distance from the camera the far mesh is used.</summary>
    public float FarDistance { get; set; } = 90 * FilmRender.Far;
    /// <summary>Beyond this distance a vehicle is not drawn.</summary>
    public float MaxDistance { get; set; } = 900;
    /// <summary>Draws the riders nearby as people; without it, and farther away, the baked rider of the model is used.</summary>
    public IRiderSink? Riders { get; set; }
    /// <summary>Beyond this distance a rider is part of the vehicle mesh; people are not drawn farther than this either.</summary>
    public const float RiderDistance = 165;
    // farther behind the camera than the longest vehicle with trailer reaches
    private const float Behind = 20;

    private record struct State(string Model, bool Rider, WorldPos Position, double Heading, double Speed, float? Steer, Color Paint, VehicleLights Lights, TuningParts Kit, int Arm, int Wear, float Size, RiderWho Who, float Tilt, int Loose, bool Doors, string? Look = null, string? Plate = null, bool? Crewed = null, PlayerId?[]? Aboard = null, bool DriverOut = false, int Panels = 0);

    private sealed class Batch
    {
        public required MultiMesh Mesh;
        public int Count;
    }

    private Dictionary<long, State> _previous = [], _current = [];
    private Dictionary<long, float> _spin = [], _spinNext = [];
    private Dictionary<long, (double X, double Y)> _drawnAt = [], _drawnNext = [];
    private Dictionary<long, float> _ajar = [], _ajarNext = [];
    // who is drawn with the far mesh: a little room round the switch, so nobody flips to and fro on it
    private readonly HashSet<long> _distant = [];
    private const float DoorSeconds = 0.8f;
    private double _swell, _waveTime, _rain;

    /// <summary>The clock of the swell and the rain, as the water is drawn with them this frame.</summary>
    public void Waves(double time, double rain) => (_waveTime, _rain) = (time, rain);

    /// <summary>The boats making waves now, and how hard it blows (0 to 1); only for what is drawn.</summary>
    public readonly List<Gde.Ui.WakeSource> Wakes = [];
    public double Wind;
    private readonly Dictionary<(string, bool Rider, VehicleLod), Batch> _batches = [];
    private readonly Dictionary<(string, TuningParts), Batch> _kits = [];
    // vehicles with a door open, and the doors themselves
    private readonly Dictionary<(string, int), Batch> _opened = [], _leaves = [];
    private readonly float[] swings = new float[4];
    private readonly Dictionary<(string, string), Batch> _looks = [];
    private readonly Dictionary<(string, Cargo), Batch> _loads = [];

    private TrafficInsides? _insides;
    private readonly CrewDraw _crew = new();
    private PlateDraw? _plates;
    private IdleBusSigns? _idle;
    /// <summary>What the front display of a bus of this fleet says; empty leaves it dark.</summary>
    public string IdleBusText { get; init; } = "";
    private BikeQuirks? _quirks;
    private RotorBlur? _blur;

    public VehicleSpec Spec(string model) => catalog[model];

    public void Begin()
    {
        (_previous, _current) = (_current, _previous);
        _current.Clear();
    }

    /// <param name="id">Unique within this fleet.</param>
    /// <param name="heading">As the simulation has it: radians, 0 east, towards positive Y.</param>
    /// <param name="speed">Metres per second, turns the wheels; a plane or helicopter rotor turns while <paramref name="speed"/> is not 0.</param>
    /// <param name="steer">Steering as the simulation has it, -1..1, positive to the right; null takes it from how the vehicle turns.</param>
    public void Set(long id, string model, WorldPos position, double heading, Color paint, double speed = 0, float? steer = null,
        VehicleLights lights = VehicleLights.None, bool rider = false, TuningParts kit = TuningParts.None, int arm = 0, int wear = 0, float size = 1,
        RiderWho who = default, float tilt = 0, int loose = 0, bool doors = false, string? look = null, string? plate = null, bool? crewed = null, PlayerId?[]? aboard = null, bool driverOut = false, int panels = 0) =>
        _current[id] = new State(model, rider, position, heading, speed, steer, paint, lights, kit, arm, wear, size, who, tilt, loose, doors, look, plate, crewed, aboard, driverOut, panels);


    /// <summary>How a vehicle stands on the ground (position, heading, half its length and width), or null where that is level.</summary>
    public Func<WorldPos, double, double, double, (double Nose, double Right)?>? Stand { get; set; }

    /// <summary>While a film plays: the world's vehicles keep out of its picture (<see cref="Cutscenes.FilmClear"/>).</summary>
    public bool Filming { get; set; }

    /// <summary>A game with a set of its own stands here: no vehicle is drawn over it.</summary>
    public (double X, double Y)? Cleared { get; set; }
    private const double ClearReach = 8;

    /// <summary>Where the actors of the film walk, in world metres (#861).</summary>
    public IReadOnlyList<(double X, double Y)> Actors { get; set; } = [];

    /// <summary>Every vehicle as last set, for the audit (Main.Audit.cs).</summary>
    public IEnumerable<(long Id, VehicleSpec Spec, WorldPos Position, double Heading, double Speed, float Size)> Current =>
        _current.Select(s => (s.Key, catalog[s.Value.Model], s.Value.Position, s.Value.Heading, s.Value.Speed, s.Value.Size));

    /// <summary>The boxes of the vehicles near a spot, as last set: what a walker cannot stand in.</summary>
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
            into[count++] = new Solid(state.Position.X, state.Position.Y, state.Heading, spec.Length / 2 * state.Size, spec.Radius * state.Size,
                state.Position.Height, state.Position.Height + (spec.Family == VehicleFamily.Bus ? 3.5 : tall ? 2.8 : 1.6));
        }
        return count;
    }

    /// <summary>Shows every vehicle to a watcher, smoothed between two ticks as <see cref="Draw"/> does.</summary>
    public void Watch(IFleetWatcher watcher, float blend)
    {
        foreach (var (id, now) in _current)
        {
            var was = _previous.TryGetValue(id, out var p) ? p : now;
            watcher.See(id, catalog[now.Model], was.Position.X + (now.Position.X - was.Position.X) * blend,
                was.Position.Y + (now.Position.Y - was.Position.Y) * blend, was.Position.Height + (now.Position.Height - was.Position.Height) * blend,
                was.Heading + Math.IEEERemainder(now.Heading - was.Heading, Math.Tau) * blend, now.Lights);
        }
    }

    private AirlinerView? _airliners;

    /// <param name="forward">Where the camera looks.</param>
    /// <param name="shadows">How far shadows are drawn: nearer than this a vehicle behind the camera may still cast one into view.</param>
    public void Draw(float blend, double delta, double originX, double originY, Vector3 camera, Vector3 forward, float shadows)
    {
        foreach (var batch in _batches.Values) batch.Count = 0;
        foreach (var batch in _kits.Values) batch.Count = 0;
        foreach (var batch in _looks.Values) batch.Count = 0;
        foreach (var batch in _loads.Values) batch.Count = 0;
        foreach (var batch in _opened.Values) batch.Count = 0;
        foreach (var batch in _leaves.Values) batch.Count = 0;
        (_insides ??= new TrafficInsides(parent)).Begin();
        _plates?.Begin();
        _idle?.Begin();
        _quirks?.Begin();
        _blur?.Begin();
        _spinNext.Clear();
        _airliners?.Begin();
        _drawnNext.Clear();
        _ajarNext.Clear();
        _swell = (_swell + delta) % (200 * Math.Tau);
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
            // one multimesh has one box, so the engine cannot leave out single vehicles: do it here
            if (distance > shadows * shadows && (at - camera).Dot(forward) < -Behind) continue;
            var off = at - camera;
            if (Cleared is { } set && Math.Abs(now.Position.X - set.X) < ClearReach && Math.Abs(now.Position.Y - set.Y) < ClearReach) continue;
            if (Filming && Cutscenes.FilmClear.Hides(off.X, off.Y, off.Z, forward.X, forward.Y, forward.Z, now.Speed)) continue;

            var spec = catalog[now.Model];
            if (Filming && Cutscenes.FilmClear.InTheWay(now.Position.X, now.Position.Y, now.Heading, spec.Length / 2 * now.Size, spec.Radius * now.Size, Actors)) continue;
            // the airliner is a model of its own that pitches and banks (#1988)
            if (spec.Heavy)
            {
                // the films bring their own (the opening lands it at Eelde)
                if (Filming) continue;
                var yawed = Math.IEEERemainder(now.Heading - was.Heading, Math.Tau);
                (_airliners ??= new(parent)).Show(id, at, was.Heading + yawed * blend, yawed, now.Position.Height - was.Position.Height,
                    now.Speed, (now.Lights & VehicleLights.Coupled) == 0, delta);
                continue;
            }
            // a two wheeler that moves has somebody on it, unless the caller says it rolls on by itself
            var ridden = now.Rider || spec.TwoWheeled && now.Crewed is not false && Math.Abs(now.Speed) > Gde.Traffic.Occupants.Moving && (now.Lights & VehicleLights.Off) == 0;
            var people = ridden && Riders is not null && distance < RiderDistance * RiderDistance;
            var coarse = distance > far * (_distant.Contains(id) ? 0.9f : 1.1f);
            if (coarse) _distant.Add(id);
            else _distant.Remove(id);
            var batch = BatchFor(spec, ridden && !people, coarse ? VehicleLod.Far : VehicleLod.Near);
            var turned = _spin.GetValueOrDefault(id);
            if (!spec.Flies)
            {
                // by where it was drawn last frame, for whoever moves a vehicle without telling its speed
                double px = x + originX, py = y + originY;
                var (lastX, lastY) = _drawnAt.GetValueOrDefault(id, (px, py));
                turned = WheelSpin.Advance(turned, WheelSpin.Rolled(now.Speed, px - lastX, py - lastY, now.Heading, delta), Models.WheelRadius(spec));
                _drawnNext[id] = (px, py);
            }
            else if (now.Speed != 0) turned = (turned + (float)delta * 24) % (2 * MathF.Tau);
            _spinNext[id] = turned;
            if (Audit.AuditProbe.Movers is { } movers && distance < 60 * 60 && spec.Family != VehicleFamily.Boat)
                movers.Add(new(("fleet" + GetHashCode(), id), spec.Id, now.Position.X, now.Position.Y, now.Position.Height,
                    [turned], Angle: 2 * MathF.Tau, Animated: Models.HasWheels(spec),
                    Working: spec.Family == VehicleFamily.Helicopter && now.Speed != 0));
            // whoever gets in or out by a door of this vehicle: it is drawn with that opening and the leaf on its hinge
            var open = DoorStates.For(spec, now.Position.X, now.Position.Y, swings, out var sliding);
            // a bonnet or hatch that is not shut is part of the same variant of the mesh
            // a sprung or torn off door leaves the same hole in the body as an open one
            var wrung = DoorShapes.Hinged(spec) ? now.Panels : 0;
            for (var d = 0; d < VehiclePanels.Doors; d++)
                if (d < Models.Doors(spec).Length && VehiclePanels.DoorState(wrung, d) != PanelState.Shut) open |= 1 << d;
            open |= (wrung & 15) << 4;
            // the shut model stays for the few frames the opened one takes to make
            if (open != 0 && !coarse && OpenedFor(spec, open) is { } opened) batch = opened;
            var multimesh = batch.Mesh;
            var step = (float)delta / DoorSeconds;
            // for an aircraft the same slide folds the landing gear away
            var opening = spec.Family == VehicleFamily.Plane ? (now.Lights & VehicleLights.Coupled) != 0 : now.Doors || sliding;
            var ajar = Math.Clamp(_ajar.GetValueOrDefault(id) + (opening ? step : -step), 0, 1);
            if (ajar > 0) _ajarNext[id] = ajar;
            if (batch.Count == multimesh.InstanceCount) Grow(multimesh);
            var heading = was.Heading + Math.IEEERemainder(now.Heading - was.Heading, Math.Tau) * blend;
            var pose = new Transform3D(new Basis(Vector3.Up, (float)(Math.PI / 2 - heading)).Scaled(Vector3.One * now.Size), at);
            var nose = 0f;
            if (!coarse && !spec.Flies && spec.Family != VehicleFamily.Boat
                && Stand?.Invoke(new WorldPos(x + originX, y + originY, height), heading, spec.Length * 0.35, spec.Radius * 0.8) is { } stand)
            {
                nose = (float)stand.Nose;
                pose.Basis *= new Basis(Vector3.Right, -nose);
                if (!spec.TwoWheeled) pose.Basis *= new Basis(Vector3.Back, (float)stand.Right);
            }
            // a trick turns about the wheel that stays on the road
            if (now.Tilt != 0)
            {
                var pivot = new Vector3(0, 0.33f, now.Tilt > 0 ? -0.55f : 0.55f);
                pose *= new Transform3D(Basis.Identity, pivot) * new Transform3D(new Basis(Vector3.Right, -now.Tilt), Vector3.Zero)
                    * new Transform3D(Basis.Identity, -pivot);
            }
            // a boat rides the little waves: only what is drawn, never where the simulation has it
            if (spec.Family == VehicleFamily.Boat)
            {
                var phase = (float)(_swell * 1.3 + id * 1.7);
                var afloat = Swell.Under(x + originX, y + originY, heading, spec.Length * 0.4 * now.Size, spec.Radius * now.Size, _waveTime, _rain);
                // a little roll of its own, also where the water lies flat
                pose.Origin.Y += afloat.Heave;
                // the wake of others lifts a hull and a fresh wind rocks the small ones (golven.js, kielzogveld.js)
                double mapX = x + originX, mapY = y + originY, wake = 0;
                foreach (var source in Wakes) wake += Gde.Ui.WakeField.Height(source, mapX, mapY);
                pose.Origin.Y += (float)Math.Min(Gde.Ui.WakeField.Top, wake);
                var small = (float)Math.Clamp(6 / Math.Max(1, spec.Length), 0, 1);
                pose.Basis *= new Basis(Vector3.Back, (float)(wake * 0.6 + Wind * 0.05 * small * Math.Sin(phase)));
                pose.Basis *= new Basis(Vector3.Back, afloat.Roll + 0.012f * MathF.Sin(phase * 0.8f)) * new Basis(Vector3.Right, -afloat.Pitch);
            }
            // a flat tyre: the body hangs to that corner (FlatLook) and the rim thumps once a turn under way
            if (Models.Flat(now.Lights) is var flat and not FlatWheel.None) pose *= FlatLook.Lean(flat, spec.TwoWheeled, turned, now.Speed);
            multimesh.SetInstanceTransform(batch.Count, pose);
            _insides.Add(id, spec, pose, now.Steer is { } turn ? WheelAngle.FromSteer(turn, now.Speed, spec.Family) : 0, distance,
                !spec.TwoWheeled && Gde.Traffic.Occupants.Passengers(now.Who.Seed != 0 ? now.Who.Seed : id, spec) > 0);
            if (spec.Family == VehicleFamily.Helicopter && now.Speed != 0) (_blur ??= new(parent)).Add(spec, pose);
            // a trailer that rolls is behind something: nobody drives off with the legs down
            var lights = spec.Family == VehicleFamily.Trailer && Math.Abs(now.Speed) > 0.2 ? now.Lights | VehicleLights.Coupled : now.Lights;
            // somebody in it switches the wipers on; how they go follows from the rain (Wipers)
            if (Gde.Traffic.Occupants.Manned(spec, now.Speed, now.Crewed, (now.Lights & VehicleLights.Wrecked) != 0) || now.Aboard?.Any(p => p is not null) == true)
                lights |= VehicleLights.Wipers;
            multimesh.SetInstanceCustomData(batch.Count, Models.Pack(now.Paint, lights, turned, now.Steer is { } wheel ? WheelAngle.FromSteer(wheel, now.Speed, spec.Family)
                : WheelAngle.FromPath(Math.IEEERemainder(now.Heading - was.Heading, Math.Tau),
                    (now.Position.X - was.Position.X) * Math.Cos(now.Heading) + (now.Position.Y - was.Position.Y) * Math.Sin(now.Heading), spec.Length), now.Arm, now.Wear, now.Loose + 16 * (int)MathF.Round(ajar * 15)));
            batch.Count++;
            for (var door = 0; open != 0 && !coarse && door < swings.Length; door++)
            {
                if ((open >> door & 1) == 0) continue;
                var state = VehiclePanels.DoorState(wrung, door);
                if (state == PanelState.Off) continue;
                var leaf = LeafFor(spec, door);
                if (leaf.Count == leaf.Mesh.InstanceCount) Grow(leaf.Mesh);
                leaf.Mesh.SetInstanceTransform(leaf.Count, pose * (state == PanelState.Sprung ? DoorShapes.Hung(Models.Doors(spec)[door], swings[door]) : DoorShapes.Swung(Models.Doors(spec)[door], swings[door])));
                leaf.Mesh.SetInstanceCustomData(leaf.Count, multimesh.GetInstanceCustomData(batch.Count - 1));
                leaf.Count++;
            }
            if (distance < PlateDraw.Distance * PlateDraw.Distance && PlateDraw.Carries(spec)) (_plates ??= new(parent)).Add(id, spec, pose, now.Plate);
            if (IdleBusText.Length > 0 && distance < IdleBusSigns.Distance * IdleBusSigns.Distance && BusDisplay.Is(now.Model)) (_idle ??= new(parent, IdleBusText)).Add(now.Model, pose);
            if (spec.Id == "barrel" && distance < PlateDraw.Distance * PlateDraw.Distance) (_quirks ??= new(parent)).Add(id, pose);
            // two wheelers carry their rider, everything else has its people on chairs (and a quad on its saddle)
            if (!spec.TwoWheeled)
                _crew.Draw(Riders, _insides, id, spec, pose, (float)heading, distance, now.Speed, now.Crewed, (now.Lights & VehicleLights.Wrecked) != 0, now.Aboard, now.DriverOut, now.Who);
            else if (people)
            {
                Riders!.Ride(id, now.Model, at, (float)heading, turned, now.Who, nose: nose);
                // a second player on the buddy seat
                if (now.Aboard is { Length: > 1 } && now.Aboard[1] is { } behind)
                {
                    var seat = Gde.Traffic.Occupants.Places(spec)[1];
                    var hips = pose * new Vector3(0, (float)seat.Hip - 0.1f - Characters.RideSeats.HipOf(Characters.RideSeats.Pillion) * Characters.RideSeats.CabScale, (float)seat.Along);
                    Riders.Ride(1L << 55 | id, now.Model, hips, (float)heading, 0, new RiderWho(0, behind.Value), Characters.RideSeats.Pillion, nose);
                }
            }
            // the load follows from the number the trailer has everywhere, so it needs no state of its own
            if (distance <= far && Cargos.Open(now.Model) && Cargos.Of(now.Model, id) is var cargo && cargo != Cargo.Empty)
            {
                var load = LoadFor(spec, cargo);
                if (load.Count == load.Mesh.InstanceCount) Grow(load.Mesh);
                load.Mesh.SetInstanceTransform(load.Count, multimesh.GetInstanceTransform(batch.Count - 1));
                load.Mesh.SetInstanceCustomData(load.Count, multimesh.GetInstanceCustomData(batch.Count - 1));
                load.Count++;
            }
            if (now.Look is { Length: > 0 } dressed && distance <= far)
            {
                var extra = LookFor(spec, dressed);
                if (extra.Count == extra.Mesh.InstanceCount) Grow(extra.Mesh);
                extra.Mesh.SetInstanceTransform(extra.Count, multimesh.GetInstanceTransform(batch.Count - 1));
                extra.Mesh.SetInstanceCustomData(extra.Count, multimesh.GetInstanceCustomData(batch.Count - 1));
                extra.Count++;
            }
            if (now.Kit == TuningParts.None || distance > far) continue;
            var kit = KitFor(spec, now.Kit);
            if (kit.Count == kit.Mesh.InstanceCount) Grow(kit.Mesh);
            kit.Mesh.SetInstanceTransform(kit.Count, multimesh.GetInstanceTransform(batch.Count - 1));
            kit.Mesh.SetInstanceCustomData(kit.Count, multimesh.GetInstanceCustomData(batch.Count - 1));
            kit.Count++;
        }
        _airliners?.End();
        _insides.End();
        _plates?.End();
        _idle?.End();
        (_spin, _spinNext) = (_spinNext, _spin);
        (_drawnAt, _drawnNext) = (_drawnNext, _drawnAt);
        (_ajar, _ajarNext) = (_ajarNext, _ajar);
        foreach (var batch in _batches.Values) batch.Mesh.VisibleInstanceCount = batch.Count;
        foreach (var batch in _kits.Values) batch.Mesh.VisibleInstanceCount = batch.Count;
        foreach (var batch in _looks.Values) batch.Mesh.VisibleInstanceCount = batch.Count;
        foreach (var batch in _loads.Values) batch.Mesh.VisibleInstanceCount = batch.Count;
        foreach (var batch in _opened.Values) batch.Mesh.VisibleInstanceCount = batch.Count;
        foreach (var batch in _leaves.Values) batch.Mesh.VisibleInstanceCount = batch.Count;
    }

    // resizing a multimesh empties it, so the drawn instances are carried over
    private static void Grow(MultiMesh mesh)
    {
        var held = mesh.Buffer;
        mesh.InstanceCount *= 2;
        if (InstanceBuffer.Doubled(held) is { } buffer) mesh.Buffer = buffer;
        Instancing.Whiten(mesh, mesh.InstanceCount / 2);
    }

    private Batch BatchFor(VehicleSpec spec, bool rider, VehicleLod lod)
    {
        if (_batches.TryGetValue((spec.Id, rider, lod), out var batch)) return batch;
        return _batches[(spec.Id, rider, lod)] = Add(Models.Mesh(spec, lod, rider), lod == VehicleLod.Near);
    }

    private Batch? OpenedFor(VehicleSpec spec, int open)
    {
        if (_opened.TryGetValue((spec.Id, open), out var batch)) return batch;
        // a film cuts to the open door: there it is made at once
        var mesh = Filming ? Models.Opened(spec, open) : Models.OpenedWhenReady(spec, open);
        return mesh is null ? null : _opened[(spec.Id, open)] = Add(mesh, true);
    }

    private Batch LeafFor(VehicleSpec spec, int door) =>
        _leaves.TryGetValue((spec.Id, door), out var batch) ? batch : _leaves[(spec.Id, door)] = Add(Models.Leaf(spec, door), true);

    private Batch KitFor(VehicleSpec spec, TuningParts parts) =>
        _kits.TryGetValue((spec.Id, parts), out var batch) ? batch : _kits[(spec.Id, parts)] = Add(Models.Kit(spec, parts), true);

    private Batch LookFor(VehicleSpec spec, string look) =>
        _looks.TryGetValue((spec.Id, look), out var batch) ? batch : _looks[(spec.Id, look)] = Add(Models.Look(spec, look), false);

    private Batch LoadFor(VehicleSpec spec, Cargo cargo) =>
        _loads.TryGetValue((spec.Id, cargo), out var batch) ? batch : _loads[(spec.Id, cargo)] = Add(Models.Load(spec, cargo), false);

    private Batch Add(Mesh shape, bool shadow)
    {
        var mesh = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D,
            UseCustomData = true, UseColors = Instancing.Colours,
            Mesh = shape,
            InstanceCount = 8,
            VisibleInstanceCount = 0,
        };
        Instancing.Whiten(mesh);
        parent.AddChild(new MultiMeshInstance3D
        {
            Multimesh = mesh,
            CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000)),
            CastShadow = shadow ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off,
        });
        return new Batch { Mesh = mesh };
    }
}
