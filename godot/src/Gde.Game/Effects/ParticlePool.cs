using Gde.Game.Atmosphere;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// A ring of particles in one draw call. The processor only writes a particle when it is born; the graphics card moves
/// it. Two ways of drawing: GPUParticles3D (soft, ragged clouds that bounce on the ground) when the graphics level has
/// it, and a plain MultiMesh that costs next to nothing and also runs on the simple renderer of a phone.
/// Positions are given in world coordinates (x east, y south, up).
/// </summary>
public partial class ParticlePool : Node3D
{
    private readonly int _max;
    private readonly bool _glow;
    private MultiMesh? _mesh;
    private GpuParticles3D? _cloud;
    private MultiMeshInstance3D? _plain;
    private ShaderMaterial _material = null!;
    private Color _tint = Colors.White;
    private bool _rich;
    private int _next;
    private double _anchorX, _anchorY, _originX, _originY, _now, _until;
    private bool _anchored;

    private static readonly Aabb Everywhere = new(new Vector3(-5000, -100, -5000), new Vector3(10000, 1000, 10000));

    public ParticlePool() : this(64, false) { }

    public ParticlePool(int max, bool glow)
    {
        _max = max;
        _glow = glow;
        Build(RenderEffects.GpuParticles);
        Visible = false;
    }

    private void Build(bool rich)
    {
        _rich = rich;
        _plain?.QueueFree();
        _cloud?.QueueFree();
        (_plain, _cloud, _mesh) = (null, null, null);
        var file = rich ? _glow ? "particle_rich_glow" : "particle_rich" : _glow ? "particle_glow" : "particle";
        _material = new ShaderMaterial { Shader = GD.Load<Shader>($"res://Effects/{file}.gdshader") };
        _material.SetShaderParameter("tint", _tint);
        var quad = new QuadMesh { Size = Vector2.One, Material = _material };
        if (rich)
        {
            // sparks and flies fade out over a shorter way than clouds
            _material.SetShaderParameter("softness", _glow ? 0.15f : 0.7f);
            AddChild(_cloud = new GpuParticles3D
            {
                Amount = _max,
                // emitting keeps it running; the ratio keeps it from making particles of its own
                Emitting = true, AmountRatio = 0, Lifetime = 8, LocalCoords = true, FixedFps = 0, Interpolate = false, UseFixedSeed = true,
                ProcessMaterial = new ShaderMaterial { Shader = GD.Load<Shader>("res://Effects/particle_process.gdshader") },
                DrawPass1 = quad, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off, VisibilityAabb = Everywhere,
            });
        }
        else
        {
            _mesh = new MultiMesh
            {
                TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, UseCustomData = true, Mesh = quad, InstanceCount = _max,
            };
            AddChild(_plain = new MultiMeshInstance3D { Multimesh = _mesh, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off, CustomAabb = Everywhere });
            Clear();
        }
        _until = 0;
    }

    /// <summary>Brightness of what does not shine by itself.</summary>
    public Color Tint { set { if (_tint != value) _material.SetShaderParameter("tint", _tint = value); } }

    /// <param name="floor">The height the particle cannot fall through; just under where it was born without one.</param>
    public void Emit(double x, double y, double up, Vector3 velocity, float life, float size0, float size1, Color color,
        float drag = 1.5f, float rise = 0.3f, float gravity = 0, float stretch = 0, float delay = 0, double? floor = null)
    {
        if (!_anchored || Math.Abs(x - _anchorX) > 4000 || Math.Abs(y - _anchorY) > 4000)
        {
            Clear();
            (_anchorX, _anchorY, _anchored) = (x, y, true);
            Position = new Vector3((float)(_anchorX - _originX), 0, (float)(_anchorY - _originY));
        }
        var born = _now + delay;
        var at = new Vector3((float)(x - _anchorX), (float)up, (float)(y - _anchorY));
        if (_cloud is not null)
            _cloud.EmitParticle(
                new Transform3D(new Basis(new Vector3(size0, size1, stretch), new Vector3((float)(floor ?? up - 0.3), delay, 0), Vector3.Zero), at),
                velocity, color, new Color(life, drag, rise, gravity),
                (uint)(GpuParticles3D.EmitFlags.Position | GpuParticles3D.EmitFlags.RotationScale | GpuParticles3D.EmitFlags.Velocity
                    | GpuParticles3D.EmitFlags.Color | GpuParticles3D.EmitFlags.Custom));
        else
        {
            _mesh!.SetInstanceTransform(_next, new Transform3D(new Basis(new Vector3(life, drag, rise), new Vector3(size0, size1, gravity), new Vector3(stretch, 0, 0)), at));
            _mesh.SetInstanceColor(_next, color);
            _mesh.SetInstanceCustomData(_next, new Color(velocity.X, velocity.Y, velocity.Z, (float)born));
            _next = (_next + 1) % _max;
        }
        _until = Math.Max(_until, born + life);
        Visible = true;
    }

    public void Clear()
    {
        if (_cloud is not null)
        {
            if (_cloud.IsInsideTree()) _cloud.Restart();
        }
        else
        {
            var dead = new Transform3D(new Basis(Vector3.Zero, Vector3.Zero, Vector3.Zero), Vector3.Zero);
            for (var i = 0; i < _max; i++) _mesh!.SetInstanceTransform(i, dead);
        }
        _until = 0;
    }

    public void Advance(double delta, double originX, double originY)
    {
        // the graphics level changed
        if (_rich != RenderEffects.GpuParticles)
        {
            Build(RenderEffects.GpuParticles);
            Visible = false;
        }
        _now += delta;
        (_originX, _originY) = (originX, originY);
        if (!Visible) return;
        Position = new Vector3((float)(_anchorX - originX), 0, (float)(_anchorY - originY));
        if (!_rich) _material.SetShaderParameter("now", (float)_now);
        if (_now > _until) Visible = false;
    }
}
