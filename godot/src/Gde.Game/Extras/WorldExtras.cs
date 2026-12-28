using Gde.Core;
using Godot;

namespace Gde.Game.Extras;

/// <summary>
/// Small things drawn in the world that belong to nobody in particular: stars round a dazed head (knockfx3d.js), the egg
/// crates behind the car of the delivery (eggcrates3d.js) and the fat a damaged tanker leaves behind (fattrail3d.js).
/// Everything is what this player sees; nothing goes over the network. Call Begin, the adders and End every frame.
/// </summary>
public sealed partial class WorldExtras : Node3D
{
    private const int MostStars = 40, MostPuddles = 160;
    private const float PuddleEvery = 0.5f;

    private MultiMeshInstance3D _stars = null!;
    private Node3D _crates = null!;
    private readonly List<(double X, double Y, float Height, float Size, float Turn)> _puddles = [];
    private MultiMeshInstance3D _fat = null!;
    private int _count, _nextPuddle;
    private double _time, _originX, _originY;

    private static StandardMaterial3D Paint(Color colour, bool lit = true) => new()
    {
        AlbedoColor = colour, Roughness = 0.4f, ShadingMode = lit ? BaseMaterial3D.ShadingModeEnum.PerPixel : BaseMaterial3D.ShadingModeEnum.Unshaded,
        Transparency = colour.A < 1 ? BaseMaterial3D.TransparencyEnum.Alpha : BaseMaterial3D.TransparencyEnum.Disabled,
    };

    private MultiMeshInstance3D Many(Mesh mesh, int count)
    {
        var node = new MultiMeshInstance3D
        {
            Multimesh = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = count, VisibleInstanceCount = 0 },
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
        };
        AddChild(node);
        return node;
    }

    public override void _Ready()
    {
        _stars = Many(new BoxMesh { Size = new Vector3(0.1f, 0.1f, 0.03f), Material = Paint(new Color("ffd23a"), false) }, MostStars);
        _fat = Many(new CylinderMesh { TopRadius = 1, BottomRadius = 1, Height = 0.008f, RadialSegments = 14, Material = Paint(new Color(0.44f, 0.32f, 0.1f, 0.9f)) }, MostPuddles);
        AddChild(_crates = Crates());
        _crates.Visible = false;
    }

    // a tray on the tow bar with three crates of egg boxes; local x points forward
    private static Node3D Crates()
    {
        var root = new Node3D();
        Material wood = Paint(new Color("8a6a48")), dark = Paint(new Color("4a3e30")), carton = Paint(new Color("b8ad98")), egg = Paint(new Color("f0e2c8"));
        void Box(Vector3 size, Vector3 at, Material material) =>
            root.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = material });
        Box(new(0.8f, 0.08f, 1.5f), new(0, 0.62f, 0), dark);
        Box(new(0.3f, 0.07f, 0.12f), new(0.5f, 0.62f, 0), dark);
        foreach (var (z, y) in new[] { (-0.38f, 0.66f), (0.38f, 0.66f), (0f, 0.99f) })
        {
            Box(new(0.66f, 0.04f, 0.68f), new(0, y + 0.02f, z), wood);
            Box(new(0.56f, 0.18f, 0.58f), new(0, y + 0.13f, z), carton);
            for (var i = 0; i < 4; i++)
                for (var j = 0; j < 4; j++) Box(new(0.08f, 0.08f, 0.08f), new(-0.2f + i * 0.133f, y + 0.25f, z - 0.2f + j * 0.133f), egg);
        }
        return root;
    }

    public void Begin(double originX, double originY, double delta)
    {
        (_originX, _originY, _count) = (originX, originY, 0);
        _time += delta;
        _crates.Visible = false;
    }

    private Vector3 At(double x, double y, double height) => new((float)(x - _originX), (float)height, (float)(y - _originY));

    /// <summary>Four stars circling above somebody who is down.</summary>
    public void Stars(WorldPos at)
    {
        for (var i = 0; i < 4 && _count < MostStars; i++)
        {
            var turn = _time * 4 + i * Math.PI / 2;
            var where = At(at.X + Math.Cos(turn) * 0.32, at.Y + Math.Sin(turn) * 0.32, at.Height + 0.75 + 0.05 * Math.Sin(_time * 7 + i));
            _stars.Multimesh.SetInstanceTransform(_count++, new Transform3D(new Basis(Vector3.Up, (float)-turn), where));
        }
    }

    /// <summary>The crates on the tow bar, half a car length behind the middle.</summary>
    public void EggCrates(double x, double y, double ground, double heading, double carLength)
    {
        var back = carLength / 2 + 0.4;
        _crates.Position = At(x - Math.Cos(heading) * back, y - Math.Sin(heading) * back, ground);
        _crates.Rotation = new Vector3(0, (float)-heading, 0);
        _crates.Visible = true;
    }

    /// <summary>A puddle behind the drain valve, one every half metre.</summary>
    public void Leak(double x, double y, double ground)
    {
        if (_puddles.Count > 0)
        {
            var last = _puddles[(_nextPuddle + _puddles.Count - 1) % _puddles.Count];
            if (Math.Abs(last.X - x) < PuddleEvery && Math.Abs(last.Y - y) < PuddleEvery) return;
        }
        var size = 0.28f + 0.3f * Random.Shared.NextSingle();
        var puddle = (x, y, (float)ground + 0.015f, size, Random.Shared.NextSingle() * MathF.Tau);
        if (_puddles.Count < MostPuddles) _puddles.Add(puddle);
        else
        {
            _puddles[_nextPuddle] = puddle;
            _nextPuddle = (_nextPuddle + 1) % MostPuddles;
        }
    }

    public void End()
    {
        _stars.Multimesh.VisibleInstanceCount = _count;
        for (var i = 0; i < _puddles.Count; i++)
        {
            var p = _puddles[i];
            _fat.Multimesh.SetInstanceTransform(i, new Transform3D(new Basis(Vector3.Up, p.Turn).Scaled(new Vector3(p.Size * 1.4f, 1, p.Size)), At(p.X, p.Y, p.Height)));
        }
        _fat.Multimesh.VisibleInstanceCount = _puddles.Count;
    }
}
