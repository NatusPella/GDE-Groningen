using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// The light vehicles throw on the world: a pool of light on the road for every one within 95 m, real spot lights on
/// the nearest few, blue light round a siren and a search beam under a police helicopter. A broken lamp throws
/// nothing. Which vehicles get a real light changes slowly and by fading, or the road would flash as they pass each
/// other.
/// </summary>
public partial class VehicleLightField : Node3D, IFleetWatcher
{
    private const int MaxDecals = 96, MaxSirens = 4, MaxCandidates = 48;
    private const double Range = 95, SirenRange = 150;
    // whoever holds a light keeps it until another is clearly nearer
    private const float Hold = 0.75f, FadeSpeed = 4;

    private struct Lamp
    {
        public long Id;
        public Vector3 From, Other;
        public float Heading, Rank, Share;
        public bool High;
    }

    private struct Slot
    {
        public Lamp Lamp;
        public float Fade;
        public bool Wanted;
    }

    /// <summary>A fixed number of real lights, shared out over whoever is nearest.</summary>
    private sealed class Pool(int size)
    {
        public readonly Slot[] Slots = new Slot[size];
        private readonly Lamp[] _best = new Lamp[size];
        private int _found;

        public void Clear() => _found = 0;

        public void Offer(Lamp lamp, float distance)
        {
            if (_best.Length == 0) return;
            lamp.Rank = distance;
            foreach (var slot in Slots)
                if (slot.Fade > 0 && slot.Lamp.Id == lamp.Id) lamp.Rank = distance * Hold;
            var i = _found < _best.Length ? _found : _best.Length - 1;
            if (_found == _best.Length && _best[i].Rank <= lamp.Rank) return;
            for (; i > 0 && _best[i - 1].Rank > lamp.Rank; i--) _best[i] = _best[i - 1];
            _best[i] = lamp;
            _found = Math.Min(_found + 1, _best.Length);
        }

        public void Settle(float delta)
        {
            for (var s = 0; s < Slots.Length; s++)
            {
                Slots[s].Wanted = false;
                for (var i = 0; i < _found; i++)
                    if (Slots[s].Fade > 0 && _best[i].Id == Slots[s].Lamp.Id) (Slots[s].Lamp, Slots[s].Wanted) = (_best[i], true);
            }
            for (var i = 0; i < _found; i++)
            {
                if (Holds(_best[i].Id)) continue;
                for (var s = 0; s < Slots.Length; s++)
                {
                    if (Slots[s].Wanted || Slots[s].Fade > 0) continue;
                    (Slots[s].Lamp, Slots[s].Wanted) = (_best[i], true);
                    break;
                }
            }
            for (var s = 0; s < Slots.Length; s++)
                Slots[s].Fade = Math.Clamp(Slots[s].Fade + (Slots[s].Wanted ? delta : -delta) * FadeSpeed, 0, 1);
        }

        private bool Holds(long id)
        {
            foreach (var slot in Slots)
                if ((slot.Wanted || slot.Fade > 0) && slot.Lamp.Id == id) return true;
            return false;
        }
    }

    private MultiMesh _cones = null!, _tails = null!;
    private SpotLight3D[] _spots = [];
    private Pool _heads = new(0);
    private readonly Pool _blue = new(MaxSirens);
    private readonly OmniLight3D[] _sirens = new OmniLight3D[MaxSirens];
    private SpotLight3D _search = null!;
    private int _coneCount, _tailCount, _wanted = 6;
    private double _originX, _originY, _time;
    private float _delta;
    private Vector3 _camera;
    private bool _on, _searching;

    public override void _Ready()
    {
        _cones = Decals(new Color(1f, 0.93f, 0.75f), 0.34f);
        _tails = Decals(new Color(1f, 0.12f, 0.06f), 0.3f);
        for (var i = 0; i < MaxSirens; i++)
            AddChild(_sirens[i] = new OmniLight3D { LightColor = new Color(0.16f, 0.34f, 1f), OmniRange = 24, OmniAttenuation = 1.2f, Visible = false, ShadowEnabled = false });
        AddChild(_search = new SpotLight3D { LightColor = new Color(1f, 0.95f, 0.86f), SpotRange = 90, SpotAngle = 11, LightEnergy = 8, Visible = false, ShadowEnabled = false });
        _search.RotationDegrees = new Vector3(-90, 0, 0);
        SetSpotCount(_wanted);
    }

    private MultiMesh Decals(Color colour, float strength)
    {
        var material = new ShaderMaterial { Shader = GD.Load<Shader>("res://Effects/lightpool.gdshader") };
        material.SetShaderParameter("strength", strength);
        var mesh = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true,
            Mesh = new PlaneMesh { Size = Vector2.One, CenterOffset = new Vector3(0.5f, 0, 0), Material = material },
            InstanceCount = MaxDecals, VisibleInstanceCount = 0,
        };
        for (var i = 0; i < MaxDecals; i++) mesh.SetInstanceColor(i, colour);
        AddChild(new MultiMeshInstance3D
        {
            Multimesh = mesh, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            CustomAabb = new Aabb(new Vector3(-5000, -100, -5000), new Vector3(10000, 1000, 10000)),
        });
        return mesh;
    }

    public void SetSpotCount(int count)
    {
        _wanted = count;
        if (!IsNodeReady()) return;
        foreach (var spot in _spots) spot.QueueFree();
        _spots = new SpotLight3D[_wanted];
        _heads = new Pool(_wanted);
        for (var i = 0; i < _wanted; i++)
            AddChild(_spots[i] = new SpotLight3D
            {
                LightColor = new Color(1, 0.95f, 0.82f), SpotAngle = 32, SpotAttenuation = 0.8f, Visible = false, ShadowEnabled = false,
                DistanceFadeEnabled = true, DistanceFadeBegin = 70, DistanceFadeLength = 25,
            });
    }

    public void Start(double originX, double originY, Vector3 camera, bool headlights, double time)
    {
        _delta = (float)Math.Clamp(time - _time, 0, 0.25);
        (_originX, _originY, _camera, _on, _time) = (originX, originY, camera, headlights, time);
        _coneCount = _tailCount = 0;
        _heads.Clear();
        _blue.Clear();
        _searching = false;
    }

    public void See(long id, VehicleSpec spec, double x, double y, double up, double heading, VehicleLights lights)
    {
        var at = new Vector3((float)(x - _originX), (float)up, (float)(y - _originY));
        var distance = at.DistanceTo(_camera);
        var flies = spec.Flies;
        var broken = Models.Broken(lights);
        var turn = new Basis(Vector3.Up, (float)-heading);
        var forward = turn * Vector3.Right;
        var rightward = turn * Vector3.Back;
        // from the model's own frame (+X left, +Z ahead) to the world
        Vector3 Placed(Vector3 own) => forward * own.Z - rightward * own.X + Vector3.Up * own.Y;
        var layout = Models.Lamps(spec);
        if ((lights & VehicleLights.Siren) != 0 && (broken & LampParts.Beacons) == 0 && distance < SirenRange)
        {
            if (flies && !_searching)
            {
                _searching = true;
                _search.Position = at;
            }
            else if (!flies)
            {
                var one = layout.BeaconA ?? layout.BeaconB ?? new Vector3(0, 2, 0);
                var other = layout.BeaconB ?? one;
                _blue.Offer(new Lamp { Id = id, From = at + Placed(one), Other = at + Placed(other) }, distance);
            }
        }
        if (!_on || flies || (lights & (VehicleLights.Off | VehicleLights.Wrecked)) != 0 || distance > Range) return;
        if (spec.Family is VehicleFamily.Boat) return;
        var high = (lights & VehicleLights.HighBeam) != 0;
        var narrow = spec.Family is VehicleFamily.Bicycle or VehicleFamily.Scooter;
        var left = (broken & LampParts.HeadLeft) == 0;
        var right = (broken & LampParts.HeadRight) == 0;
        // one headlamp left: half the light, from where that one is
        var share = layout.Heads.Length == 0 ? 0 : (left ? 0.5f : 0) + (right ? 0.5f : 0);
        var head = Placed(LampLayout.Whole(layout.Heads, broken, LampParts.HeadLeft, LampParts.HeadRight) ?? Vector3.Zero);
        if (share > 0 && _coneCount < MaxDecals)
        {
            var reach = narrow ? 6f : high ? 26f : 14f;
            var width = narrow ? 2.6f : 7 * (share < 1 ? 0.6f : 1);
            _cones.SetInstanceTransform(_coneCount++, new Transform3D(turn * Basis.FromScale(new Vector3(reach, 1, width)), at + head with { Y = 0.08f }));
        }
        var tailLeft = (broken & (LampParts.TailLeft | LampParts.BrakeLeft)) != (LampParts.TailLeft | LampParts.BrakeLeft);
        var tailRight = (broken & (LampParts.TailRight | LampParts.BrakeRight)) != (LampParts.TailRight | LampParts.BrakeRight);
        if (!narrow && (tailLeft || tailRight) && layout.Tails.Length > 0 && _tailCount < MaxDecals)
        {
            var braking = (lights & VehicleLights.Braking) != 0
                && (broken & (LampParts.BrakeLeft | LampParts.BrakeRight)) != (LampParts.BrakeLeft | LampParts.BrakeRight);
            var back = new Basis(Vector3.Up, (float)(Math.PI - heading));
            var wide = tailLeft && tailRight ? 3.4f : 2.0f;
            _tails.SetInstanceTransform(_tailCount++, new Transform3D(back * Basis.FromScale(new Vector3(braking ? 6 : 3.5f, 1, wide)), at + Placed(LampLayout.Whole(layout.Tails, broken, LampParts.TailLeft | LampParts.BrakeLeft, LampParts.TailRight | LampParts.BrakeRight) ?? Vector3.Zero) with { Y = 0.07f }));
        }
        if (narrow || share <= 0) return;
        _heads.Offer(new Lamp { Id = id, From = at + head + forward * 0.05f, Heading = (float)heading, High = high, Share = share }, distance);
    }

    public void Finish()
    {
        _cones.VisibleInstanceCount = _coneCount;
        _tails.VisibleInstanceCount = _tailCount;
        _search.Visible = _searching;
        _blue.Settle(_delta);
        for (var i = 0; i < MaxSirens; i++)
        {
            var slot = _blue.Slots[i];
            var light = _sirens[i];
            light.Visible = slot.Fade > 0;
            if (slot.Fade <= 0) continue;
            // the two beacons flash in turn, as the lamps on the roof do (vehicle_body.gdshaderinc)
            var phase = (_time * 2.5 + slot.Lamp.Id * 0.37) % 1;
            light.Position = (phase < 0.5 ? slot.Lamp.From : slot.Lamp.Other) + Vector3.Up * 0.25f;
            light.LightEnergy = slot.Fade * (phase % 0.5 < 0.32 ? 5 : 1.2f);
        }
        _heads.Settle(_delta);
        for (var i = 0; i < _spots.Length; i++)
        {
            var slot = _heads.Slots[i];
            var spot = _spots[i];
            spot.Visible = slot.Fade > 0;
            if (slot.Fade <= 0) continue;
            var lamp = slot.Lamp;
            spot.Position = lamp.From;
            // a spot shines along -Z
            spot.Rotation = new Vector3(lamp.High ? -0.04f : -0.11f, -lamp.Heading - MathF.PI / 2, 0);
            spot.SpotRange = lamp.High ? 68 : 36;
            spot.LightEnergy = (lamp.High ? 7 : 4.5f) * lamp.Share * slot.Fade;
        }
    }
}
