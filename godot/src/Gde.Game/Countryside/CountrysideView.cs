using Gde.Core;
using Gde.Game.Characters;
using Gde.Countryside;
using Gde.World;
using Gde.Economy;
using Gde.Game.Driving;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Countryside;

/// <summary>
/// Draws the countryside: animals near by with skeleton and clips, further ones as multimeshes, the crops of the fields
/// around the camera's focus and the farmers at work. Positions come from the simulation and are eased between ticks.
/// </summary>
public partial class CountrysideView : Node3D
{
    private const int MaxSkinned = 32, MaxStill = 256, MaxCrops = 8000;
    // beyond CropNear only every other row and plant, a bit wider
    private const double SkinnedReach = 45, CropReach = 110, CropNear = 55;
    // past CropReach the fields are drawn as clumps of several plants (CropMeshes.Mass)
    private const double MassReach = 280;
    private const int MaxMass = 9000;

    private sealed class Figure
    {
        public Node3D Root = null!;
        public Skeleton3D Skeleton = null!;
        public AnimationPlayer Player = null!;
        public AnimalKind Kind;
        public int Coat;
        public string Clip = "";
        public int Frame;
    }

    private readonly CountrysideSystem _system;
    private readonly CountrysideData _data;
    private readonly AnimalMeshes _meshes;
    private readonly Func<double, double, float> _height;
    private readonly AnimalView[] _animals = new AnimalView[512];
    private readonly FarmerView[] _farmers = new FarmerView[32];
    private readonly Dictionary<int, (double X, double Y, double Heading)> _shown = [];
    private readonly Dictionary<int, Figure> _figures = [];
    private readonly Dictionary<(AnimalKind, int), Stack<Figure>> _spare = [];
    private readonly Dictionary<(AnimalKind, int), MultiMesh> _still = [];
    // the step of the animals that are drawn without a rig
    private readonly Dictionary<int, float> _steps = [];
    private readonly Dictionary<(AnimalKind, int), int> _counts = [];
    private readonly List<Parcel> _parcels = [];
    private readonly List<int> _stale = [];
    // the machines that are too far off to be vehicles of the simulation, with rolling and steering wheels, the
    // implement at work and somebody in the seat
    private VehicleFleet _machines = null!;
    private TractorGearView _gear = null!;
    private const double MachineSight = 600, MachineShadows = 120;
    // the farmers on foot, in the work clothes of the wardrobe
    private CharacterRenderer _people = null!;
    private readonly Dictionary<int, (double X, double Y)> _stood = [];
    private readonly Dictionary<(string, int), MultiMesh> _crops = [];
    private readonly Dictionary<(string, int), int> _cropCounts = [];
    private readonly Dictionary<(string, int), MultiMesh?> _mass = [];
    private readonly Dictionary<(string, int), int> _massCounts = [];
    private FieldDecor _decor = null!;
    private double _cropTimer;
    private double _originX, _originY;
    private int _frame;

    /// <summary>The animal models, shared with whoever else walks a dog or rides a horse.</summary>
    public AnimalMeshes Meshes => _meshes;

    public CountrysideView(CountrysideSystem system, CountrysideData data, string modelDirectory, Func<double, double, float>? height = null)
    {
        (_system, _data) = (system, data);
        _meshes = new AnimalMeshes(modelDirectory);
        _height = height ?? ((_, _) => 0);
    }

    public override void _Ready()
    {
        var material = new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.9f };
        _machines = new VehicleFleet(this, ModelRegister.Vehicles) { MaxDistance = (float)MachineSight };
        // a field is watched from further off than a yard: no plough or farmer that pops in
        AddChild(_gear = new TractorGearView { Reach = 300 });
        _decor = new FieldDecor(this, _height) { Bought = p => Bought?.Invoke(p) == true };
        AddChild(_people = CharacterRenderer.CreateStreet(Characters.StreetChannel.Countryside));
        _machines.Riders = _people;
        // the models of the animals now, not when the first cow of a kind comes into view
        foreach (var kind in Enum.GetValues<AnimalKind>()) _meshes.Still(kind);
    }

    /// <summary>
    /// One standing animal as the herds are drawn, for the warm-up: the first far cow otherwise compiles its shader
    /// during play (a frame of half a second).
    /// </summary>
    public Node3D WalkerPreview()
    {
        var walker = Walker(_meshes.Still(AnimalKind.Cow), 0.7f, 1);
        walker.Multimesh.SetInstanceTransform(0, Transform3D.Identity);
        walker.Multimesh.VisibleInstanceCount = 1;
        return walker;
    }

    private MultiMesh AddWalker(Mesh mesh, float legTop)
    {
        var walker = Walker(mesh, legTop, MaxStill);
        AddChild(walker);
        return walker.Multimesh;
    }

    private static MultiMeshInstance3D Walker(Mesh mesh, float legTop, int capacity)
    {
        var material = new ShaderMaterial { Shader = GD.Load<Shader>("res://Countryside/herd_walk.gdshader") };
        material.SetShaderParameter("leg_top", legTop);
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours, Mesh = mesh, InstanceCount = capacity, VisibleInstanceCount = 0 };
        Instancing.Whiten(multi);
        return new MultiMeshInstance3D { Multimesh = multi, MaterialOverride = material, CustomAabb = new Aabb(new Vector3(-2000, -20, -2000), new Vector3(4000, 100, 4000)) };
    }

    private MultiMesh Add(Mesh mesh, int capacity)
    {
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = capacity, VisibleInstanceCount = 0 };
        AddChild(new MultiMeshInstance3D { Multimesh = multi, CustomAabb = new Aabb(new Vector3(-2000, -20, -2000), new Vector3(4000, 100, 4000)) });
        return multi;
    }

    /// <summary>Call every frame with the floating origin of the scene and the point the camera looks at.</summary>
    public void Update(double originX, double originY, double focusX, double focusY, double delta)
    {
        var moved = originX != _originX || originY != _originY;
        (_originX, _originY) = (originX, originY);
        _frame++;
        DrawAnimals(focusX, focusY, delta);
        DrawFarmers(focusX, focusY, delta);
        _decor.Update(_system, originX, originY, focusX, focusY, _day, Hour, Wetness);
        _cropTimer -= delta;
        if (_cropTimer <= 0 || moved)
        {
            _cropTimer = 1;
            DrawCrops(focusX, focusY);
        }
    }

    private Vector3 Place(double x, double y) => new((float)(x - _originX), _height(x, y), (float)(y - _originY));

    private void DrawAnimals(double focusX, double focusY, double delta)
    {
        var n = _system.CopyTo(_animals);
        _counts.Clear();
        var skinned = 0;
        var blend = Math.Min(1, delta * 15);
        for (var i = 0; i < n; i++)
        {
            var a = _animals[i];
            var shown = _shown.TryGetValue(a.Id, out var was) && Math.Abs(was.X - a.X) < 8 && Math.Abs(was.Y - a.Y) < 8
                ? (was.X + (a.X - was.X) * blend, was.Y + (a.Y - was.Y) * blend, was.Heading + Math.IEEERemainder(a.Heading - was.Heading, Math.Tau) * blend)
                : (a.X, a.Y, a.Heading);
            _shown[a.Id] = shown;
            var at = Place(shown.Item1, shown.Item2);
            // lying down: sunk into the grass; a horse dozes on its legs
            if (a.State == AnimalState.Rest && a.Kind != AnimalKind.Horse) at.Y -= (float)_data.Animals[(int)a.Kind].Shoulder * a.Size * 0.35f;
            var basis = new Basis(Vector3.Up, (float)-shown.Item3);
            var near = Math.Abs(a.X - focusX) < SkinnedReach && Math.Abs(a.Y - focusY) < SkinnedReach;
            var walking = a.Speed > 0.05 && a.State != AnimalState.Rest;
            // a rig without a walk would slide: that one walks as the still meshes do
            if (near && skinned < MaxSkinned && FigureFor(a) is { } figure && (!walking || figure.Player.HasAnimation("walk")))
            {
                skinned++;
                figure.Frame = _frame;
                figure.Root.Transform = new Transform3D(basis.Scaled(Vector3.One * a.Size), at);
                Animate(figure, a);
                Watch(figure, a, shown.Item1, shown.Item2, at.Y, focusX, focusY);
                continue;
            }
            // drawn as a still shape: one that travels near by slides
            if (Audit.AuditProbe.Movers is { } movers && Math.Abs(a.X - focusX) < 60 && Math.Abs(a.Y - focusY) < 60)
                movers.Add(new(("animal", a.Id), a.Kind.ToString(), shown.Item1, shown.Item2, at.Y, [0f]));
            var key = (a.Kind, CoatOf(a));
            if (!_still.TryGetValue(key, out var multi))
                _still[key] = multi = AddWalker(a.Kind == AnimalKind.Horse && _meshes.HorseOf(key.Item2) is { } horse ? horse.Still : _meshes.Still(a.Kind),
                    (float)_data.Animals[(int)a.Kind].Shoulder * 0.55f);
            var count = _counts.GetValueOrDefault(key);
            if (count >= MaxStill) continue;
            var step = _steps.GetValueOrDefault(a.Id);
            if (walking) _steps[a.Id] = step = WalkStep.Advance(step, a.Speed * delta, _data.Animals[(int)a.Kind].Shoulder * a.Size);
            // a hare goes in hops
            if (walking && a.Kind == AnimalKind.Hare) at.Y += Math.Abs(MathF.Sin(step / 2)) * 0.18f;
            multi.SetInstanceTransform(count, new Transform3D(basis.Scaled(Vector3.One * a.Size), at));
            multi.SetInstanceCustomData(count, new Color(walking ? 1 : 0, step, 0, 0));
            _counts[key] = count + 1;
        }
        foreach (var (key, multi) in _still) multi.VisibleInstanceCount = _counts.GetValueOrDefault(key);

        _stale.Clear();
        foreach (var (id, figure) in _figures)
            if (figure.Frame != _frame) _stale.Add(id);
        foreach (var id in _stale)
        {
            var figure = _figures[id];
            _figures.Remove(id);
            figure.Root.Visible = false;
            figure.Player.Pause();
            if (!_spare.TryGetValue((figure.Kind, figure.Coat), out var stack)) _spare[(figure.Kind, figure.Coat)] = stack = new Stack<Figure>();
            stack.Push(figure);
        }
        if (_shown.Count > n * 2 + 64) _shown.Clear();
        if (_steps.Count > n * 2 + 64) _steps.Clear();
    }

    private void Watch(Figure figure, in AnimalView a, double x, double y, double height, double focusX, double focusY)
    {
        if (Audit.AuditProbe.Movers is not { } movers || Math.Abs(x - focusX) > 60 || Math.Abs(y - focusY) > 60) return;
        var bones = figure.Skeleton.GetBoneCount();
        var pose = new float[bones * 3];
        for (var i = 0; i < bones; i++)
        {
            var turn = figure.Skeleton.GetBonePoseRotation(i);
            (pose[i * 3], pose[i * 3 + 1], pose[i * 3 + 2]) = (turn.X, turn.Y, turn.Z);
        }
        // grazing and looking round move bones too, but no legs
        movers.Add(new(("animal", a.Id), a.Kind.ToString(), x, y, height, pose, Animated: figure.Clip is not ("idle" or "idle2" or "low" or "eat")));
    }

    private Figure? FigureFor(in AnimalView a)
    {
        if (_figures.TryGetValue(a.Id, out var figure)) return figure;
        var coat = CoatOf(a);
        if (_spare.TryGetValue((a.Kind, coat), out var stack) && stack.Count > 0)
        {
            figure = stack.Pop();
            figure.Root.Visible = true;
            figure.Clip = "";
        }
        else
        {
            if ((a.Kind == AnimalKind.Horse ? _meshes.HorseOf(coat)?.Rig : _meshes.RigOf(a.Kind)) is not { } rig) return null;
            (var root, var skeleton, var player) = AnimalMeshes.Figure(rig);
            AddChild(root);
            figure = new Figure { Root = root, Skeleton = skeleton, Player = player, Kind = a.Kind, Coat = coat };
        }
        return _figures[a.Id] = figure;
    }

    // a horse keeps its coat for as long as it lives, the same for every player
    private static int CoatOf(in AnimalView a) => a.Kind == AnimalKind.Horse ? (int)((uint)a.Id % (uint)Horses.Field.Length) : 0;

    // game/js/animalmodels.js animateAnimalModel: the gait by speed, standing a slow round of grazing and looking
    private void Animate(Figure figure, in AnimalView a)
    {
        var spec = _data.Animals[(int)a.Kind];
        string clip;
        double pace = 1;
        if (a.State == AnimalState.Attack && a.Speed < 1.5) clip = "attack";
        else if (a.Kind == AnimalKind.Horse && a.Speed >= 0.05)
        {
            var gait = Horses.Gait(a.Speed);
            (clip, pace) = (gait.Clip, gait.Pace);
        }
        else if (a.Speed > spec.Walk * 1.8) (clip, pace) = ("run", Math.Clamp(a.Speed / spec.Run, 0.6, 1.8));
        else if (a.Speed > 0.05) (clip, pace) = ("walk", Math.Clamp(a.Speed / spec.Walk, 0.5, 1.8));
        else if (a.State == AnimalState.Rest) clip = a.Kind == AnimalKind.Horse && a.Id % 3 == 0 ? "idle" : "low";
        else if (a.State == AnimalState.Watch || a.Owner is not null) clip = "idle";
        else
        {
            // every animal in its own seven seconds, so that a herd does not move in step
            var slot = (int)((Time.GetTicksMsec() / 1000.0 + a.Id % 101 * 13) / 7) % (a.Kind == AnimalKind.Horse ? 6 : 4);
            // a horse grazes most of the time
            clip = slot switch { 0 or 4 or 5 => "eat", 1 => "idle", 2 => "low", _ => "idle2" };
        }
        if (!figure.Player.HasAnimation(clip)) clip = "idle";
        figure.Player.SpeedScale = (float)pace;
        if (figure.Clip == clip) return;
        var fresh = figure.Clip.Length == 0;
        if (fresh) figure.Skeleton.ResetBonePoses();
        figure.Clip = clip;
        figure.Player.Play(clip, fresh ? 0 : 0.3);
        if (fresh) figure.Player.Seek(a.Id % 7 * 0.4, true);
    }

    private readonly Dictionary<long, (double X, double Y)> _machineAt = [];

    /// <summary>A machine working a field: where, how high, which way, and whether it harvests.</summary>
    public Action<double, double, double, double, bool>? Dust { get; set; }

    /// <summary>A machine that is ploughing at this spot: the gulls follow it.</summary>
    public Action<double, double>? Ploughing { get; set; }

    // one that stands still raises nothing
    private bool MachineMoved(in FarmerView f)
    {
        var moved = _machineAt.TryGetValue(f.Parcel, out var was) && (Math.Abs(f.X - was.X) > 0.001 || Math.Abs(f.Y - was.Y) > 0.001);
        _machineAt[f.Parcel] = (f.X, f.Y);
        return moved;
    }

    private void DrawFarmers(double focusX, double focusY, double delta)
    {
        var n = _system.CopyFarmers(focusX, focusY, _farmers);
        _machines.Begin();
        _people.Begin();
        for (var i = 0; i < n; i++)
        {
            var f = _farmers[i];
            if (f.Machine)
            {
                // a real vehicle draws itself and a stolen one is gone
                if (f.State != MachineState.Clock) continue;
                // the same model and work as the vehicle it becomes when somebody comes near
                var setup = FarmRigs.InField(f.Parcel, f.Task, f.Rig, f.Progress);
                var spec = ModelRegister.Spec(setup.Spec);
                var at = new WorldPos(f.X, f.Y, _height(f.X, f.Y));
                _machines.Set(f.Parcel, setup.Spec, at, f.Heading, Models.DefaultPaint(spec), crewed: true);
                _gear.See(f.Parcel, spec.Length, at, f.Heading, setup.Lowered, setup.Pto, VehicleWear.ImplementCode(setup.Work, setup.Load, false),
                    FarmDriveSystem.IsHarvester(setup.Spec), true);
                if (MachineMoved(f))
                {
                    Dust?.Invoke(f.X, f.Y, _height(f.X, f.Y), f.Heading, f.Task is FieldTask.Harvest or FieldTask.Mow);
                    if (f.Task == FieldTask.Plough) Ploughing?.Invoke(f.X, f.Y);
                }
                continue;
            }
            var speed = delta > 0 && _stood.TryGetValue(i, out var was)
                ? Math.Min(2, Math.Sqrt((f.X - was.X) * (f.X - was.X) + (f.Y - was.Y) * (f.Y - was.Y)) / delta) : 0;
            _stood[i] = (f.X, f.Y);
            _people.Set(i, new WorldPos(f.X, f.Y, _height(f.X, f.Y)), f.Heading, speed, FarmerSeed + i * 37);
            _people.Clothe(i, "loonwerker");
        }
        _gear.Advance(delta, _originX, _originY, focusX, focusY);
        if (GetViewport().GetCamera3D() is not { } camera) return;
        _machines.Draw(1, delta, _originX, _originY, camera.GlobalPosition, -camera.GlobalBasis.Z, (float)MachineShadows);
        _people.Draw(1, _originX, _originY, camera, delta);
    }

    private const int FarmerSeed = 5200;

    private void DrawCrops(double focusX, double focusY)
    {
        _system.ParcelsNear(focusX, focusY, MassReach, _parcels);
        _massCounts.Clear();
        var farmers = _system.CopyFarmers(focusX, focusY, _farmers);
        _cropCounts.Clear();
        foreach (var parcel in _parcels)
        {
            // pasture grows its grass with the rest of the green
            if (parcel.Use == ParcelUse.Meadow) continue;
            var crop = _system.Fields.CropOf(parcel);
            var stage = StageOf(parcel, crop);
            var cutter = -1;
            // behind the harvester the field is already bare
            for (var i = 0; i < farmers; i++)
                if (_farmers[i] is { Machine: true, State: not MachineState.Gone, Task: FieldTask.Harvest or FieldTask.Mow } f && f.Parcel == parcel.Id) cutter = i;
            var angle = Fields.RowAngle(parcel);
            double cos = Math.Cos(angle), sin = Math.Sin(angle);
            var (across, along, size) = CropMeshes.Layout(crop, stage);

            // the part of the parcel within reach, in row coordinates: a grid fixed to the world, so nothing shifts
            double u = focusX * cos + focusY * sin, v = -focusX * sin + focusY * cos;
            double minU = double.MaxValue, maxU = double.MinValue, minV = double.MaxValue, maxV = double.MinValue;
            foreach (var corner in parcel.Ring)
            {
                double a = corner.X * cos + corner.Y * sin, b = -corner.X * sin + corner.Y * cos;
                (minU, maxU, minV, maxV) = (Math.Min(minU, a), Math.Max(maxU, a), Math.Min(minV, b), Math.Max(maxV, b));
            }
            (minU, maxU) = (Math.Max(minU, u - CropReach), Math.Min(maxU, u + CropReach));
            (minV, maxV) = (Math.Max(minV, v - CropReach), Math.Min(maxV, v + CropReach));
            for (var k = (long)Math.Ceiling(minV / across); k * across <= maxV; k++)
            for (var j = (long)Math.Ceiling(minU / along); j * along <= maxU; j++)
            {
                double pu = j * along, pv = k * across;
                var d = (pu - u) * (pu - u) + (pv - v) * (pv - v);
                if (d > CropReach * CropReach) continue;
                var far = d > CropNear * CropNear;
                if (far && ((j & 1) != 0 || (k & 1) != 0)) continue;
                var jitter = Gde.Countryside.Parcel.Hash((ulong)j, (ulong)k);
                if (stage != CropMeshes.PloughedStage)
                {
                    pu += (jitter % 100 / 100.0 - 0.5) * 0.4;
                    pv += ((jitter >> 8) % 100 / 100.0 - 0.5) * 0.25;
                }
                double x = pu * cos - pv * sin, y = pu * sin + pv * cos;
                if (!parcel.Contains(x, y)) continue;
                var at = stage;
                if (cutter >= 0 && Behind(parcel, _farmers[cutter], x, y)) at = CropMeshes.StubbleStage;
                var high = size * (at == CropMeshes.PloughedStage ? 1 : 0.85f + (jitter >> 16) % 30 / 100f);
                var wide = far && at != CropMeshes.PloughedStage ? high * 1.5f : high;
                var turn = at == CropMeshes.PloughedStage ? (float)-angle : (jitter >> 24) % 628 / 100f;
                Plant(crop, at, new Transform3D(new Basis(Vector3.Up, turn) * Basis.FromScale(new Vector3(wide, high, wide)), Place(x, y)));
            }
            Masses(parcel, crop, stage, cos, sin, focusX, focusY);
        }
        foreach (var (key, multi) in _crops) multi.VisibleInstanceCount = _cropCounts.GetValueOrDefault(key);
        foreach (var (key, multi) in _mass)
            if (multi is not null) multi.VisibleInstanceCount = _massCounts.GetValueOrDefault(key);
    }

    // the part of a field beyond the single plants, on a grid along its rows that is fixed to the world
    private void Masses(Parcel parcel, string crop, int stage, double cos, double sin, double focusX, double focusY)
    {
        var key = (crop, stage);
        if (!_mass.TryGetValue(key, out var multi))
        {
            var mesh = CropMeshes.Mass(crop, stage);
            _mass[key] = multi = mesh is null ? null : Add(mesh, MaxMass);
        }
        if (multi is null) return;
        const double step = CropMeshes.MassSpacing;
        double u = focusX * cos + focusY * sin, v = -focusX * sin + focusY * cos;
        double minU = double.MaxValue, maxU = double.MinValue, minV = double.MaxValue, maxV = double.MinValue;
        foreach (var corner in parcel.Ring)
        {
            double a = corner.X * cos + corner.Y * sin, b = -corner.X * sin + corner.Y * cos;
            (minU, maxU, minV, maxV) = (Math.Min(minU, a), Math.Max(maxU, a), Math.Min(minV, b), Math.Max(maxV, b));
        }
        var count = _massCounts.GetValueOrDefault(key);
        for (var k = (long)Math.Ceiling(Math.Max(minV, v - MassReach) / step); k * step <= Math.Min(maxV, v + MassReach); k++)
        for (var j = (long)Math.Ceiling(Math.Max(minU, u - MassReach) / step); j * step <= Math.Min(maxU, u + MassReach); j++)
        {
            double pu = j * step, pv = k * step;
            var d = (pu - u) * (pu - u) + (pv - v) * (pv - v);
            if (d > MassReach * MassReach || d <= CropReach * CropReach || count >= MaxMass) continue;
            double x = pu * cos - pv * sin, y = pu * sin + pv * cos;
            if (!parcel.Contains(x, y)) continue;
            var jitter = Gde.Countryside.Parcel.Hash((ulong)j, (ulong)k);
            var high = 0.85f + (jitter >> 16) % 30 / 100f;
            multi.SetInstanceTransform(count++, new Transform3D(new Basis(Vector3.Up, jitter % 628 / 100f) * Basis.FromScale(new Vector3(1, high, 1)), Place(x, y)));
        }
        _massCounts[key] = count;
    }

    private void Plant(string crop, int stage, Transform3D at)
    {
        var key = (crop, stage);
        var count = _cropCounts.GetValueOrDefault(key);
        if (count >= MaxCrops) return;
        if (!_crops.TryGetValue(key, out var multi)) _crops[key] = multi = Add(CropMeshes.Create(crop, stage), MaxCrops);
        multi.SetInstanceTransform(count, at);
        _cropCounts[key] = count + 1;
    }

    // seedling, growing, nearly ripe, ripe; stubble and ploughed. Fields that are still growing differ per parcel.
    // grain and maize stand tall the whole summer, also while the calendar still calls them young (owner, 27-12)
    private int StageOf(Parcel parcel, string crop) => _system.Fields.StageOf(parcel, _day) switch
    {
        CropStage.Young or CropStage.Growing when crop is "graan" or "mais" => 2,
        CropStage.Young => (int)(Gde.Countryside.Parcel.Hash((ulong)parcel.Id, 17) % 2),
        CropStage.Growing => 1 + (int)(Gde.Countryside.Parcel.Hash((ulong)parcel.Id, 18) % 2),
        CropStage.Stubble => CropMeshes.StubbleStage,
        CropStage.Ploughed => CropMeshes.PloughedStage,
        _ => 3,
    };

    private int _day = 1;

    /// <summary>The hour and how wet it is, for the parked tractors; and which parcels somebody bought.</summary>
    public double Hour { get; set; } = 12;
    public double Wetness { get; set; }
    public Func<Parcel, bool>? Bought { get; set; }

    /// <summary>The calendar day of the world clock, for the stage of the crops.</summary>
    public int Day
    {
        set
        {
            if (value != _day) _cropTimer = 0;
            _day = value;
        }
    }

    // the same square of rows as Fields.Pose drives
    private static bool Behind(Parcel parcel, in FarmerView farmer, double x, double y)
    {
        var angle = Fields.RowAngle(parcel);
        var side = Math.Min(Math.Sqrt(parcel.Area) * 0.8, 300);
        var rows = Math.Max(1, (int)(side / Fields.RowSpacing));
        var v = -(x - parcel.CentreX) * Math.Sin(angle) + (y - parcel.CentreY) * Math.Cos(angle);
        var row = v / Fields.RowSpacing + (rows - 1) / 2.0;
        return row < farmer.Progress * rows - 0.5;
    }
}
