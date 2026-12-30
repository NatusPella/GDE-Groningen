using Gde.Countryside;
using Godot;

namespace Gde.Game.Countryside;

/// <summary>
/// What stands on the parcels (game/js/parcelfield.js, parcelambience.js): fences round pastures, drinking troughs, field
/// shelters, wind pumps, silos, open barns and hay stacks, a line of poles, bales on the hay meadows and here and there
/// a parked tractor. A pure function of the parcel and the day, so every player sees the same without a message. Nothing
/// of it stands on a parcel somebody bought.
/// </summary>
public sealed class FieldDecor(Node3D parent, Func<double, double, float> height)
{
    private enum Piece { Post, Rail, Trough, Shelter, Pump, Silo, Barn, Rick, Pole, Wire, Bale, Tractor }

    private const double Reach = 480, FenceStep = FieldWalls.FenceStep;
    private static readonly int[] Caps = [900, 1800, 70, 40, 16, 24, 24, 24, 140, 320, 300, 16];
    private static readonly float[] Seen = [200, 200, 160, 500, 600, 900, 700, 500, 700, 400, 260, 320];

    private readonly MultiMesh[] _meshes = new MultiMesh[Caps.Length];
    private readonly MultiMeshInstance3D[] _nodes = new MultiMeshInstance3D[Caps.Length];
    private readonly int[] _counts = new int[Caps.Length];
    private readonly List<Parcel> _parcels = [];
    private readonly List<(long Parcel, MachineState State)> _tractors = [];
    private readonly List<(double X, double Y, double Angle)> _bales = [];
    private double _x = double.MaxValue, _y = double.MaxValue, _originX, _originY;
    private int _day, _hour, _revision;

    /// <summary>Whether somebody bought this parcel: then it has a clean slate.</summary>
    public Func<Parcel, bool>? Bought { get; set; }

    public void Update(CountrysideSystem system, double originX, double originY, double focusX, double focusY, int day, double hour, double wetness)
    {
        if (_meshes[0] is null) Build();
        // the tiles stream in one a tick: what was drawn before the last one came is not what stands here
        if (system.Revision == _revision && !Changed(system) && originX == _originX && originY == _originY && day == _day && (int)hour == _hour && Math.Abs(focusX - _x) < 40 && Math.Abs(focusY - _y) < 40) return;
        (_originX, _originY, _x, _y, _day, _hour) = (originX, originY, focusX, focusY, day, (int)hour);
        _revision = system.Revision;
        Array.Clear(_counts);
        system.ParcelsNear(focusX, focusY, Reach, _parcels);
        // the closest parcels get their share of the caps first
        _parcels.Sort((a, b) => Square(a).CompareTo(Square(b)));
        _tractors.Clear();
        foreach (var p in _parcels)
        {
            if (Bought?.Invoke(p) == true) continue;
            Furnish(p);
            Fields.Bales(p, day, _bales);
            foreach (var bale in _bales) Put(Piece.Bale, At(bale.X, bale.Y), new Basis(Vector3.Up, -(float)bale.Angle));
            if (system.Fields.ParkedTractor(p, day, hour, wetness) is not { } parked) continue;
            var state = system.StateOf(p.Id);
            _tractors.Add((p.Id, state));
            if (state == MachineState.Clock)
                Put(Piece.Tractor, At(parked.X, parked.Y), new Basis(Vector3.Up, -(float)parked.Heading) * ModelRegister.AlongX);
        }
        for (var i = 0; i < _meshes.Length; i++) _meshes[i].VisibleInstanceCount = _counts[i];

        double Square(Parcel p) => (p.CentreX - focusX) * (p.CentreX - focusX) + (p.CentreY - focusY) * (p.CentreY - focusY);
    }

    /// <summary>A parked tractor drawn here became a vehicle, or one that was is free again.</summary>
    private bool Changed(CountrysideSystem system)
    {
        foreach (var (parcel, state) in _tractors)
            if (system.StateOf(parcel) != state) return true;
        return false;
    }

    private static float Roll(Parcel p, int what) => Parcel.Hash((ulong)p.Id, (ulong)what) % 1000 / 1000f;

    private void Furnish(Parcel p)
    {
        if (p.Ring.Length < 3) return;
        if (FieldWalls.Fenced(p)) Fence(p);

        if (p.Use == ParcelUse.Meadow && p.Area >= 1000)
        {
            if (Roll(p, 1) < 0.5f) Set(Piece.Trough, p, Corner(p, 2, 0.45), Roll(p, 2) * MathF.Tau);
            if (p.Area >= 2200 && Roll(p, 3) < 0.25f) Set(Piece.Shelter, p, Corner(p, 3, 0.25), Heading(p));
            if (p.Area >= 3000 && Roll(p, 4) < 0.08f) Set(Piece.Pump, p, Corner(p, 4, 0.15), Heading(p));
        }
        if (p.Use == ParcelUse.Meadow && p.Area >= 6000 && Roll(p, 5) < 0.15f) Set(Piece.Rick, p, Corner(p, 5, 0.12), Heading(p));
        // a barn and a silo in the corner of a large field
        if (p.Use == ParcelUse.Field && p.Area >= 80_000)
        {
            var yard = Corner(p, 6, 0.1);
            if (Roll(p, 6) < 0.4f) Set(Piece.Barn, p, yard, Heading(p));
            if (Roll(p, 7) < 0.4f) Set(Piece.Silo, p, (yard.X + 10 * Math.Cos(Heading(p)), yard.Y + 10 * Math.Sin(Heading(p))), Heading(p));
        }
        if (p.Area >= 20_000 && Roll(p, 8) < 0.2f) Poles(p);
    }

    private static double Square(double x, double y) => x * x + y * y;

    private static float Heading(Parcel p) => (float)Fields.RowAngle(p);

    // a point between a corner of the parcel and its middle
    private static (double X, double Y) Corner(Parcel p, int what, double inward)
    {
        var at = p.Ring[(int)(Parcel.Hash((ulong)p.Id, (ulong)what + 100) % (ulong)p.Ring.Length)];
        return (at.X + (p.CentreX - at.X) * inward, at.Y + (p.CentreY - at.Y) * inward);
    }

    // posts and two rails just inside the edge
    private void Fence(Parcel p)
    {
        for (var i = 0; i < p.Ring.Length; i++)
        {
            var (ax, ay) = FieldWalls.FenceCorner(p, i);
            var (bx, by) = FieldWalls.FenceCorner(p, (i + 1) % p.Ring.Length);
            var length = Math.Sqrt(Square(bx - ax, by - ay));
            var steps = Math.Max(1, (int)Math.Round(length / FenceStep));
            for (var k = 0; k < steps; k++)
            {
                double x = ax + (bx - ax) * k / steps, y = ay + (by - ay) * k / steps;
                double nx = ax + (bx - ax) * (k + 1) / steps, ny = ay + (by - ay) * (k + 1) / steps;
                Put(Piece.Post, At(x, y), Basis.Identity);
                Span(Piece.Rail, At(x, y) + Vector3.Up * 0.55f, At(nx, ny) + Vector3.Up * 0.55f);
                Span(Piece.Rail, At(x, y) + Vector3.Up * 0.95f, At(nx, ny) + Vector3.Up * 0.95f);
            }
        }
    }

    // poles 40 m apart along the longest side of the parcel, with a wire between them
    private void Poles(Parcel p)
    {
        int best = 0;
        double longest = 0;
        for (var i = 0; i < p.Ring.Length; i++)
        {
            var d = Square(p.Ring[(i + 1) % p.Ring.Length].X - p.Ring[i].X, p.Ring[(i + 1) % p.Ring.Length].Y - p.Ring[i].Y);
            if (d > longest) (best, longest) = (i, d);
        }
        var a = p.Ring[best];
        var b = p.Ring[(best + 1) % p.Ring.Length];
        var length = Math.Sqrt(longest);
        var count = Math.Min(14, (int)(length / 40) + 1);
        if (count < 2) return;
        Vector3? previous = null;
        for (var i = 0; i < count; i++)
        {
            double x = a.X + (b.X - a.X) * i / (count - 1), y = a.Y + (b.Y - a.Y) * i / (count - 1);
            var d = Math.Max(Math.Sqrt(Square(p.CentreX - x, p.CentreY - y)), 0.001);
            var foot = At(x + (p.CentreX - x) / d * 2, y + (p.CentreY - y) / d * 2);
            Put(Piece.Pole, foot, Basis.Identity);
            var top = foot + Vector3.Up * 8.8f;
            if (previous is { } from) Span(Piece.Wire, from, top);
            previous = top;
        }
    }

    private Vector3 At(double x, double y) => new((float)(x - _originX), height(x, y), (float)(y - _originY));

    private void Set(Piece piece, Parcel p, (double X, double Y) at, float heading)
    {
        if (p.Contains(at.X, at.Y)) Put(piece, At(at.X, at.Y), new Basis(Vector3.Up, -heading));
    }

    // a unit long piece along x, stretched from one point to the other
    private void Span(Piece piece, Vector3 from, Vector3 to)
    {
        var along = to - from;
        var length = along.Length();
        if (length < 0.05f) return;
        var x = along / length;
        var z = x.Cross(Vector3.Up).Normalized();
        Put(piece, (from + to) / 2, new Basis(x * length, z.Cross(x), z));
    }

    private void Put(Piece piece, Vector3 at, Basis basis)
    {
        var i = (int)piece;
        var (dx, dz) = (at.X + _originX - _x, at.Z + _originY - _y);
        if (dx * dx + dz * dz > Seen[i] * (double)Seen[i]) return;
        if (_counts[i] < Caps[i]) _meshes[i].SetInstanceTransform(_counts[i]++, new Transform3D(basis, at));
    }

    private void Build()
    {
        var material = new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.9f };
        for (var i = 0; i < _meshes.Length; i++)
        {
            var s = new AnimalMeshes.Shapes();
            switch ((Piece)i)
            {
                case Piece.Post: s.Box(0, 0.6f, 0, 0.12f, 1.2f, 0.12f, 0x6a5238); break;
                case Piece.Rail: s.Box(0, 0, 0, 1, 0.09f, 0.05f, 0x7a6248); break;
                // an open tank on feet with the water below the rim: a closed blue-grey box read as litter in the field
                case Piece.Trough:
                    s.Box(0, 0.21f, 0, 1.6f, 0.06f, 0.7f, 0x77766c).Box(0, 0.37f, 0.32f, 1.6f, 0.34f, 0.06f, 0x8a887c)
                        .Box(0, 0.37f, -0.32f, 1.6f, 0.34f, 0.06f, 0x8a887c).Box(0.77f, 0.37f, 0, 0.06f, 0.34f, 0.58f, 0x77766c)
                        .Box(-0.77f, 0.37f, 0, 0.06f, 0.34f, 0.58f, 0x77766c).Box(0, 0.45f, 0, 1.48f, 0.02f, 0.58f, 0x2f4a4c)
                        .Box(-0.6f, 0.09f, 0, 0.1f, 0.18f, 0.6f, 0x4d4a42).Box(0.6f, 0.09f, 0, 0.1f, 0.18f, 0.6f, 0x4d4a42);
                    break;
                case Piece.Shelter:
                    s.Box(0, 2.3f, 0, 4.4f, 0.15f, 3, 0x4a3a2c).Box(0, 1.1f, -1.4f, 4.2f, 2.2f, 0.12f, 0x6a5238).Box(-2.1f, 1.1f, 0, 0.12f, 2.2f, 2.8f, 0x6a5238)
                        .Box(2.1f, 1.1f, 1.35f, 0.14f, 2.3f, 0.14f, 0x4a3a2c);
                    break;
                case Piece.Pump:
                    s.Box(-0.5f, 4, -0.5f, 0.1f, 8, 0.1f, 0x8c8f90).Box(0.5f, 4, -0.5f, 0.1f, 8, 0.1f, 0x8c8f90).Box(-0.5f, 4, 0.5f, 0.1f, 8, 0.1f, 0x8c8f90)
                        .Box(0.5f, 4, 0.5f, 0.1f, 8, 0.1f, 0x8c8f90).Box(0, 8.2f, 0.6f, 0.32f, 2.6f, 0.05f, 0xb9bdbd).Box(0, 8.2f, 0.62f, 2.6f, 0.32f, 0.05f, 0xa6abab)
                        .Box(0, 8.2f, -0.9f, 0.05f, 0.9f, 1.4f, 0x8a3a2a);
                    break;
                case Piece.Silo: s.Box(0, 4, 0, 4.2f, 8, 3, 0x9aa0a4).Box(0, 4, 0, 3, 8.02f, 4.2f, 0x9aa0a4).Box(0, 8.3f, 0, 3, 0.6f, 3, 0x6e7478); break;
                case Piece.Barn:
                    foreach (var x in (ReadOnlySpan<float>)[-6, 0, 6]) s.Box(x, 2, -3.5f, 0.25f, 4, 0.25f, 0x5a4a38).Box(x, 2, 3.5f, 0.25f, 4, 0.25f, 0x5a4a38);
                    s.Box(0, 4.3f, 0, 13, 0.6f, 8.2f, 0x6d3f33).Box(0, 4.9f, 0, 13, 0.6f, 4.6f, 0x6d3f33).Box(-3, 1, 0, 5, 2, 5, 0xcfae55);
                    break;
                case Piece.Rick:
                    foreach (var x in (ReadOnlySpan<float>)[-1.8f, 1.8f]) s.Box(x, 2.6f, -1.8f, 0.2f, 5.2f, 0.2f, 0x5a4a38).Box(x, 2.6f, 1.8f, 0.2f, 5.2f, 0.2f, 0x5a4a38);
                    s.Box(0, 1.5f, 0, 3.4f, 3, 3.4f, 0xcfae55).Box(0, 4.7f, 0, 4.6f, 0.5f, 4.6f, 0x4a3a2c).Box(0, 5.2f, 0, 3, 0.5f, 3, 0x4a3a2c);
                    break;
                case Piece.Pole: s.Box(0, 4.5f, 0, 0.22f, 9, 0.22f, 0x8f8d86).Box(0, 8.75f, 0, 0.1f, 0.1f, 1.2f, 0x8f8d86); break;
                case Piece.Wire: s.Box(0, 0, 0, 1, 0.025f, 0.025f, 0x2a2c2e); break;
                // two crossed boxes make the roll round enough
                case Piece.Bale: s.Box(0, 0.65f, 0, 1.3f, 1.0f, 1.2f, 0xc9b26a).Box(0, 0.65f, 0, 1.0f, 1.3f, 1.21f, 0xbfa75e); break;
            }
            _meshes[i] = (Piece)i == Piece.Tractor ? ModelRegister.Fleet("trekker", Caps[i])
                : new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = s.Build(material), InstanceCount = Caps[i] };
            _meshes[i].VisibleInstanceCount = 0;
            _nodes[i] = new MultiMeshInstance3D { Multimesh = _meshes[i], CustomAabb = new Aabb(new Vector3(-1500, -20, -1500), new Vector3(3000, 100, 3000)) };
            _nodes[i].AddToGroup(Effects.StreetSolids.Group);
            parent.AddChild(_nodes[i]);
        }
    }
}
