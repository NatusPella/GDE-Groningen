using Gde.Combat;
using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.VehicleModels;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Combat;

/// <summary>
/// What a knocked-over cyclist looks like: the figure that sat on the bicycle flies, lands and lies as long as the injury says
/// (<see cref="CharacterRenderer.Throw"/>), the bicycle on its side, and blood when whoever plays here has gore on.
/// </summary>
public partial class CyclistView : Node3D
{
    private const int Most = 8;

    private sealed class Fall
    {
        public required long Cyclist;
        public required Node3D Root;
        public required MeshInstance3D? Pool;

        public WorldPos Origin;
        public float Ground;
        public double Age, Lie, Bleeding;
    }

    private readonly List<Fall> _falls = [];
    private CombatEffects _effects = null!;
    private VehicleCatalog _catalog = null!;
    private Func<WorldPos, double> _ground = null!;
    private StandardMaterial3D _blood = null!;
    private CharacterRenderer _people = null!;

    public static CyclistView Create(VehicleCatalog catalog, Func<WorldPos, double> ground, CharacterRenderer people) =>
        new() { _catalog = catalog, _ground = ground, _people = people };

    public override void _Ready()
    {
        AddChild(_effects = new CombatEffects());
        _blood = new StandardMaterial3D { AlbedoColor = new Color(0.42f, 0.02f, 0.02f), Roughness = 0.85f };
    }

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
        var injury = CombatMath.Rider(down.BikeSpeed, down.Closing, down.Melee, gore);
        if (_falls.Count >= Most) Drop(0);
        var fall = Build(down, injury);
        var away = new Vector3((float)Math.Cos(down.Direction), 0, (float)Math.Sin(down.Direction));
        _falls.Add(fall);
        var where = down.Where with { Height = fall.Ground };
        _people.Throw(down.Cyclist, where, down.Heading, down.BikeSpeed, down.Variant, away.X, away.Z);
        if (injury.Blood > 0) _effects.BodyHit(where with { Height = fall.Ground + 0.3 }, away.X, away.Z, true, injury.Tier == RiderTier.Dead);
        Place(fall, originX, originY);
    }

    private Fall Build(CyclistDown down, RiderInjury injury)
    {
        var root = new Node3D();
        AddChild(root);
        MeshInstance3D? pool = null;
        if (injury.Blood > 0)
            root.AddChild(pool = new MeshInstance3D
            {
                Mesh = new CylinderMesh { TopRadius = 1, BottomRadius = 1, Height = 0.02f, RadialSegments = 18, Rings = 1 },
                MaterialOverride = _blood, Visible = false,
            });
        // a dropped bicycle is a real one of the world, which draws itself
        if (!down.Dropped)
        {
            var (model, paint) = Models.Traffic(true, down.Variant);
            var bike = new MeshInstance3D { Mesh = Models.Mesh(_catalog[model]) };
            root.AddChild(bike);
            Models.Apply(bike, paint, VehicleLights.Off);
            // on its side, a little further on
            bike.Basis = new Basis(Vector3.Up, (float)(Math.PI / 2 - down.Heading)) * new Basis(Vector3.Back, 1.45f);
            bike.Position = new Vector3((float)Math.Cos(down.Heading), 0, (float)Math.Sin(down.Heading)) * (float)Math.Min(3, down.BikeSpeed * 0.3) + Vector3.Up * 0.12f;
        }
        var dead = injury.Tier == RiderTier.Dead;
        return new Fall
        {
            Cyclist = down.Cyclist, Root = root, Pool = pool, Origin = down.Where, Ground = (float)_ground(down.Where),
            Lie = dead ? 30 : injury.LieSeconds + 4, Bleeding = injury.Blood,
        };
    }

    public void Advance(double delta, double originX, double originY)
    {
        _effects.Advance(delta, originX, originY);
        for (var f = _falls.Count - 1; f >= 0; f--)
        {
            var fall = _falls[f];
            fall.Age += delta;
            if (fall.Age > fall.Lie) Drop(f);
            else Place(fall, originX, originY);
        }
    }

    private void Place(Fall fall, double originX, double originY)
    {
        fall.Root.Position = new Vector3((float)(fall.Origin.X - originX), fall.Ground, (float)(fall.Origin.Y - originY));
        if (fall.Pool is not { } pool) return;
        // a pool grows under the chest once the body lies
        var grown = (float)Math.Min(1, Math.Max(0, fall.Age - 0.8) / 2.5);
        pool.Visible = grown > 0;
        var chest = _people.ChestOf(fall.Cyclist);
        pool.Position = new Vector3((float)(chest.X - fall.Origin.X), 0.02f, (float)(chest.Y - fall.Origin.Y));
        pool.Scale = Vector3.One * (float)(0.25 + 0.35 * fall.Bleeding) * grown;
    }

    private void Drop(int index)
    {
        _people.PickUp(_falls[index].Cyclist);
        _falls[index].Root.QueueFree();
        _falls.RemoveAt(index);
    }
}
