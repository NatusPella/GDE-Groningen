using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// The light vehicles throw on the world: a pool of light on the road for every one within 95 m, real spot lights on
/// the nearest few, blue light round a siren and a search beam under a police helicopter.
/// </summary>
public partial class VehicleLightField : Node3D, IFleetWatcher
{
    private const int MaxDecals = 96, MaxSirens = 3;
    private const double Range = 95;

    private struct Lamp
    {
        public Vector3 From;
        public float Heading, Distance;
        public bool High;
    }

    private readonly Lamp[] _nearest = new Lamp[12];
    private int _found;
    private MultiMesh _cones = null!, _tails = null!;
    private SpotLight3D[] _spots = [];
    private readonly OmniLight3D[] _sirens = new OmniLight3D[MaxSirens];
    private SpotLight3D _search = null!;
    private int _coneCount, _tailCount, _sirenCount, _wanted = 6;
    private double _originX, _originY, _time;
    private Vector3 _camera;
    private bool _on, _searching;

    public override void _Ready()
    {
        _cones = Decals(new Color(1f, 0.93f, 0.75f), 0.34f);
        _tails = Decals(new Color(1f, 0.12f, 0.06f), 0.3f);
        for (var i = 0; i < MaxSirens; i++)
            AddChild(_sirens[i] = new OmniLight3D { LightColor = new Color(0.16f, 0.34f, 1f), OmniRange = 19, Visible = false, ShadowEnabled = false });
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
        _wanted = Math.Min(count, _nearest.Length);
        if (!IsNodeReady()) return;
        foreach (var spot in _spots) spot.QueueFree();
        _spots = new SpotLight3D[_wanted];
        for (var i = 0; i < _wanted; i++)
            AddChild(_spots[i] = new SpotLight3D
            {
                LightColor = new Color(1, 0.95f, 0.82f), SpotAngle = 32, SpotAttenuation = 0.8f, Visible = false, ShadowEnabled = false,
                DistanceFadeEnabled = true, DistanceFadeBegin = 70, DistanceFadeLength = 25,
            });
    }

    public void Start(double originX, double originY, Vector3 camera, bool headlights, double time)
    {
        (_originX, _originY, _camera, _on, _time) = (originX, originY, camera, headlights, time);
        _coneCount = _tailCount = _sirenCount = _found = 0;
        _searching = false;
    }

    public void See(long id, VehicleSpec spec, double x, double y, double up, double heading, VehicleLights lights)
    {
        var at = new Vector3((float)(x - _originX), (float)up, (float)(y - _originY));
        var distance = at.DistanceTo(_camera);
        var flies = spec.Flies;
        if ((lights & VehicleLights.Siren) != 0 && distance < 140)
        {
            if (flies && !_searching)
            {
                _searching = true;
                _search.Position = at;
            }
            else if (!flies && _sirenCount < MaxSirens)
            {
                var light = _sirens[_sirenCount++];
                light.Position = at + Vector3.Up * 2.4f;
                light.LightEnergy = (_time * 1.6 + id * 0.37) % 1 < 0.5 ? 5 : 0.4f;
            }
        }
        if (!_on || flies || (lights & (VehicleLights.Off | VehicleLights.Wrecked)) != 0 || distance > Range) return;
        if (spec.Family is VehicleFamily.Boat) return;
        var turn = new Basis(Vector3.Up, (float)-heading);
        var forward = turn * Vector3.Right;
        var half = (float)spec.Length * 0.5f;
        var high = (lights & VehicleLights.HighBeam) != 0;
        var narrow = spec.Family is VehicleFamily.Bicycle or VehicleFamily.Scooter;
        if (_coneCount < MaxDecals)
        {
            var reach = narrow ? 6f : high ? 26f : 14f;
            _cones.SetInstanceTransform(_coneCount++, new Transform3D(turn * Basis.FromScale(new Vector3(reach, 1, narrow ? 2.6f : 7)), at + forward * half + Vector3.Up * 0.08f));
        }
        if (!narrow && _tailCount < MaxDecals)
        {
            var braking = (lights & VehicleLights.Braking) != 0;
            var back = new Basis(Vector3.Up, (float)(Math.PI - heading));
            _tails.SetInstanceTransform(_tailCount++, new Transform3D(back * Basis.FromScale(new Vector3(braking ? 6 : 3.5f, 1, 3.4f)), at - forward * half + Vector3.Up * 0.07f));
        }
        if (narrow || _wanted == 0) return;
        var i = _found < _wanted ? _found : _wanted - 1;
        if (_found == _wanted && _nearest[i].Distance <= distance) return;
        for (; i > 0 && _nearest[i - 1].Distance > distance; i--) _nearest[i] = _nearest[i - 1];
        _nearest[i] = new Lamp { From = at + forward * (half - 0.2f) + Vector3.Up * 0.8f, Heading = (float)heading, Distance = distance, High = high };
        _found = Math.Min(_found + 1, _wanted);
    }

    public void Finish()
    {
        _cones.VisibleInstanceCount = _coneCount;
        _tails.VisibleInstanceCount = _tailCount;
        for (var i = 0; i < MaxSirens; i++) _sirens[i].Visible = i < _sirenCount;
        _search.Visible = _searching;
        for (var i = 0; i < _spots.Length; i++)
        {
            var spot = _spots[i];
            spot.Visible = i < _found;
            if (i >= _found) continue;
            var lamp = _nearest[i];
            spot.Position = lamp.From;
            // a spot shines along -Z
            spot.Rotation = new Vector3(lamp.High ? -0.04f : -0.11f, -lamp.Heading - MathF.PI / 2, 0);
            spot.SpotRange = lamp.High ? 68 : 36;
            spot.LightEnergy = lamp.High ? 7 : 4.5f;
        }
    }
}
