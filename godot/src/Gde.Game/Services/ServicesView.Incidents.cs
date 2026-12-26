using Gde.Core;
using Gde.Services;
using Godot;

namespace Gde.Game.Services;

/// <summary>Blue-green algae on the water, fireworks and the shaking of a quake.</summary>
public sealed partial class ServicesView
{
    private const double AlgaeRange = 600, FireworkRange = 2500;
    private const int Rockets = 6;

    private readonly List<(AlgaePatch Patch, Node3D Node)> _algae = [];
    private readonly GpuParticles3D[] _rockets = new GpuParticles3D[Rockets];
    private readonly WorldPos[] _rocketAt = new WorldPos[Rockets];
    private Mesh _disc = null!;
    private int _rocket;
    private double _nextShell;
    private AlgaePatch _firstPatch;
    private int _patchCount;

    private void ReadyIncidents()
    {
        _disc = new CylinderMesh
        {
            TopRadius = 1, BottomRadius = 1, Height = 0.04f, RadialSegments = 14, Rings = 0,
            Material = new StandardMaterial3D { AlbedoColor = new Color(0.25f, 0.55f, 0.35f, 0.65f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, Roughness = 1 },
        };
        Color[] colours = [new("ff5a3c"), new("ffd23c"), new("5ad1ff"), new("8cff6e"), new("ff7ad9"), new("ffffff")];
        for (var i = 0; i < Rockets; i++)
        {
            AddChild(_rockets[i] = new GpuParticles3D
            {
                Amount = 120, Lifetime = 2.2, OneShot = true, Explosiveness = 1, Emitting = false,
                VisibilityAabb = new Aabb(new Vector3(-40, -40, -40), new Vector3(80, 80, 80)),
                ProcessMaterial = new ParticleProcessMaterial { Direction = Vector3.Up, Spread = 180, InitialVelocityMin = 9, InitialVelocityMax = 15, Gravity = new Vector3(0, -5, 0), DampingMin = 3, DampingMax = 5 },
                DrawPass1 = new BoxMesh { Size = new Vector3(0.45f, 0.45f, 0.45f), Material = new StandardMaterial3D { AlbedoColor = colours[i], ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded } },
            });
        }
    }

    private void UpdateIncidents(double delta)
    {
        UpdateAlgae();
        var show = _services.Incidents.Fireworks;
        _nextShell -= delta;
        if (show.On && _nextShell <= 0 && FromFocus(show.Where) < FireworkRange)
        {
            _nextShell = IncidentRules.ShellGap(show.Progress, GD.Randf());
            var i = _rocket++ % Rockets;
            _rocketAt[i] = new WorldPos(show.Where.X + GD.RandRange(-35.0, 35.0), show.Where.Y + GD.RandRange(-35.0, 35.0), GD.RandRange(45.0, 80.0));
            _rockets[i].Position = Scene(_rocketAt[i]);
            _rockets[i].Restart();
        }
        for (var i = 0; i < Rockets; i++) _rockets[i].Position = Scene(_rocketAt[i]);
    }

    private void UpdateAlgae()
    {
        var patches = _services.Incidents.Patches;
        if (patches.Count != _patchCount || (patches.Count > 0 && patches[0] != _firstPatch))
        {
            foreach (var (_, node) in _algae) node.QueueFree();
            _algae.Clear();
            _patchCount = patches.Count;
            if (patches.Count > 0) _firstPatch = patches[0];
            var signed = new HashSet<int>();
            foreach (var patch in patches)
            {
                var node = new Node3D();
                node.AddChild(new MeshInstance3D { Mesh = _disc, Scale = new Vector3((float)patch.Radius, 1, (float)patch.Radius), Position = new Vector3(0, 0.05f, 0) });
                // one warning per lake
                if (signed.Add(patch.Lake))
                    node.AddChild(new Label3D
                    {
                        Text = T(new TextKey("services.algae.sign.title")) + "\n" + T(new TextKey("services.algae.sign.body")),
                        Position = new Vector3(0, 2, 0), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, FontSize = 48, PixelSize = 0.01f, OutlineSize = 14,
                    });
                AddChild(node);
                _algae.Add((patch, node));
            }
        }
        foreach (var (patch, node) in _algae)
        {
            node.Visible = Math.Abs(patch.X - _focusX) < AlgaeRange && Math.Abs(patch.Y - _focusY) < AlgaeRange;
            if (node.Visible) node.Position = Scene(new WorldPos(patch.X, patch.Y));
        }
    }

    /// <summary>Add to the camera position; zero without a quake.</summary>
    public Vector3 CameraShake()
    {
        var quake = _services.Incidents.Quake;
        if (!quake.Active) return Vector3.Zero;
        var (x, y, z) = IncidentRules.QuakeJitter(_time, quake.Amplitude);
        return new Vector3((float)x, (float)y, (float)z);
    }
}
