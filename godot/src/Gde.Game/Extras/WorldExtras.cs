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
    private MultiMeshInstance3D _fat = null!, _bands = null!;
    private MeshInstance3D _rod = null!, _line = null!, _float = null!;
    private int _wearing;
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
        // the band over the head and a cup at each ear
        _bands = Many(new BoxMesh { Size = new Vector3(0.05f, 0.09f, 0.09f), Material = Paint(new Color("2b2f36")) }, 96);
        _rod = new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.008f, BottomRadius = 0.02f, Height = 1, Material = Paint(new Color("6b4a2a")) } };
        _line = new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.003f, BottomRadius = 0.003f, Height = 1, Material = Paint(new Color("d8d8d8")) } };
        _float = new MeshInstance3D { Mesh = new SphereMesh { Radius = 0.06f, Height = 0.12f, Material = Paint(new Color("d5382c")) } };
        AddChild(_rod);
        AddChild(_line);
        AddChild(_float);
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
        _rod.Visible = _line.Visible = _float.Visible = false;
        _wearing = 0;
    }

    private static void Between(MeshInstance3D node, Vector3 from, Vector3 to)
    {
        var along = to - from;
        var length = along.Length();
        var up = along / length;
        var side = up.Cross(Math.Abs(up.Y) < 0.99f ? Vector3.Up : Vector3.Right).Normalized();
        node.Transform = new Transform3D(new Basis(side, up * length, side.Cross(up)), (from + to) / 2);
        node.Visible = true;
    }

    /// <summary>A rod from the hands to its tip, the line down to the float and the float bobbing.</summary>
    public void Rod(double handX, double handY, double handZ, double tipX, double tipY, double tipZ, double floatX, double floatY, double water)
    {
        var bob = At(floatX, floatY, water + 0.015 * Math.Sin(_time * 2.4));
        Between(_rod, At(handX, handY, handZ), At(tipX, tipY, tipZ));
        Between(_line, At(tipX, tipY, tipZ), bob);
        _float.Position = bob;
        _float.Visible = true;
    }

    private MeshInstance3D? _fish, _tail;
    private bool _holding;

    /// <summary>The catch held up (fishmodels.js): a body and a tail in the colour and size of its kind.</summary>
    public void Fish(double x, double y, double height, string species, double kg)
    {
        if (_fish is null)
        {
            AddChild(_fish = new MeshInstance3D { Mesh = new SphereMesh { Radius = 0.5f, Height = 1 } });
            AddChild(_tail = new MeshInstance3D { Mesh = new PrismMesh { Size = new Vector3(1, 1, 0.1f) } });
        }
        var colour = species switch
        {
            "snoek" or "zeelt" or "meerval" => "4f6b3a", "paling" or "modderkruiper" or "rivierprik" => "3d3a2c",
            "karper" or "brasem" or "giebel" or "kroeskarper" => "a8894a", "baars" or "snoekbaars" or "zeebaars" => "6f8a4a",
            "bot" or "schol" or "tong" => "8a7458", "kabeljauw" or "wijting" => "7a8a82", _ => "b9c4cc",
        };
        var paint = Paint(new Color(colour));
        (_fish.MaterialOverride, _tail!.MaterialOverride) = (paint, paint);
        var length = (float)Math.Clamp(0.14 * Math.Cbrt(Math.Max(0.01, kg) * 8), 0.08, 1.1);
        var flat = species is "bot" or "schol" or "tong";
        var slim = species is "paling" or "modderkruiper" or "rivierprik" or "snoek";
        var at = At(x, y, height);
        _fish.Transform = new Transform3D(Basis.FromScale(new Vector3(length, length * (flat ? 0.55f : slim ? 0.16f : 0.36f), length * (flat ? 0.08f : 0.18f))), at);
        // the tail points into the body
        _tail.Transform = new Transform3D(new Basis(Vector3.Forward, Mathf.Pi / 2).Scaled(new Vector3(length * 0.3f, length * 0.28f, length * 0.28f)),
            at + new Vector3(length * 0.58f, 0, 0));
        _holding = true;
    }

    public void Headphones(WorldPos at, double heading)
    {
        if (_wearing + 3 > 96) return;
        var basis = new Basis(Vector3.Up, (float)-heading);
        var head = At(at.X, at.Y, at.Height + 1.66);
        // local z is to the side of who faces +x
        _bands.Multimesh.SetInstanceTransform(_wearing++, new Transform3D(basis, head + basis * new Vector3(0, 0, -0.13f)));
        _bands.Multimesh.SetInstanceTransform(_wearing++, new Transform3D(basis, head + basis * new Vector3(0, 0, 0.13f)));
        _bands.Multimesh.SetInstanceTransform(_wearing++, new Transform3D(basis.Scaled(new Vector3(1, 0.35f, 3f)), head + new Vector3(0, 0.15f, 0)));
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
        _bands.Multimesh.VisibleInstanceCount = _wearing;
        if (_fish is not null) (_fish.Visible, _tail!.Visible) = (_holding, _holding);
        _holding = false;
        for (var i = 0; i < _puddles.Count; i++)
        {
            var p = _puddles[i];
            _fat.Multimesh.SetInstanceTransform(i, new Transform3D(new Basis(Vector3.Up, p.Turn).Scaled(new Vector3(p.Size * 1.4f, 1, p.Size)), At(p.X, p.Y, p.Height)));
        }
        _fat.Multimesh.VisibleInstanceCount = _puddles.Count;
    }
}
