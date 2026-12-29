using Gde.Game.Ui;
using Gde.Core;
using Gde.Services;
using Godot;

namespace Gde.Game.Services;

/// <summary>Blue-green algae on the water, fireworks and the shaking of a quake.</summary>
public sealed partial class ServicesView
{
    private const double AlgaeRange = 600, FireworkRange = 2500;
    private const int Sparks = 160;

    private readonly List<(AlgaePatch Patch, Node3D Node)> _algae = [];
    private static readonly Color[] ShellColours = [new("ff5a3c"), new("ffd23c"), new("5ad1ff"), new("8cff6e"), new("ff7ad9"), new("ffffff")];
    private const double Rise = 1.3;

    private readonly List<(WorldPos At, double Age, Color Colour)> _shells = [];
    private Effects.ParticlePool _fireworks = null!;
    private OmniLight3D _burstLight = null!;
    private float _burstGlow;
    private Mesh _disc = null!;
    private int _shell;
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
        AddChild(_fireworks = new Effects.ParticlePool(Sparks * 8, true));
        AddChild(_burstLight = new OmniLight3D { OmniRange = 140, OmniAttenuation = 1, ShadowEnabled = false, Visible = false });
    }

    private void UpdateIncidents(double delta)
    {
        UpdateAlgae();
        var show = _services.Incidents.Fireworks;
        _nextShell -= delta;
        if (show.On && _nextShell <= 0 && FromFocus(show.Where) < FireworkRange)
        {
            _nextShell = IncidentRules.ShellGap(show.Progress, GD.Randf());
            var at = new WorldPos(show.Where.X + GD.RandRange(-35.0, 35.0), show.Where.Y + GD.RandRange(-35.0, 35.0), GD.RandRange(45.0, 80.0));
            var colour = ShellColours[_shell++ % ShellColours.Length];
            _shells.Add((at, 0, colour));
            // the trail of the shell on its way up
            for (var i = 0; i < 14; i++)
                _fireworks.Emit(at.X, at.Y, at.Height * i / 14, new Vector3(0, 6, 0), 0.6f, 0.5f, 0.15f, new Color(1f, 0.75f, 0.4f, 1), 1, 0, 3, delay: (float)(Rise * i / 14));
        }
        for (var i = _shells.Count - 1; i >= 0; i--)
        {
            var (at, age, colour) = _shells[i];
            if (age + delta < Rise)
            {
                _shells[i] = (at, age + delta, colour);
                continue;
            }
            _shells.RemoveAt(i);
            for (var n = 0; n < Sparks; n++)
            {
                var direction = new Vector3(GD.Randf() - 0.5f, GD.Randf() - 0.5f, GD.Randf() - 0.5f).Normalized();
                _fireworks.Emit(at.X, at.Y, at.Height, direction * (float)GD.RandRange(16.0, 24.0), (float)GD.RandRange(1.4, 2.4), 0.7f, 0.25f,
                    colour, 1.4f, 0, 4, 0.08f);
            }
            _burstLight.Position = Scene(at);
            _burstLight.LightColor = colour;
            _burstGlow = 1;
        }
        // grit shaken off the roofs while the ground moves
        var quake = _services.Incidents.Quake;
        if (quake.Active && quake.Amplitude > 0.08 && GD.Randf() < quake.Amplitude * 0.5)
            _fireworks.Emit(_focusX + GD.RandRange(-14.0, 14.0), _focusY + GD.RandRange(-14.0, 14.0), GD.RandRange(3.0, 7.0), new Vector3(0, -1.2f, 0), 1.6f, 0.25f, 0.8f, new Color(0.62f, 0.57f, 0.5f, 0.7f), 1, 0, 2, 0.05f);
        _burstGlow = Math.Max(0, _burstGlow - (float)delta * 1.6f);
        _burstLight.Visible = _burstGlow > 0;
        _burstLight.LightEnergy = 5 * _burstGlow;
        _fireworks.Advance(delta, _originX, _originY);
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
                    node.AddChild(new WorldSign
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
