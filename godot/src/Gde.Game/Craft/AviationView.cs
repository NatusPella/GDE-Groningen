using Gde.Aviation;
using Gde.Core;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Craft;

/// <summary>Lights and smoke of every aircraft nearby, and the line and rings to the own goal in the air.</summary>
public partial class AviationView : Node3D
{
    private const double DrawReach = 2500, CruiseHeight = 120;
    private const int Rings = 5;

    // anchors of game/js/aircraftlights.js: along the nose, height, side (right positive)
    private readonly record struct Lamp(Vector3 Plane, Vector3? Heli, Color Colour, float Size, float Far);

    private static readonly Lamp[] Lamps =
    [
        new(new(0.5f, 2.62f, -5.36f), new(0.35f, 1.25f, -1f), new Color(1f, 0.14f, 0.09f), 0.45f, 0.8f),
        new(new(0.5f, 2.62f, 5.36f), new(0.35f, 1.25f, 1f), new Color(0.16f, 1f, 0.42f), 0.45f, 0.8f),
        new(new(-3.7f, 2.45f, 0), new(-4.75f, 2.05f, 0), new Color(1f, 0.96f, 0.88f), 0.4f, 0.7f),
        new(new(0.3f, 2.64f, -5.34f), null, Colors.White, 0.9f, 1.6f),
        new(new(0.3f, 2.64f, 5.34f), null, Colors.White, 0.9f, 1.6f),
        new(new(-3.25f, 3.12f, 0), new(-4.4f, 2.3f, 0), new Color(1f, 0.11f, 0.06f), 0.8f, 1.3f),
        new(new(1.3f, 2.45f, -1.6f), new(1.75f, 0.55f, 0), new Color(1f, 0.95f, 0.84f), 1.3f, 1.2f),
        new(new(3.45f, 0.95f, 0), null, new Color(1f, 0.91f, 0.75f), 0.8f, 0.8f),
    ];

    private sealed class Rigging
    {
        public required Node3D Root;
        public readonly MeshInstance3D[] Lamps = new MeshInstance3D[AviationView.Lamps.Length];
        public CpuParticles3D? Smoke;
        public Gde.Game.Effects.FireFx? Flame;
        public Dictionary<AirZone, MeshInstance3D>? Scars;
        public bool Used;
    }

    private static readonly SphereMesh Ball = new() { Radius = 0.5f, Height = 1, RadialSegments = 8, Rings = 4 };
    private static readonly StandardMaterial3D[] Glows = [.. Lamps.Select(l => Glow(l.Colour))];
    private static readonly StandardMaterial3D RingGlow = Glow(new Color(0.45f, 0.85f, 1f, 0.6f)), LineGlow = Glow(new Color(0.45f, 0.85f, 1f, 0.45f));

    private readonly Dictionary<EntityId, Rigging> _sets = [];
    private readonly MeshInstance3D[] _rings = new MeshInstance3D[Rings];
    private MeshInstance3D _line = null!;
    // a beam from the ground to each ring, so its height is readable (game/js/altmarker.js)
    private readonly MeshInstance3D[] _beams = new MeshInstance3D[Rings];
    // green within reach of the height, yellow nearly, red far off
    private static readonly StandardMaterial3D Good = Glow(new Color(0.36f, 1f, 0.48f, 0.7f)), Nearly = Glow(new Color(1f, 0.82f, 0.24f, 0.7f)),
        Far = Glow(new Color(1f, 0.35f, 0.29f, 0.7f));
    private const double HeightTolerance = 8, NearlyExtra = 12, RingRadius = 7.4;
    private double _time;

    private static StandardMaterial3D Glow(Color colour) => new()
    {
        AlbedoColor = colour, Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
        CullMode = BaseMaterial3D.CullModeEnum.Disabled, DisableFog = true,
    };

    public override void _Ready()
    {
        var torus = new TorusMesh { InnerRadius = 6.6f, OuterRadius = 7.4f };
        for (var i = 0; i < Rings; i++) AddChild(_rings[i] = new MeshInstance3D { Mesh = torus, MaterialOverride = RingGlow, Visible = false });
        var post = new BoxMesh { Size = Vector3.One };
        for (var i = 0; i < Rings; i++) AddChild(_beams[i] = new MeshInstance3D { Mesh = post, MaterialOverride = RingGlow, Visible = false });
        AddChild(_line = new MeshInstance3D { Mesh = new BoxMesh { Size = Vector3.One }, MaterialOverride = LineGlow, Visible = false });
    }

    public override void _Process(double delta) => _time += delta;

    public void Sync(CraftModule craft, Vehicle? flown, WorldPos? goal, FlightDutyLeg? leg, double night, double originX, double originY)
    {
        Vector3 At(double x, double y, double z) => new((float)(x - originX), (float)z, (float)(y - originY));

        Guide(craft, flown, goal, leg, At);
        var camera = GetViewport().GetCamera3D();
        foreach (var set in _sets.Values) set.Used = false;
        var all = craft.Vehicles.Vehicles;
        for (var i = 0; i < all.Count; i++)
        {
            var v = all[i];
            var heli = v.Spec.Family == VehicleFamily.Helicopter;
            if ((!heli && v.Spec.Family != VehicleFamily.Plane) || Math.Abs(v.X - originX) > DrawReach || Math.Abs(v.Y - originY) > DrawReach
                || !craft.World.Ready(v.X, v.Y)) continue;
            if (!_sets.TryGetValue(v.Id, out var set)) _sets[v.Id] = set = Build();
            set.Used = true;
            var input = craft.Aviation.LightsOf(v, night);
            var on = AircraftLights.State(input);
            var level = AircraftLights.Level(night);
            var phase = _time + v.Id.Value * 0.37;
            double strobe = on.Strobe ? AircraftLights.Strobe(phase) : 0, beacon = on.Strobe ? AircraftLights.Beacon(phase) : 0;
            var forward = new Vector3((float)Math.Cos(v.Heading), 0, (float)Math.Sin(v.Heading));
            var right = new Vector3(-forward.Z, 0, forward.X);
            var up = Vector3.Up;
            (forward, up) = (forward * (float)Math.Cos(v.Pitch) + up * (float)Math.Sin(v.Pitch), up * (float)Math.Cos(v.Pitch) - forward * (float)Math.Sin(v.Pitch));
            (right, up) = (right * (float)Math.Cos(v.Roll) - up * (float)Math.Sin(v.Roll), up * (float)Math.Cos(v.Roll) + right * (float)Math.Sin(v.Roll));
            var origin = At(v.X, v.Y, v.Z);
            Vector3 World(Vector3 local) => origin + forward * local.X + up * local.Y + right * local.Z;

            for (var k = 0; k < Lamps.Length; k++)
            {
                var lamp = Lamps[k];
                var strength = level * k switch
                {
                    0 => on.TipLeft ? 1 : 0,
                    1 => on.TipRight ? 1 : 0,
                    2 => on.Nav ? 1 : 0,
                    3 => on.TipLeft ? strobe : 0,
                    4 => on.TipRight ? strobe : 0,
                    5 => beacon,
                    6 => on.Landing ? 1 : 0,
                    _ => on.Taxi ? 0.55 : 0,
                };
                var node = set.Lamps[k];
                var local = heli ? lamp.Heli : lamp.Plane;
                node.Visible = strength > 0.02 && local is not null;
                if (!node.Visible) continue;
                var at = World(local!.Value);
                // far away a lamp keeps a smallest size on screen
                var size = Math.Max(lamp.Size, 0.004f * lamp.Far * (camera?.Position.DistanceTo(at) ?? 0));
                node.Position = at;
                node.Scale = Vector3.One * (float)(size * strength);
            }

            var zones = craft.Aviation.ZonesOf(v.Id);
            Scars(set, zones, heli, World, forward, up, right);
            var smoking = zones is not null && !input.Wrecked && zones.Smoking(v.Health, v.Disabled);
            var burning = smoking && zones!.Burning(v.Health, v.Disabled);
            if (smoking && set.Smoke is null) AddFire(set);
            if (set.Smoke is null) continue;
            set.Smoke.Emitting = smoking;
            if (!smoking)
            {
                set.Flame!.Visible = false;
                continue;
            }
            var anchor = AirZones.Anchor(zones!.Worst, heli);
            var source = World(new Vector3((float)anchor.X, (float)anchor.Height, (float)anchor.Side));
            set.Smoke.Position = set.Flame!.Position = source;
            set.Flame.Burn(burning ? 1 : 0, 2.2f, Vector3.Zero, GetProcessDeltaTime());
        }
        foreach (var (id, set) in _sets)
        {
            if (set.Used) continue;
            set.Root.QueueFree();
            _sets.Remove(id);
        }
    }

    private static readonly BoxMesh Plate = new() { Size = Vector3.One };
    private static readonly StandardMaterial3D Scorched = new() { AlbedoColor = new Color(0.12f, 0.1f, 0.09f), Roughness = 1 };

    // what shows of the damage from outside (aircraftfx3d.js): a scorched plate on a zone in the red, and a part that
    // hangs down and sways where it has broken off
    private void Scars(Rigging set, AirZones? zones, bool heli, Func<Vector3, Vector3> world, Vector3 forward, Vector3 up, Vector3 right)
    {
        if (zones is null || (set.Scars is null && !zones.Any)) return;
        set.Scars ??= [];
        foreach (var zone in zones.Zones)
        {
            var state = AirZones.StateOf(zones[zone]);
            var shown = state is ZoneState.Red or ZoneState.Gone;
            if (!set.Scars.TryGetValue(zone, out var scar))
            {
                if (!shown) continue;
                set.Scars[zone] = scar = new MeshInstance3D { Mesh = Plate, MaterialOverride = Scorched };
                set.Root.AddChild(scar);
            }
            scar.Visible = shown;
            if (!shown) continue;
            var (x, height, side) = AirZones.Anchor(zone, heli);
            var gone = state == ZoneState.Gone;
            var hang = gone ? (float)(1.1 + 0.15 * Math.Sin(_time * 7 + (int)zone)) : 0.12f;
            var basis = new Basis(forward, up, right) * new Basis(Vector3.Right, side < 0 ? -hang : hang);
            var size = gone ? new Vector3(1.4f, 0.14f, 2.2f) : new Vector3(0.9f, 0.1f, 0.9f);
            var at = world(new Vector3((float)x, (float)(height - (gone ? 0.6 : 0)), (float)side));
            scar.Transform = new Transform3D(basis * Basis.FromScale(size), at);
        }
    }

    private (long Cell, double Height) _cruise;

    // the usual height, higher where buildings along the next piece of the route ask for it; looked at once per 100 m flown
    private double SafeCruise(CraftModule craft, Vehicle flown, WorldPos goal)
    {
        var cell = (long)Math.Floor(flown.X / 100) * 100_000 + (long)Math.Floor(flown.Y / 100) + (long)goal.X * 7_919;
        if (cell != _cruise.Cell)
            _cruise = (cell, Math.Max(CruiseHeight, AirProfile.Safe(craft.World, flown.X, flown.Y, goal.X, goal.Y, 0, 1500,
                flown.Spec.Family == VehicleFamily.Plane)));
        return _cruise.Height;
    }

    private Rigging Build()
    {
        var set = new Rigging { Root = new Node3D() };
        AddChild(set.Root);
        for (var k = 0; k < Lamps.Length; k++)
            set.Root.AddChild(set.Lamps[k] = new MeshInstance3D { Mesh = Ball, MaterialOverride = Glows[k], Visible = false });
        return set;
    }

    private static void AddFire(Rigging set)
    {
        var dark = Glow(new Color(0.16f, 0.15f, 0.14f, 0.5f));
        set.Smoke = new CpuParticles3D
        {
            Mesh = new SphereMesh { Radius = 0.45f, Height = 0.9f, RadialSegments = 6, Rings = 3, Material = dark },
            Amount = 24, Lifetime = 2.2, LocalCoords = false, Direction = Vector3.Up, Spread = 20, InitialVelocityMin = 1,
            InitialVelocityMax = 2.5f, Gravity = new Vector3(0, 1, 0), ScaleAmountMin = 0.6f, ScaleAmountMax = 1.8f,
        };
        // the smoke is the trail above; this is only the flame
        set.Flame = new Gde.Game.Effects.FireFx(false);
        set.Root.AddChild(set.Smoke);
        set.Root.AddChild(set.Flame);
    }

    private void Guide(CraftModule craft, Vehicle? flown, WorldPos? goal, FlightDutyLeg? leg, Func<double, double, double, Vector3> at)
    {
        Span<RingSample> found = stackalloc RingSample[Rings];
        var n = 0;
        if (flown is not null && goal is { } to)
        {
            n = AirGuide.Rings(flown.X, flown.Y, to.X, to.Y, found);
            var height = leg is { Height: > 0 } ? leg.Height : SafeCruise(craft, flown, to);
            double dx = to.X - flown.X, dy = to.Y - flown.Y, distance = Math.Sqrt(dx * dx + dy * dy);
            var share = distance > 1 ? Math.Min(distance, AirGuide.LineAhead) / distance : 0;
            var from = at(flown.X, flown.Y, flown.Z - 4);
            var end = at(flown.X + dx * share, flown.Y + dy * share, flown.Z - 4 + (height - flown.Z + 4) * share);
            var span = end - from;
            _line.Visible = span.Length() > 20;
            if (_line.Visible)
            {
                var basis = Basis.LookingAt(span.Normalized(), Vector3.Up);
                _line.Transform = new Transform3D(basis * Basis.FromScale(new Vector3(0.5f, 0.15f, span.Length())), from + span / 2);
            }
            for (var i = 0; i < n; i++)
            {
                var ring = found[i];
                // the ring faces along the route
                _rings[i].Transform = new Transform3D(new Basis(Vector3.Up, (float)Math.Atan2(ring.DirX, ring.DirY)) * new Basis(Vector3.Right, Mathf.Pi / 2),
                    at(ring.X, ring.Y, height));
                var off = Math.Abs(height - flown.Z);
                _rings[i].MaterialOverride = off <= HeightTolerance ? Good : off <= HeightTolerance * 2 + NearlyExtra ? Nearly : Far;
                var tall = (float)Math.Max(0, height - RingRadius);
                _beams[i].Transform = new Transform3D(Basis.FromScale(new Vector3(0.45f, tall, 0.45f)), at(ring.X, ring.Y, tall / 2));
            }
        }
        else _line.Visible = false;
        for (var i = 0; i < Rings; i++) _rings[i].Visible = _beams[i].Visible = i < n;
    }
}
