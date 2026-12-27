using Gde.Combat;
using Gde.Core;
using Gde.Game.VehicleModels;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Combat;

/// <summary>
/// What a knocked-over cyclist looks like: a ragdoll of a made-up adult that flies, lands and lies as long as the injury says,
/// the bicycle on its side, and blood when whoever plays here has gore on.
/// </summary>
public partial class CyclistView : Node3D
{
    private const int Most = 8;
    private const float Gravity = 9.8f, Step = 1f / 60;

    // head, chest, hips, hands, knees, feet; then what joins them: from, to, how thick
    private static readonly Vector3[] Rest =
    [
        new(0, 1.65f, 0), new(0, 1.35f, 0), new(0, 0.95f, 0), new(-0.45f, 1.0f, 0), new(0.45f, 1.0f, 0),
        new(-0.13f, 0.5f, 0), new(0.13f, 0.5f, 0), new(-0.15f, 0.06f, 0), new(0.15f, 0.06f, 0),
    ];
    private static readonly (int A, int B, float Thick, int Part)[] Bones =
    [
        (1, 2, 0.34f, 0), (1, 3, 0.11f, 0), (1, 4, 0.11f, 0), (2, 5, 0.15f, 1), (2, 6, 0.15f, 1), (5, 7, 0.12f, 1), (6, 8, 0.12f, 1),
    ];
    // braces that are not drawn keep the body from folding flat
    private static readonly (int A, int B)[] Braces = [(0, 2), (5, 6), (7, 8), (3, 4)];

    private sealed class Fall
    {
        public required Node3D Root, Head;
        public required MeshInstance3D[] Limbs;
        public required MeshInstance3D? Pool;
        public required MeshInstance3D Bike;
        public readonly Vector3[] At = new Vector3[9], Was = new Vector3[9];
        public WorldPos Origin;
        public float Ground;
        public double Age, Lie, Bleeding;
    }

    private readonly List<Fall> _falls = [];
    private CombatEffects _effects = null!;
    private VehicleCatalog _catalog = null!;
    private Func<WorldPos, double> _ground = null!;
    private StandardMaterial3D _skin = null!, _blood = null!;
    private StandardMaterial3D[] _shirts = null!, _trousers = null!;
    private double _carry;

    public static CyclistView Create(VehicleCatalog catalog, Func<WorldPos, double> ground) => new() { _catalog = catalog, _ground = ground };

    public override void _Ready()
    {
        AddChild(_effects = new CombatEffects());
        _skin = Paint(new Color("c99a78"));
        _blood = Paint(new Color(0.42f, 0.02f, 0.02f));
        _shirts = [Paint(new Color("2e6f9e")), Paint(new Color("b8462f")), Paint(new Color("e0b63a")), Paint(new Color("3f7d4f")), Paint(new Color("6d5a8c"))];
        _trousers = [Paint(new Color("2b3a55")), Paint(new Color("3a3a3c")), Paint(new Color("6b5a44"))];
    }

    private static StandardMaterial3D Paint(Color color) => new() { AlbedoColor = color, Roughness = 0.85f };

    /// <summary>Takes away the blood of those who already lie there.</summary>
    public void ClearBlood()
    {
        _effects.ClearBlood();
        foreach (var fall in _falls)
        {
            fall.Pool?.QueueFree();
            fall.Pool = null;
        }
    }

    /// <param name="gore">The setting of whoever looks: without it the fall is the same, without blood.</param>
    public void Handle(CyclistDown down, bool gore, double originX, double originY)
    {
        var injury = CombatMath.Rider(down.BikeSpeed, down.Closing, down.Melee, gore, false);
        if (_falls.Count >= Most) Drop(0);
        var fall = Build(down, injury);
        var spin = (float)(-down.Heading + Math.PI / 2);
        var turn = new Basis(Vector3.Up, spin);
        var thrown = (float)Math.Min(8, 1 + down.Closing * 0.45);
        var away = new Vector3((float)Math.Cos(down.Direction), 0, (float)Math.Sin(down.Direction));
        var ridden = new Vector3((float)Math.Cos(down.Heading), 0, (float)Math.Sin(down.Heading)) * (float)down.BikeSpeed * 0.5f;
        for (var i = 0; i < Rest.Length; i++)
        {
            fall.At[i] = turn * Rest[i];
            // the top goes faster than the feet, so the body tumbles
            var velocity = away * thrown * (0.55f + Rest[i].Y * 0.35f) + ridden + Vector3.Up * (float)Math.Min(4, down.Closing * 0.25) * (Rest[i].Y > 0.9f ? 1 : 0.4f);
            fall.Was[i] = fall.At[i] - velocity * Step;
        }
        _falls.Add(fall);
        var where = down.Where with { Height = fall.Ground };
        if (injury.Blood > 0) _effects.BodyHit(where with { Height = fall.Ground + 0.3 }, away.X, away.Z, true, injury.Tier == RiderTier.Dead);
        Place(fall, originX, originY);
    }

    private Fall Build(CyclistDown down, RiderInjury injury)
    {
        var root = new Node3D();
        AddChild(root);
        var pick = down.Variant & 0x7fffffff;
        var limbs = new MeshInstance3D[Bones.Length];
        for (var i = 0; i < Bones.Length; i++)
        {
            var (_, _, thick, part) = Bones[i];
            var material = part == 0 ? _shirts[pick % _shirts.Length] : _trousers[pick % _trousers.Length];
            root.AddChild(limbs[i] = new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(thick, 1, thick * (i == 0 ? 0.65f : 1)) }, MaterialOverride = material });
        }
        var head = new MeshInstance3D { Mesh = new SphereMesh { Radius = 0.14f, Height = 0.28f, RadialSegments = 10, Rings = 6 }, MaterialOverride = _skin };
        root.AddChild(head);
        MeshInstance3D? pool = null;
        if (injury.Blood > 0)
            root.AddChild(pool = new MeshInstance3D
            {
                Mesh = new CylinderMesh { TopRadius = 1, BottomRadius = 1, Height = 0.02f, RadialSegments = 18, Rings = 1 },
                MaterialOverride = _blood, Visible = false,
            });
        var (model, paint) = Models.Traffic(true, down.Variant);
        var bike = new MeshInstance3D { Mesh = Models.Mesh(_catalog[model]) };
        root.AddChild(bike);
        Models.Apply(bike, paint, VehicleLights.Off);
        // on its side, a little further on
        bike.Basis = new Basis(Vector3.Up, (float)(Math.PI / 2 - down.Heading)) * new Basis(Vector3.Back, 1.45f);
        bike.Position = new Vector3((float)Math.Cos(down.Heading), 0, (float)Math.Sin(down.Heading)) * (float)Math.Min(3, down.BikeSpeed * 0.3) + Vector3.Up * 0.12f;
        var dead = injury.Tier == RiderTier.Dead;
        return new Fall
        {
            Root = root, Head = head, Limbs = limbs, Pool = pool, Bike = bike, Origin = down.Where, Ground = (float)_ground(down.Where),
            Lie = dead ? 30 : injury.LieSeconds + 4, Bleeding = injury.Blood,
        };
    }

    public void Advance(double delta, double originX, double originY)
    {
        _effects.Advance(delta, originX, originY);
        _carry = Math.Min(_carry + delta, 0.1);
        var steps = (int)(_carry / Step);
        _carry -= steps * Step;
        for (var f = _falls.Count - 1; f >= 0; f--)
        {
            var fall = _falls[f];
            fall.Age += delta;
            if (fall.Age > fall.Lie)
            {
                Drop(f);
                continue;
            }
            // after a few seconds the body is still: nothing left to work out
            if (fall.Age < 4)
                for (var s = 0; s < steps; s++) Simulate(fall);
            Place(fall, originX, originY);
        }
    }

    private static void Simulate(Fall fall)
    {
        for (var i = 0; i < fall.At.Length; i++)
        {
            var at = fall.At[i];
            var velocity = (at - fall.Was[i]) * 0.995f;
            fall.Was[i] = at;
            at += velocity + Vector3.Down * Gravity * Step * Step;
            if (at.Y < 0.08f)
            {
                at.Y = 0.08f;
                // sliding over the road
                fall.Was[i] = fall.Was[i].Lerp(at, 0.25f);
            }
            fall.At[i] = at;
        }
        for (var pass = 0; pass < 4; pass++)
        {
            foreach (var (a, b, _, _) in Bones) Keep(fall, a, b);
            foreach (var (a, b) in Braces) Keep(fall, a, b);
            Keep(fall, 0, 1);
        }
    }

    private static void Keep(Fall fall, int a, int b)
    {
        var between = fall.At[b] - fall.At[a];
        var length = between.Length();
        if (length < 1e-4f) return;
        var half = between * (0.5f * (1 - Rest[a].DistanceTo(Rest[b]) / length));
        fall.At[a] += half;
        fall.At[b] -= half;
    }

    private void Place(Fall fall, double originX, double originY)
    {
        fall.Root.Position = new Vector3((float)(fall.Origin.X - originX), fall.Ground, (float)(fall.Origin.Y - originY));
        for (var i = 0; i < Bones.Length; i++)
        {
            var (a, b, _, _) = Bones[i];
            var between = fall.At[b] - fall.At[a];
            var length = between.Length();
            if (length < 1e-4f) continue;
            var basis = new Basis(new Quaternion(Vector3.Up, between / length));
            fall.Limbs[i].Transform = new Transform3D(basis.ScaledLocal(new Vector3(1, length, 1)), fall.At[a] + between * 0.5f);
        }
        fall.Head.Position = fall.At[0];
        if (fall.Pool is not { } pool) return;
        // a pool grows under the chest once the body lies
        var grown = (float)Math.Min(1, Math.Max(0, fall.Age - 0.8) / 2.5);
        pool.Visible = grown > 0;
        pool.Position = new Vector3(fall.At[1].X, 0.02f, fall.At[1].Z);
        pool.Scale = Vector3.One * (float)(0.25 + 0.35 * fall.Bleeding) * grown;
    }

    private void Drop(int index)
    {
        _falls[index].Root.QueueFree();
        _falls.RemoveAt(index);
    }
}
