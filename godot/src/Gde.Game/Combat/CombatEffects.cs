using Gde.Core;
using Godot;

namespace Gde.Game.Combat;

/// <summary>
/// Short-lived particles, tracers, flashes and stains from a fixed pool. Positions are kept in world
/// coordinates, so a shift of the origin does not move them. Blood is only asked for when the viewer wants it.
/// </summary>
public partial class CombatEffects : Node3D
{
    private struct Particle
    {
        public double X, Y, Up, VelX, VelY, VelUp, Life, Age, Gravity;
        public bool Flat, Stretch, Blood;
        public float Size;
        public int Weapon;
        public PlayerId Owner;
    }

    private const int Max = 600;
    private static readonly Color Spark = new("ffd66b"), Dust = new("cfc8b8"), Blood = new("8e0f0f"), Water = new("66b9ee"),
        Smoke = new("8a8a8a"), Fire = new("ff8a1f"), Tracer = new("fff1b0"), Metal = new("e8edf2");

    private readonly Particle[] _particles = new Particle[Max];
    private readonly MeshInstance3D[] _meshes = new MeshInstance3D[Max];
    private readonly Dictionary<Color, StandardMaterial3D> _materials = [];
    private readonly BoxMesh _box = new() { Size = Vector3.One };
    private int _next;
    private Effects.ParticlePool _puffs = null!, _gore = null!, _hot = null!;
    private OmniLight3D _flashLight = null!;
    private readonly Effects.BlastFx[] _blasts = new Effects.BlastFx[3];
    private float _flashGlow;
    private double _originX, _originY;

    public override void _Ready()
    {
        AddChild(_puffs = new Effects.ParticlePool(400, false));
        AddChild(_gore = new Effects.ParticlePool(160, false));
        AddChild(_hot = new Effects.ParticlePool(300, true));
        for (var i = 0; i < _blasts.Length; i++) AddChild(_blasts[i] = new Effects.BlastFx());
        AddChild(_flashLight = new OmniLight3D { LightColor = new Color("ffb45a"), OmniRange = 11, ShadowEnabled = false, Visible = false });
        for (var i = 0; i < Max; i++) AddChild(_meshes[i] = new MeshInstance3D { Mesh = _box, Visible = false, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
    }

    private void Add(Particle particle, Color color)
    {
        if (!_materials.TryGetValue(color, out var material))
            _materials[color] = material = new StandardMaterial3D { AlbedoColor = color, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        _particles[_next] = particle;
        _meshes[_next].MaterialOverride = material;
        _next = (_next + 1) % Max;
    }

    // soft puffs; sparks and fire add their light and stretch along their flight
    private void Spray(WorldPos at, double up, Color color, int count, double speed, double dirX, double dirY, float size, double life, bool blood = false, double gravity = 9.81)
    {
        var hot = color == Spark || color == Fire;
        var pool = blood ? _gore : hot ? _hot : _puffs;
        var soft = color == Smoke || color == Dust;
        for (var i = 0; i < count; i++)
        {
            double a = GD.Randf() * Math.Tau, s = speed * (0.3 + GD.Randf() * 0.7);
            var velocity = new Vector3((float)(Math.Cos(a) * s * 0.6 + dirX * s), (float)((GD.Randf() - 0.2) * speed), (float)(Math.Sin(a) * s * 0.6 + dirY * s));
            var span = (float)(life * (0.6 + GD.Randf() * 0.4)) * (soft ? 1.5f : 1);
            pool.Emit(at.X, at.Y, at.Height + up, velocity, span, size * 2, size * (soft ? 6 : color == Spark ? 1 : 2.5f), color with { A = soft ? 0.7f : 1 },
                soft ? 2.5f : 0.5f, 0, (float)gravity, color == Spark ? 0.5f : 0);
        }
    }

    private void Flash(WorldPos at, double up, Color color, float size, double life) =>
        Add(new Particle { X = at.X, Y = at.Y, Up = at.Height + up, Size = size, Life = life }, color);

    public void Muzzle(WorldPos from, double aim)
    {
        var at = new WorldPos(from.X + Math.Cos(aim) * 0.8, from.Y + Math.Sin(aim) * 0.8, from.Height);
        Flash(at, 1.2, Fire, 0.22f, 0.05);
        Light(at, 1.3, 0.5f);
        Spray(at, 1.2, Spark, 4, 3, Math.Cos(aim), Math.Sin(aim), 0.04f, 0.12);
    }

    private void Light(WorldPos at, double up, float strength)
    {
        _flashLight.Position = new Vector3((float)(at.X - _originX), (float)(at.Height + up), (float)(at.Y - _originY));
        _flashGlow = Math.Max(_flashGlow, strength);
    }

    /// <summary>A bullet or rocket on its way; <see cref="EndShot"/> takes it out where it lands.</summary>
    public void Shot(PlayerId owner, int weapon, WorldPos from, double aim, double speed, double range, bool water)
    {
        if (speed <= 0) return;
        Add(new Particle
        {
            X = from.X + Math.Cos(aim) * 0.5, Y = from.Y + Math.Sin(aim) * 0.5, Up = from.Height + 1.2,
            VelX = Math.Cos(aim) * speed, VelY = Math.Sin(aim) * speed, Life = range / speed,
            Size = water ? 0.07f : 0.035f, Stretch = true, Owner = owner, Weapon = weapon,
        }, water ? Water : Tracer);
    }

    /// <summary>A thrown can or a rocket on a simple arc.</summary>
    public void Lob(PlayerId owner, WorldPos from, double aim, double speed, double up, bool rocket) =>
        Add(new Particle
        {
            X = from.X + Math.Cos(aim) * 0.4, Y = from.Y + Math.Sin(aim) * 0.4, Up = from.Height + 1.4,
            VelX = Math.Cos(aim) * speed, VelY = Math.Sin(aim) * speed, VelUp = up, Gravity = rocket ? 5.9 : 9.81,
            Life = rocket ? 1.7 : 2.4, Size = 0.18f, Owner = owner, Weapon = -1,
        }, rocket ? Fire : Metal);

    public void EndShot(PlayerId owner, int weapon)
    {
        for (var i = 0; i < Max; i++)
        {
            var oldest = (_next + i) % Max;
            ref var p = ref _particles[oldest];
            if (p.Owner != owner || p.Weapon != weapon || p.Age >= p.Life) continue;
            p.Life = 0;
            return;
        }
    }

    public void WallHit(WorldPos at) => Spray(at, 1.2, Dust, 6, 2.5, 0, 0, 0.05f, 0.4);
    public void MetalHit(WorldPos at) => Spray(at, 1.0, Spark, 8, 4, 0, 0, 0.04f, 0.25);
    public void Splash(WorldPos at) => Spray(at, 1.1, Water, 6, 2, 0, 0, 0.06f, 0.35);

    /// <summary>A hit on a body: blood when the viewer has it on, otherwise a plain puff.</summary>
    public void BodyHit(WorldPos at, double dirX, double dirY, bool gore, bool lethal)
    {
        if (!gore)
        {
            Spray(at, 1.2, Dust, 5, 2, dirX, dirY, 0.07f, 0.3);
            return;
        }
        Spray(at, 1.2, Blood, lethal ? 24 : 9, lethal ? 4 : 2.5, dirX, dirY, 0.06f, 0.6, blood: true);
        if (lethal)
            Add(new Particle { X = at.X + dirX * 0.5, Y = at.Y + dirY * 0.5, Up = at.Height + 0.03, Size = 1.1f, Life = 30, Flat = true, Blood = true }, Blood);
    }

    public void Explosion(WorldPos at, bool carbid)
    {
        Light(at, 1.5, carbid ? 3 : 2);
        // a free one of the pool, else the oldest
        var blast = _blasts.FirstOrDefault(x => !x.Busy) ?? _blasts.MaxBy(x => x.Age)!;
        blast.Fire(at.X, at.Y, at.Height + 0.05, carbid);
    }

    /// <summary>Takes away all blood at once, for the moment the viewer switches it off.</summary>
    public void ClearBlood()
    {
        _gore.Clear();
        for (var i = 0; i < Max; i++)
            if (_particles[i].Blood) _particles[i].Life = 0;
    }

    public void Advance(double delta, double originX, double originY)
    {
        (_originX, _originY) = (originX, originY);
        _puffs.Advance(delta, originX, originY);
        _gore.Advance(delta, originX, originY);
        _hot.Advance(delta, originX, originY);
        foreach (var blast in _blasts) blast.Advance(delta, originX, originY);
        _flashGlow *= (float)Math.Exp(-26 * delta);
        _flashLight.Visible = _flashGlow > 0.02f;
        _flashLight.LightEnergy = 6 * _flashGlow;
        for (var i = 0; i < Max; i++)
        {
            ref var p = ref _particles[i];
            var mesh = _meshes[i];
            if (p.Age >= p.Life)
            {
                if (mesh.Visible) mesh.Visible = false;
                continue;
            }
            p.VelUp -= p.Gravity * delta;
            p.X += p.VelX * delta;
            p.Y += p.VelY * delta;
            p.Up += p.VelUp * delta;
            p.Age += delta;
            if (p.Up < 0.02 && !p.Stretch) (p.Up, p.VelX, p.VelY, p.VelUp) = (0.02, 0, 0, 0);
            var size = p.Size;
            var scale = p.Flat ? new Vector3(size, 0.01f, size) : p.Stretch ? new Vector3(size, size, size * 14) : Vector3.One * size;
            var basis = p.Stretch ? new Basis(Vector3.Up, (float)Math.Atan2(p.VelX, p.VelY)) : Basis.Identity;
            mesh.Transform = new Transform3D(basis * Basis.FromScale(scale), new Vector3((float)(p.X - originX), (float)p.Up, (float)(p.Y - originY)));
            mesh.Visible = true;
        }
    }
}
