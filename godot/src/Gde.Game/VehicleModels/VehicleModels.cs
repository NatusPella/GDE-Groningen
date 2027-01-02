using Gde.Vehicles;
using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

public enum VehicleLod { Near, Far }

/// <summary>State of one vehicle that changes its looks.</summary>
[Flags]
public enum VehicleLights
{
    None = 0,
    Braking = 1,
    Left = 2,
    Right = 4,
    /// <summary>Blue (or amber) beacons flash.</summary>
    Siren = 8,
    /// <summary>Parked: no head, tail or cabin lights.</summary>
    Off = 16,
    /// <summary>Damage: none, scratched, dented or badly dented, as two bits.</summary>
    Dented1 = 32,
    Dented2 = 64,
    Wrecked = 128,
    HighBeam = 256,
    /// <summary>A trailer behind its tractor: the legs are up.</summary>
    Coupled = 512,
    /// <summary>The reversing lamps burn. Above this the <see cref="LampParts"/> that are broken, see <see cref="Models.Broken"/>.</summary>
    Reversing = 1024,
    /// <summary>Somebody is in it: the wipers go when it rains.</summary>
    Wipers = 2048,
}

/// <summary>
/// The low-poly model of every vehicle in the register, built once and shared. A mesh has one surface and one material,
/// so a multimesh of it is one draw call. Paint, wheel angle, steering and lamps come per instance, packed by
/// <see cref="Pack"/> into the multimesh custom data (or the "state" instance uniform of a MeshInstance3D).
/// </summary>
public static class Models
{
    private static readonly Dictionary<(string, VehicleLod, bool), ArrayMesh> Meshes = [];
    private static readonly Dictionary<string, float> Radii = [];
    private static ShaderMaterial? _material, _glass, _lined;
    private static ModelPack? _pack;

    public static ShaderMaterial Material => _material ??= new ShaderMaterial { Shader = GD.Load<Shader>("res://VehicleModels/vehicle.gdshader") };

    private static ShaderMaterial LinedMaterial => _lined ??= new ShaderMaterial { Shader = GD.Load<Shader>("res://VehicleModels/vehicle_lined.gdshader") };

    // up close you look through the windows into a road vehicle
    private static bool Lined(VehicleSpec spec) =>
        spec.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor or VehicleFamily.Trailer;

    /// <summary>The see-through windows: the second surface of a mesh that has them.</summary>
    public static ShaderMaterial GlassMaterial => _glass ??= new ShaderMaterial { Shader = GD.Load<Shader>("res://VehicleModels/vehicle_glass.gdshader") };

    /// <summary>The models of the JavaScript game (godot/tools/vehicle-bake).</summary>
    public static ModelPack Pack3D
    {
        get
        {
            if (_pack is not null) return _pack;
            using var file = File.OpenRead(GamePaths.DataSource("vehicles", "models.bin.gz"));
            return _pack = ModelPack.Read(file);
        }
    }

    /// <summary>0 by day, 1 at night: how bright lamps and cabin windows are.</summary>
    public static void SetNight(float night)
    {
        Material.SetShaderParameter("night", night);
        LinedMaterial.SetShaderParameter("night", night);
        GlassMaterial.SetShaderParameter("night", night);
    }

    /// <summary>
    /// Builds the meshes of every model now, behind the loading screen: the first sight of one costs up to 20 ms.
    /// </summary>
    public static void Prepare(VehicleCatalog catalog)
    {
        foreach (var spec in catalog.All)
        foreach (var lod in (ReadOnlySpan<VehicleLod>)[VehicleLod.Near, VehicleLod.Far])
        {
            Mesh(spec, lod);
            if (spec.TwoWheeled) Mesh(spec, lod, rider: true);
        }
    }

    private static readonly Dictionary<string, BodyShape> Bodies = [];

    // Tuned cars of the traffic turn up while driving: the body of every car is kept, as building its geometry again
    // held up the frame for some 30 ms.
    internal static BodyShape Body(VehicleSpec spec) =>
        Bodies.TryGetValue(spec.Id, out var body) ? body : Bodies[spec.Id] = new BodyShape(Geometry(spec, VehicleLod.Near));

    /// <summary>The shared mesh of a model. <paramref name="rider"/> puts someone on a two wheeler.</summary>
    public static ArrayMesh Mesh(VehicleSpec spec, VehicleLod lod = VehicleLod.Near, bool rider = false)
    {
        rider &= spec.TwoWheeled;
        if (!Meshes.TryGetValue((spec.Id, lod, rider), out var mesh))
            {
            Audit.AuditProbe.Loads?.Add("model " + spec.Id);
            var data = Geometry(spec, lod, rider);
            Radii[spec.Id] = data.WheelRadius;
            if (lod == VehicleLod.Near && !rider && PlateDraw.Carries(spec)) PlateDraw.Remember(spec, data);
            if (lod == VehicleLod.Near && !rider && spec.Family == VehicleFamily.Car) Bodies[spec.Id] = new BodyShape(data);
            if (lod == VehicleLod.Near && !rider && WiperShapes.Carries(spec)) WiperShapes.Add(data);
            Meshes[(spec.Id, lod, rider)] = mesh = Upload(data, lod == VehicleLod.Near && Lined(spec) ? LinedMaterial : Material);
        }
        return mesh;
    }

    /// <summary>A shared mesh built once under a key of its own.</summary>
    internal static ArrayMesh Cached(string key, Func<MeshData> make, Material? body = null)
    {
        if (!Meshes.TryGetValue((key, VehicleLod.Near, false), out var mesh)) Meshes[(key, VehicleLod.Near, false)] = mesh = Upload(make(), body);
        return mesh;
    }

    private static readonly Dictionary<string, bool> Wheeled = [];

    /// <summary>Whether the model has vertices the shader turns as a wheel or rotor; for the audit.</summary>
    public static bool HasWheels(VehicleSpec spec)
    {
        if (Wheeled.TryGetValue(spec.Id, out var known)) return known;
        var mesh = (ArrayMesh)Mesh(spec);
        var found = false;
        for (var s = 0; s < mesh.GetSurfaceCount() && !found; s++)
            foreach (var uv in mesh.SurfaceGetArrays(s)[(int)Godot.Mesh.ArrayType.TexUV].AsVector2Array())
                // the motion sits above the surface in the same number (vehicle_vertex.gdshaderinc)
                if ((int)(uv.X + 0.5f) / 32 % 16 is (int)Motion.Wheel or (int)Motion.SteeredWheel or (int)Motion.RotorUp or (int)Motion.RotorForward)
                {
                    found = true;
                    break;
                }
        return Wheeled[spec.Id] = found;
    }

    /// <summary>Radius of the driven wheels, known once a mesh of the model exists.</summary>
    public static float WheelRadius(VehicleSpec spec) => Radii.GetValueOrDefault(spec.Id, 0.32f);

    /// <summary>The radius of the wheels of a model outside the register.</summary>
    public static float ExtraWheel(string key) => Pack3D.Models[key].Wheel;
    public static float ExtraLength(string key) => Pack3D.Models[key].Length;

    /// <summary>A model of the pack that is not in the vehicle register: a rail carriage, an aircraft overhead.</summary>
    public static ArrayMesh Extra(string key, VehicleLod lod = VehicleLod.Near)
    {
        if (!Meshes.TryGetValue((key, lod, false), out var mesh))
        {
            var entry = Pack3D.Models[key];
            // carriages are lit inside: their windows are the lit kind, not glass over a black panel
            var rail = key.StartsWith("trein-");
            var data = Unpack(lod == VehicleLod.Far ? entry.Far : entry.Near, entry.Wheel, rail);
            if (rail) TurnRailWheels(data);
            if (rail && lod == VehicleLod.Near) MarkRailDoors(data);
            if (BusDisplay.Is(key)) BusDisplay.Finish(data, key, lod == VehicleLod.Far);
            LampRig.Demote(data);
            Meshes[(key, lod, false)] = mesh = Upload(data);
            Audit.AuditProbe.Loads?.Add("model " + key);
        }
        return mesh;
    }

    private static readonly Dictionary<string, BusDisplay.Spot[]> BusSpots = [];

    /// <summary>Where the displays of a bus model are, for the text on them.</summary>
    internal static BusDisplay.Spot[] Displays(string key)
    {
        if (!BusSpots.TryGetValue(key, out var spots))
        {
            var entry = Pack3D.Models[key];
            spots = BusSpots[key] = BusDisplay.Finish(Unpack(entry.Near, entry.Wheel), key);
        }
        return spots;
    }

    /// <summary>A model of the pack with one of its colours exchanged, for a shot that sees only that part.</summary>
    public static ArrayMesh Dyed(string key, Color from, Color to)
    {
        if (!Meshes.TryGetValue((key + " " + to.ToHtml(), VehicleLod.Near, false), out var mesh))
        {
            var entry = Pack3D.Models[key];
            var data = Unpack(entry.Near, entry.Wheel);
            for (var i = 0; i < data.Colors.Count; i++)
                if (data.Colors[i].ToRgba32() == from.ToRgba32()) data.Colors[i] = to;
            Meshes[(key + " " + to.ToHtml(), VehicleLod.Near, false)] = mesh = Upload(data);
        }
        return mesh;
    }

    private static MeshData Unpack(int index, float wheel, bool lit = false) => PackMesh.Unpack(Pack3D, index, wheel, lit);

    // the wheels of a carriage turn about their own axle (motion 1 of the shader)
    private static void TurnRailWheels(MeshData mesh)
    {
        var wheels = new List<(int At, float Z)>();
        for (var i = 0; i < mesh.Vertices.Count; i += 3)
        {
            Vector3 a = mesh.Vertices[i], b = mesh.Vertices[i + 1], c = mesh.Vertices[i + 2];
            var colour = mesh.Colors[i];
            if (RailWheels.Is((byte)colour.R8, (byte)colour.G8, (byte)colour.B8, Math.Min(Math.Abs(a.X), Math.Min(Math.Abs(b.X), Math.Abs(c.X))),
                    Math.Max(Math.Abs(a.X), Math.Max(Math.Abs(b.X), Math.Abs(c.X))), Math.Max(a.Y, Math.Max(b.Y, c.Y))))
                wheels.Add((i, (a.Z + b.Z + c.Z) / 3));
        }
        var axles = RailWheels.Axles(wheels.Select(w => w.Z));
        foreach (var (at, z) in wheels)
        {
            var axle = axles.MinBy(x => Math.Abs(x - z));
            for (var v = at; v < at + 3; v++)
            {
                mesh.Uv[v] = new Vector2(mesh.Uv[v].X % 32 + 32, 0);
                mesh.Uv2[v] = new Vector2(RailWheels.Axle, axle);
            }
        }
    }

    // the two halves of a sliding door of a carriage (vehicle_train.js, doorLeaf) lie 5 cm inside its side, a plane of
    // their own: they become the leaves the shader slides apart (part 5, the way in the pivot), with their seam
    private static void MarkRailDoors(MeshData mesh)
    {
        const float Leaf = 1.4f;
        static bool Flat(Vector3 a, Vector3 b, Vector3 c) =>
            MathF.Abs(MathF.Abs(a.X) - Leaf) < 0.002f && MathF.Abs(MathF.Abs(b.X) - Leaf) < 0.002f && MathF.Abs(MathF.Abs(c.X) - Leaf) < 0.002f;
        var leaves = new List<(int At, float From, float To, float Bottom, float Top)>();
        for (var i = 0; i < mesh.Vertices.Count; i += 3)
        {
            Vector3 a = mesh.Vertices[i], b = mesh.Vertices[i + 1], c = mesh.Vertices[i + 2];
            if (Flat(a, b, c)) leaves.Add((i, MathF.Min(a.Z, MathF.Min(b.Z, c.Z)), MathF.Max(a.Z, MathF.Max(b.Z, c.Z)),
                MathF.Min(a.Y, MathF.Min(b.Y, c.Y)), MathF.Max(a.Y, MathF.Max(b.Y, c.Y))));
        }
        // one doorway: everything that touches or nearly touches along the train
        var doors = new List<(float From, float To, float Bottom, float Top)>();
        foreach (var l in leaves.OrderBy(l => l.From))
            if (doors.Count > 0 && l.From <= doors[^1].To + 0.1f)
                doors[^1] = (doors[^1].From, MathF.Max(doors[^1].To, l.To), MathF.Min(doors[^1].Bottom, l.Bottom), MathF.Max(doors[^1].Top, l.Top));
            else doors.Add((l.From, l.To, l.Bottom, l.Top));
        for (var i = 0; i < mesh.Vertices.Count; i += 3)
        {
            var centre = (mesh.Vertices[i] + mesh.Vertices[i + 1] + mesh.Vertices[i + 2]) / 3;
            if (MathF.Abs(centre.X) < Leaf - 0.002f) continue;
            var flat = Flat(mesh.Vertices[i], mesh.Vertices[i + 1], mesh.Vertices[i + 2]);
            foreach (var door in doors)
            {
                var middle = (door.From + door.To) / 2;
                // the dark seam in the middle goes along with the halves
                var seam = centre.Y > door.Bottom && centre.Y < door.Top;
                for (var v = i; v < i + 3 && seam; v++) seam = MathF.Abs(mesh.Vertices[v].Z - middle) < 0.02f;
                if (!seam && !(flat && centre.Z > door.From && centre.Z < door.To)) continue;
                for (var v = i; v < i + 3; v++)
                {
                    mesh.Uv[v] += new Vector2(512 * 5, 0);
                    mesh.Uv2[v] = new Vector2(0, centre.Z < middle ? -1 : 1);
                }
                break;
            }
        }
    }

    // what hangs below the belly of an aircraft is its landing gear: the shader folds that part up (code part 6)
    private static void MarkGear(MeshData mesh)
    {
        for (var i = 0; i < mesh.Vertices.Count; i += 3)
        {
            if (Math.Max(mesh.Vertices[i].Y, Math.Max(mesh.Vertices[i + 1].Y, mesh.Vertices[i + 2].Y)) > GearTop) continue;
            for (var v = i; v < i + 3; v++) mesh.Uv[v] += new Vector2(512 * 6, 0);
        }
    }

    private const float GearTop = 0.86f;

    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, DoorPlan[]> Plans = new();

    /// <summary>The doors of a model, read from its mesh.</summary>
    internal static DoorPlan[] Doors(VehicleSpec spec) =>
        Plans.TryGetValue(spec.Id, out var plans) ? plans : Plans.GetOrAdd(spec.Id, DoorShapes.Plan(spec, Raw(spec, VehicleLod.Near, false)));

    /// <summary>The model with the doors that do not stand open shut in it (a bit per door of <see cref="Doors"/>).</summary>
    public static ArrayMesh Opened(VehicleSpec spec, int open) =>
        // the doors that stand open in the low four bits, the code of the bonnet and boot above them
        Cached($"{spec.Id}|open{open}", () => OpenedData(spec, open), Lined(spec) ? LinedMaterial : Material);

    private static readonly Dictionary<string, Task<MeshData>> Making = [];

    /// <summary>
    /// <see cref="Opened"/> without holding up the frame: the triangles are put together on a worker (some 70 ms for
    /// a car, at the first door that a crash springs), and null is returned until they are there.
    /// </summary>
    public static ArrayMesh? OpenedWhenReady(VehicleSpec spec, int open)
    {
        var key = $"{spec.Id}|open{open}";
        if (Meshes.TryGetValue((key, VehicleLod.Near, false), out var mesh)) return mesh;
        if (!Making.TryGetValue(key, out var making))
        {
            // the pack is read on the game thread, once
            _ = Pack3D;
            Making[key] = Task.Run(() => OpenedData(spec, open));
            return null;
        }
        if (!making.IsCompleted) return null;
        Making.Remove(key);
        return Cached(key, () => making.GetAwaiter().GetResult(), Lined(spec) ? LinedMaterial : Material);
    }

    private static MeshData OpenedData(VehicleSpec spec, int open) =>
        PanelShapes.Apply(Lids(spec), DoorShapes.Opened(Raw(spec, VehicleLod.Near, false), Doors(spec), open & 15), open >> 4);

    /// <summary>A bonnet or hatch by itself, in the colour of its car, around its own middle and lying flat: what a crash throws off.</summary>
    public static ArrayMesh Loose(VehicleSpec spec, PanelKind kind, Color paint) => LoosePanels.GetOrAdd((spec.Id, kind, paint), key =>
    {
        var data = PanelShapes.Solid(Lids(spec), Raw(spec, VehicleLod.Near, false), kind);
        // a model that has no such lid throws nothing
        if (data.Vertices.Count == 0) return new ArrayMesh();
        var middle = data.Vertices.Aggregate(Vector3.Zero, (sum, v) => sum + v) / Math.Max(1, data.Vertices.Count);
        var normal = data.Normals.Aggregate(Vector3.Zero, (sum, n) => sum + (n.Y > 0 ? n : Vector3.Zero)).Normalized();
        if (normal.LengthSquared() < 0.5f) normal = Vector3.Up;
        var flat = new Basis(new Quaternion(normal, Vector3.Up));
        var tool = new SurfaceTool();
        tool.Begin(Godot.Mesh.PrimitiveType.Triangles);
        for (var i = 0; i < data.Vertices.Count; i++)
        {
            var colour = (int)data.Uv[i].X % 32 == (int)VehicleModels.Surface.Paint ? data.Colors[i] * paint : data.Colors[i];
            tool.SetColor(new Color(colour, 1));
            tool.SetNormal(flat * data.Normals[i]);
            tool.AddVertex(flat * (data.Vertices[i] - middle));
        }
        return tool.Commit();
    });

    private static readonly System.Collections.Concurrent.ConcurrentDictionary<(string, PanelKind, Color), ArrayMesh> LoosePanels = new();

    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, PanelPlan> LidPlans = new();

    private static PanelPlan Lids(VehicleSpec spec) => LidPlans.GetOrAdd(spec.Id, _ => PanelPlan.Of(spec, Raw(spec, VehicleLod.Near, false)));

    /// <summary>One door of a model as a mesh of its own, placed by <see cref="DoorShapes.Swung"/>.</summary>
    public static ArrayMesh Leaf(VehicleSpec spec, int door) =>
        Cached($"{spec.Id}|leaf{door}", () => DoorShapes.Leaf(Raw(spec, VehicleLod.Near, false), Doors(spec), door), Lined(spec) ? LinedMaterial : Material);

    /// <summary>The triangles of a model as it is drawn: close by, one with doors is put together from its shell and doors.</summary>
    public static MeshData Geometry(VehicleSpec spec, VehicleLod lod, bool rider = false)
    {
        var data = Raw(spec, lod, rider);
        return lod == VehicleLod.Near && !rider && Doors(spec) is { Length: > 0 } plans ? DoorShapes.Opened(data, plans, 0) : data;
    }

    /// <summary>
    /// The triangles of a model, without touching the engine: that of the JavaScript game, and for the few the
    /// JavaScript game does not have (kipper, speedboat) built here.
    /// </summary>
    private static MeshData Raw(VehicleSpec spec, VehicleLod lod, bool rider)
    {
        if (Pack3D.Models.TryGetValue(spec.Id, out var entry))
        {
            var far = lod == VehicleLod.Far;
            var index = rider && entry.Rider is { } near ? (far ? entry.RiderFar ?? near : near) : far ? entry.Far : entry.Near;
            var mesh = Unpack(index, entry.Wheel);
            DoorShapes.Tidy(spec, mesh);
            if (spec.Family == VehicleFamily.Plane)
            {
                MarkGear(mesh);
                if (!far) mesh.Add(CraftShapes.PlaneCockpit());
            }
            if (BusDisplay.Is(spec.Id)) BusDisplay.Finish(mesh, spec.Id, far);
            if (spec.Id == "maaidorser")
            {
                WidenHeader(mesh);
                mesh = OpenCab(mesh, (float)spec.Length / 2);
            }
            if (spec.Id is "taxi" or "nachtbraker") MirrorRoofSign(mesh);
            if (spec.Family == VehicleFamily.Boat && !far) mesh.Add(CraftShapes.Gear(spec));
            Lamped(mesh, spec, far);
            return mesh;
        }
        var b = new MeshBuilder(lod == VehicleLod.Far);
        var id = spec.Id;
        float length = (float)spec.Length, width = (float)spec.Width, hl = length / 2;
        switch (spec.Family)
        {
            case VehicleFamily.Car: Car(b, id, length, width, hl); break;
            case VehicleFamily.Truck when TrafficRigs.Semi(id): TrailerShapes.Unit(b, id, length, width); break;
            case VehicleFamily.Truck when id == "verhuiswagen": TrailerShapes.Removal(b, length, width); break;
            case VehicleFamily.Truck: HeavyShapes.Truck(b, length, width, id == "tankwagen"); break;
            case VehicleFamily.Bus: HeavyShapes.Bus(b, length, width); break;
            case VehicleFamily.Tractor when id == "maaidorser": HeavyShapes.Combine(b, length, width); break;
            case VehicleFamily.Tractor when id == "laadmachine": HeavyShapes.Loader(b, length, width); break;
            case VehicleFamily.Tractor: HeavyShapes.Tractor(b, length, width); break;
            case VehicleFamily.Trailer: HeavyShapes.Trailer(b, id, length, width, (float)spec.Axle); break;
            case VehicleFamily.Motorcycle: TwoWheelShapes.Motorcycle(b, id, length, width, rider); break;
            case VehicleFamily.Scooter when length < 1.4f: TwoWheelShapes.Step(b, length, width, rider); break;
            case VehicleFamily.Scooter: TwoWheelShapes.Moped(b, length, width, id == "pruttelaar", rider); break;
            case VehicleFamily.Bicycle: TwoWheelShapes.Bicycle(b, id, length, width, rider); break;
            case VehicleFamily.Boat: CraftShapes.Boat(b, id, length, width); break;
            case VehicleFamily.Plane: CraftShapes.Plane(b, length, width); break;
            case VehicleFamily.Helicopter: CraftShapes.Helicopter(b, length, width); break;
        }
        Lamped(b.Data, spec, lod == VehicleLod.Far);
        return b.Data;
    }

    // the header of the pack is no wider than the wheels; a real one cuts well beyond them, or the wheels flatten the grain
    private const float HeaderFrom = 2.6f, HeaderTop = 2.0f, HeaderWider = 1.5f;

    private static void WidenHeader(MeshData mesh)
    {
        for (var i = 0; i + 2 < mesh.Vertices.Count; i += 3)
        {
            // the painted parts are the feeder house, which stays as it is
            if ((int)(mesh.Uv[i].X + 0.5f) % 32 == (int)VehicleModels.Surface.Paint) continue;
            if (Enumerable.Range(i, 3).Any(k => mesh.Vertices[k].Z < HeaderFrom || mesh.Vertices[k].Y > HeaderTop)) continue;
            for (var k = i; k < i + 3; k++) mesh.Vertices[k] *= new Vector3(HeaderWider, 1, 1);
        }
    }

    // the cab of the pack is filled with a dark dummy and a block in front of it, which swallow the real driver: out with
    // them, in with a chair and a column
    private static MeshData OpenCab(MeshData mesh, float half)
    {
        var kept = new MeshData { WheelRadius = mesh.WheelRadius };
        for (var i = 0; i + 2 < mesh.Vertices.Count; i += 3)
        {
            var c = mesh.Colors[i];
            var middle = (mesh.Vertices[i] + mesh.Vertices[i + 1] + mesh.Vertices[i + 2]) / 3;
            if (c.R8 == 38 && c.G8 == 46 && c.B8 is 53 or 50 && middle.Y > 2 && Math.Abs(middle.X) < 0.5f) continue;
            for (var k = i; k < i + 3; k++)
            {
                kept.Vertices.Add(mesh.Vertices[k]);
                kept.Normals.Add(mesh.Normals[k]);
                kept.Colors.Add(mesh.Colors[k]);
                kept.Uv.Add(mesh.Uv[k]);
                kept.Uv2.Add(mesh.Uv2[k]);
            }
        }
        var chair = new MeshBuilder(false);
        var dark = Color.Color8(38, 46, 53);
        var seat = half - 1.95f;
        chair.Box(new Vector3(0.5f, 0.12f, 0.45f), new Vector3(0, 2.4f, seat - 0.05f), dark);
        chair.Box(new Vector3(0.5f, 0.6f, 0.1f), new Vector3(0, 2.75f, seat - 0.33f), dark);
        chair.Box(new Vector3(0.1f, 0.7f, 0.1f), new Vector3(0, 2.75f, seat + 0.62f), dark);
        kept.Add(chair.Data);
        return kept;
    }

    // the letters on the front of the pack's roof sign miss half their strokes: the front gets those of the back,
    // turned half round the middle of the sign
    private static void MirrorRoofSign(MeshData mesh)
    {
        const float Above = 1.45f;
        var letters = new List<int>();
        for (var i = 0; i + 2 < mesh.Vertices.Count; i += 3)
            if ((int)(mesh.Uv[i].X + 0.5f) % 32 == (int)VehicleModels.Surface.Paint &&
                mesh.Vertices[i].Y > Above && mesh.Vertices[i + 1].Y > Above && mesh.Vertices[i + 2].Y > Above) letters.Add(i);
        if (letters.Count == 0) return;
        var depths = letters.SelectMany(i => new[] { mesh.Vertices[i].Z, mesh.Vertices[i + 1].Z, mesh.Vertices[i + 2].Z }).ToArray();
        var middle = (depths.Min() + depths.Max()) / 2;
        var kept = new MeshData { WheelRadius = mesh.WheelRadius };
        void Copy(int k, bool turned)
        {
            var (v, n) = (mesh.Vertices[k], mesh.Normals[k]);
            kept.Vertices.Add(turned ? new Vector3(-v.X, v.Y, 2 * middle - v.Z) : v);
            kept.Normals.Add(turned ? new Vector3(-n.X, n.Y, -n.Z) : n);
            kept.Colors.Add(mesh.Colors[k]);
            kept.Uv.Add(mesh.Uv[k]);
            kept.Uv2.Add(mesh.Uv2[k]);
        }
        var front = letters.Where(i => mesh.Vertices[i].Z > middle).ToHashSet();
        for (var i = 0; i + 2 < mesh.Vertices.Count; i += 3)
            if (!front.Contains(i))
                for (var k = i; k < i + 3; k++) Copy(k, false);
        foreach (var i in letters.Where(i => !front.Contains(i)))
            for (var k = i; k < i + 3; k++) Copy(k, true);
        mesh.Vertices.Clear(); mesh.Normals.Clear(); mesh.Colors.Clear(); mesh.Uv.Clear(); mesh.Uv2.Clear();
        mesh.Add(kept);
    }

    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, LampLayout> Layouts = new();

    private static void Lamped(MeshData data, VehicleSpec spec, bool far)
    {
        var units = LampRig.Apply(data, spec, far);
        if (!far) Layouts[spec.Id] = LampLayout.Of(data, units);
    }

    /// <summary>Where the lamps of this model are, read from its mesh.</summary>
    internal static LampLayout Lamps(VehicleSpec spec)
    {
        if (Layouts.TryGetValue(spec.Id, out var layout)) return layout;
        Geometry(spec, VehicleLod.Near);
        return Layouts.GetValueOrDefault(spec.Id) ?? Layouts.GetOrAdd(spec.Id, new LampLayout([], [], null, null));
    }

    private static void Car(MeshBuilder b, string id, float length, float width, float hl)
    {
        switch (id)
        {
            case "politie": RoadShapes.Police(b, length, width); break;
            case "ambulance": RoadShapes.Ambulance(b, length, width); break;
            case "fjordfrituur": RoadShapes.Foodtruck(b, length, width); break;
            case "quad": RoadShapes.Quad(b, length, width); break;
            case "klusbus" or "pakezel" or "bezorgbus" or "wendbus" or "poen": RoadShapes.Van(b, length, width); break;
            case "klusbus-ladders":
                RoadShapes.Van(b, length, width);
                TrailerShapes.Ladders(b, CarProfile.Van(hl).Roof, length, width);
                break;
            case "trekkerlimo":
                // a stretched limousine on big farm wheels at the back
                var limo = CarProfile.Sedan(hl) with { XD = -hl + 0.7f, XC = -hl + 1.0f, XB = hl - 2.4f, XA = hl - 1.8f, Wheel = 0.45f, Roof = 1.6f, Rear = -hl + 1.6f };
                RoadShapes.Car(b, limo, length, width, boxy: true, chromeGrille: true);
                foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Wheel(s * (width / 2 + 0.1f), 0.75f, -hl + 1.6f, 0.75f, 0.3f);
                break;
            case "taxi" or "nachtbraker":
                var taxi = CarProfile.Sedan(hl);
                RoadShapes.Car(b, taxi, length, width);
                RoadShapes.TaxiSign(b, taxi);
                break;
            case "statig" or "kanselier" or "regent":
                var sedan = CarProfile.Sedan(hl);
                if (id == "statig") sedan = sedan with { Roof = 1.52f, XC = -hl + 1.1f };
                RoadShapes.Car(b, sedan, length, width, boxy: id == "statig", chromeGrille: id != "statig");
                break;
            case "koopman" or "stationair": RoadShapes.Car(b, CarProfile.Wagon(hl), length, width, boxy: id == "stationair"); break;
            case "landjonker" or "borgheer": RoadShapes.Car(b, CarProfile.Suv(hl), length, width, boxy: true, chromeGrille: id == "borgheer"); break;
            case "laadbak" or "akkerbaas": RoadShapes.Car(b, CarProfile.Pickup(hl), length, width, boxy: true, chromeGrille: id == "akkerbaas"); break;
            case "wervelwind" or "raket":
                RoadShapes.Car(b, CarProfile.Sport(hl), length, width);
                if (id == "raket") b.Paint(new Vector3(width * 0.8f, 0.06f, 0.3f), new Vector3(0, 1.04f, -hl + 0.2f), 0.7f);
                break;
            default:
                var hatch = CarProfile.Hatch(hl);
                if (id == "knakker") hatch = hatch with { Roof = 1.55f };
                if (id == "pienter") hatch = hatch with { XA = hl - 0.8f, XB = hl - 1.6f };
                RoadShapes.Car(b, hatch, length, width, boxy: id is "escapade" or "roestbak");
                if (id != "roestbak" || b.Far) break;
                var rust = Hex(0x7a4522);
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                {
                    b.Box(new Vector3(0.012f, 0.16f, 0.5f), new Vector3(s * (width / 2 + 0.004f), 0.48f, 0.3f * s), rust);
                    b.Box(new Vector3(0.012f, 0.2f, 0.24f), new Vector3(s * (width / 2 + 0.004f), 0.72f, -hl + 0.35f), rust);
                }
                break;
        }
    }

    // the windows go in a surface of their own, the only one that is blended
    private static ArrayMesh Upload(MeshData data, Material? body = null)
    {
        var mesh = new ArrayMesh();
        Surface(mesh, data, false, body ?? Material);
        Surface(mesh, data, true, GlassMaterial);
        return mesh;
    }

    private static void Surface(ArrayMesh mesh, MeshData data, bool glass, Material material)
    {
        var picked = new List<int>(data.Vertices.Count);
        for (var i = 0; i < data.Vertices.Count; i++)
            if (data.Colors[i].A < 0.99f == glass) picked.Add(i);
        if (picked.Count == 0) return;
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Godot.Mesh.ArrayType.Max);
        arrays[(int)Godot.Mesh.ArrayType.Vertex] = picked.Select(i => data.Vertices[i]).ToArray();
        arrays[(int)Godot.Mesh.ArrayType.Normal] = picked.Select(i => data.Normals[i]).ToArray();
        arrays[(int)Godot.Mesh.ArrayType.Color] = picked.Select(i => data.Colors[i]).ToArray();
        arrays[(int)Godot.Mesh.ArrayType.TexUV] = picked.Select(i => data.Uv[i]).ToArray();
        arrays[(int)Godot.Mesh.ArrayType.TexUV2] = picked.Select(i => data.Uv2[i]).ToArray();
        mesh.AddSurface(Godot.Mesh.PrimitiveType.Triangles, arrays);
        mesh.SurfaceSetMaterial(mesh.GetSurfaceCount() - 1, material);
    }

    /// <summary>
    /// Per instance state as the shader reads it: paint as one 24 bit number, wheel or rotor angle, steering angle
    /// (positive is to the left) and the lights plus one, so zero means "not set".
    /// </summary>
    public static Color Pack(Color paint, VehicleLights lights = VehicleLights.None, float spin = 0, float steer = 0, int arm = 0, int wear = 0, int loose = 0)
    {
        if (!Instancing.Colours) return Whole(paint, lights, spin, steer, arm, wear, loose);
        var half = HalfState.Pack(paint.R8, paint.G8, paint.B8, (int)lights, (int)Broken(lights), Turned(spin), Wheel(steer), loose);
        return new(half.R, half.G, half.B, half.A);
    }

    private static int Turned(float spin) => (int)(Mathf.PosMod(spin, 2 * Mathf.Tau) / (2 * Mathf.Tau) * 1024) & 1023;

    private static int Wheel(float steer) => Math.Clamp((int)MathF.Round(steer * 80) + 128, 0, 255);

    private static Color Whole(Color paint, VehicleLights lights, float spin, float steer, int arm, int wear, int loose)
    {
        // every channel a whole number below 2^24, so a float keeps it exactly (vehicle_vertex.gdshaderinc)
        var broken = (int)Broken(lights);
        var (turned, wheel) = (Turned(spin), Wheel(steer));
        return new(paint.R8 * 65536 + paint.G8 * 256 + paint.B8, turned + 1024 * (wear & 127) + 131072 * (broken >> 8) + 2097152 * (int)Flat(lights),
            wheel + 256 * (loose & 255) + 65536 * (broken & 255), ((int)lights & 0xfff) + 1 + 4096 * (arm & 4095));
    }

    /// <summary>Vehicle lights carry the broken lamps above their own bits, so they travel with them to every draw.</summary>
    public static VehicleLights With(VehicleLights lights, LampParts broken) => lights | (VehicleLights)((int)broken << 16);

    public static LampParts Broken(VehicleLights lights) => (LampParts)(((int)lights >> 16) & (int)LampParts.All);

    /// <summary>The flat tyre rides along in the lights too, above the broken lamps.</summary>
    public static VehicleLights With(VehicleLights lights, FlatWheel flat) => lights | (VehicleLights)((int)flat << FlatShift);

    public static FlatWheel Flat(VehicleLights lights) => (FlatWheel)(((int)lights >> FlatShift) & 7);

    private const int FlatShift = 28;

    /// <summary>The loader's arm and bucket as <see cref="Pack"/> takes them.</summary>
    public static int ArmCode(double lift, double tilt) => VehicleWear.ArmCode(lift, tilt);

    /// <summary>For a single MeshInstance3D; a multimesh takes <see cref="Pack"/> as custom data.</summary>
    public static void Apply(GeometryInstance3D instance, Color paint, VehicleLights lights = VehicleLights.None, float spin = 0, float steer = 0)
    {
        var s = Whole(paint, lights, spin, steer, 0, 0, 0);
        instance.SetInstanceShaderParameter("state", new Vector4(s.R, s.G, s.B, s.A));
    }

    /// <summary>The load on an open trailer, one shared mesh per model and cargo.</summary>
    public static ArrayMesh Load(VehicleSpec spec, Cargo cargo)
    {
        var key = ($"{spec.Id}|load{(int)cargo}", VehicleLod.Near, false);
        if (!Meshes.TryGetValue(key, out var mesh))
        {
            var b = new MeshBuilder(false);
            TrailerShapes.Load(b, spec.Id, cargo, (float)spec.Length, (float)spec.Width, (float)spec.Axle);
            Meshes[key] = mesh = Upload(b.Data);
        }
        return mesh;
    }

    /// <summary>Which model and paint an anonymous traffic vehicle gets; stable for one variant number.</summary>
    public static (string Id, Color Paint) Traffic(bool bicycle, int variant)
    {
        var look = TrafficLooks.Of(bicycle, variant);
        return (look.Model, PaintColor(look.Paint));
    }

    /// <summary>The model of the car of a police unit.</summary>
    public static string PoliceModel(long unit) => Gde.Police.PoliceRules.CarModel(unit);

    /// <summary>A paint as <see cref="Vehicle.Paint"/> counts them.</summary>
    public static Color PaintColor(int paint) => Hex((uint)TrafficLooks.Colour(paint));

    /// <summary>How the damage of a vehicle shows.</summary>
    public static VehicleLights Damage(Vehicle vehicle) =>
        (VehicleLights)(VehicleWear.Damage(vehicle) * (int)VehicleLights.Dented1) | (vehicle.Wrecked ? VehicleLights.Off : VehicleLights.None);

    /// <summary>The added parts of an upgraded vehicle, one shared mesh per model and set of parts.</summary>
    public static ArrayMesh Kit(VehicleSpec spec, TuningParts parts)
    {
        var key = ($"{spec.Id}|kit{(int)parts}", VehicleLod.Near, false);
        if (!Meshes.TryGetValue(key, out var mesh)) Meshes[key] = mesh = Upload(TuningKit.Geometry(spec, parts));
        return mesh;
    }

    /// <summary>The parts of one look, one shared mesh per model and look.</summary>
    public static ArrayMesh Look(VehicleSpec spec, string look)
    {
        var key = ($"{spec.Id}|look{look}", VehicleLod.Near, false);
        if (!Meshes.TryGetValue(key, out var mesh)) Meshes[key] = mesh = Upload(LookKit.Geometry(spec, look));
        return mesh;
    }

    public static readonly Color DefaultGlider = new("f3f0e6");

    /// <summary>The colour of this vehicle: its own paint, else that of the model.</summary>
    public static Color PaintOf(Vehicle vehicle) => vehicle.Paint > 0 ? PaintColor(vehicle.Paint) : DefaultPaint(vehicle.Spec);

    /// <summary>The colour a model has when nothing else says otherwise.</summary>
    public static Color DefaultPaint(VehicleSpec spec) => new(spec.Id switch
    {
        "politie" => "eceae4",
        "ambulance" => "f1d21c",
        "escapade" => "a11f1f",
        "taxi" or "nachtbraker" => "23262a",
        "poen" => "4a4d52",
        "fjordfrituur" => "2f6fb0",
        "trekkerlimo" => "1b1c1f",
        "tankwagen" => "1d4f9c",
        "trekker" => "3f7d3a",
        "trekker-klein" => "c8782a",
        "trekker-groot" => "2f6fa8",
        "maaidorser" => "c43d2b",
        "bietenrooier" => "d97f1e",
        "laadmachine" => "e0a92b",
        "stadsbus" => "132a44",
        "midibus" => "0f3a4a",
        "quad" => "b8322a",
        "politieboot" => "e8e6e0",
        "wiekenwubbo" => "c94b3a",
        "kist" or "caravan" or "aanhanger-gesloten" or "oplegger" or "koeloplegger" or "boottrailer" => "e8e6e0",
        _ => (TrafficLooks.OwnColour(spec.Id) ?? TrafficLooks.Paints[Stable(spec.Id) % TrafficLooks.Standard]).ToString("x6"),
    });

    private static int Stable(string text)
    {
        var sum = 0;
        foreach (var c in text) sum = (sum * 31 + c) & 0xffffff;
        return sum;
    }
}
