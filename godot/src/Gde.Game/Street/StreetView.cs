using Gde.Core;
using Gde.Game.Characters;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Street;

/// <summary>What the street shows besides the vehicles: the driver walking off after a car is taken, and smoke.</summary>
public sealed partial class StreetView(GameSession session) : Node3D
{
    private const long Leavers = 1L << 43;
    private const double Protest = 1.6, Gone = 9, Walk = 1.5, SmokeReach = 150;
    private const int Smokes = 4;

    private readonly List<(WorldPos At, double Heading, int Seed, long Since, long Id)> _leaving = [];
    private readonly CpuParticles3D[] _smoke = new CpuParticles3D[Smokes];
    private long _next;

    /// <summary>The steps of the world: a guest follows those of the host.</summary>
    public Func<long> Time { get; set; } = () => session.Simulation.TickCount;

    public override void _Ready()
    {
        var puff = new SphereMesh
        {
            Radius = 0.22f, Height = 0.44f, RadialSegments = 7, Rings = 3,
            Material = new StandardMaterial3D
            {
                ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
                AlbedoColor = new Color(0.22f, 0.21f, 0.2f, 0.3f),
            },
        };
        for (var i = 0; i < Smokes; i++)
            AddChild(_smoke[i] = new CpuParticles3D
            {
                Mesh = puff, Amount = 24, Lifetime = 2.2, Emitting = false, Direction = Vector3.Up, Spread = 18,
                InitialVelocityMin = 0.8f, InitialVelocityMax = 1.6f, Gravity = new Vector3(0.3f, 0.4f, 0), ScaleAmountMin = 0.6f, ScaleAmountMax = 1.8f,
            });
    }

    /// <summary>A car in the traffic the player stands close enough to and slow enough to take, or null.</summary>
    public long? CarToTake(WorldPos at)
    {
        foreach (var car in session.Traffic.Vehicles)
        {
            double dx = car.Position.X - at.X, dy = car.Position.Y - at.Y;
            if (car.Kind == VehicleKind.Car && car.Speed <= TrafficSystem.TakeSpeed && dx * dx + dy * dy <= TrafficSystem.TakeReach * TrafficSystem.TakeReach)
                return car.Id;
        }
        return null;
    }

    public void Handle(IEvent happened)
    {
        if (happened is not TrafficCarTaken taken) return;
        // out on the driver's side, on the left of the car
        double side = taken.Heading - Math.PI / 2;
        var at = new WorldPos(taken.Where.X + Math.Cos(side) * 1.8, taken.Where.Y + Math.Sin(side) * 1.8, taken.Where.Height);
        _leaving.Add((at, side, taken.Variant, Time(), Leavers + _next++));
    }

    /// <summary>The drivers on their way, for this tick: first they shake a fist at the car, then they walk off.</summary>
    public void FillActors(CharacterRenderer people)
    {
        for (var i = _leaving.Count - 1; i >= 0; i--)
        {
            var (at, heading, seed, since, id) = _leaving[i];
            var age = (Time() - since) * Simulation.TickSeconds;
            if (age is > Gone or < 0) { _leaving.RemoveAt(i); continue; }
            var gone = Math.Max(0, age - Protest) * Walk;
            var x = at.X + Math.Cos(heading) * gone;
            var y = at.Y + Math.Sin(heading) * gone;
            var height = at.Height != 0 ? at.Height : session.World.Terrain!.TerrainHeight(x, y);
            var walking = age > Protest;
            people.Set(id, new WorldPos(x, y, height), walking ? heading : heading + Math.PI, walking ? Walk : 0, seed,
                action: walking ? CharacterAction.Move : CharacterAction.Wave);
        }
    }

    /// <summary>Smoke from the vehicles that are about to burn out near the player.</summary>
    public void UpdateFrame(double originX, double originY, double focusX, double focusY)
    {
        var used = 0;
        var vehicles = session.Vehicles.Vehicles;
        for (var i = 0; i < vehicles.Count && used < Smokes; i++)
        {
            var v = vehicles[i];
            if (!(v.Disabled || v.Health < 25 && !v.Wrecked) || Math.Abs(v.X - focusX) > SmokeReach || Math.Abs(v.Y - focusY) > SmokeReach) continue;
            var nose = v.Spec.Length * 0.35;
            _smoke[used].Position = new Vector3((float)(v.X + Math.Cos(v.Heading) * nose - originX), (float)v.Z + 0.9f,
                (float)(v.Y + Math.Sin(v.Heading) * nose - originY));
            _smoke[used].Emitting = true;
            used++;
        }
        for (; used < Smokes; used++) _smoke[used].Emitting = false;
    }
}
