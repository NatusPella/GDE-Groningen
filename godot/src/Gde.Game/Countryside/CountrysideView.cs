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
    private const int MaxSkinned = 32, MaxStill = 256;
    private static int MaxCrops => FilmRender.On ? 40_000 : 8000;
    // beyond CropNear only every other row and plant, a bit wider
    private const double SkinnedReach = 45;
    private static double CropReach => 110 * FilmRender.Far;
    private static double CropNear => 55 * FilmRender.Far;
    // past CropReach the fields are drawn as clumps of several plants (CropMeshes.Mass)
    private static double MassReach => 280 * (FilmRender.On ? 1.6 : 1);
    private static int MaxMass => FilmRender.On ? 40_000 : 9000;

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
        AddChild(_gear = new TractorGearView { Reach = 300, Pouring = PourAt });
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
    /// <summary>Machines a film puts to work where no field is loaded; drawn as the field work of the province is.</summary>
    public List<FarmerView> Staged { get; } = [];

    public void Update(double originX, double originY, double focusX, double focusY, double delta)
    {
        var moved = originX != _originX || originY != _originY;
        (_originX, _originY) = (originX, originY);
        _frame++;
        DrawAnimals(focusX, focusY, delta);
        DrawFarmers(focusX, focusY, delta);
        _decor.Update(_system, originX, originY, focusX, focusY, _day, Hour, Wetness);
        // with a machine close by the strip behind it has to keep up
        _cropTimer = Math.Min(_cropTimer - delta, _working ? 0.3 : 1);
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
        foreach (var staged in Staged)
            if (n < _farmers.Length) _farmers[n++] = staged;
        _machines.Begin();
        _people.Begin();
        _pouring.Clear();
        for (var i = 0; i < n; i++)
        {
            var f = _farmers[i];
            if (f.Machine)
            {
                // a stolen machine is gone; a real vehicle draws itself, but the cart and the chaff belong to the field work
                if (f.State != MachineState.Gone) Work(f, delta);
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

    // a farmer at work on their machine: drawn from the clock until it becomes a real vehicle
    private void Work(in FarmerView f, double delta)
    {
        var setup = FarmRigs.InField(f.Parcel, f.Task, f.Rig, f.Progress);
        var going = f.Progress < 1 && f.Task != FieldTask.None ? MachinePace : 0;
        if (f.State == MachineState.Clock)
        {
            var spec = ModelRegister.Spec(setup.Spec);
            var at = new WorldPos(f.X, f.Y, _height(f.X, f.Y));
            // the front wheels and the wheel in the cab turn through the bend of the headland
            var steer = _headings.TryGetValue(f.Parcel, out var turned) && going > 0 && delta > 0
                ? Vehicle.SteerOfPath(Math.IEEERemainder(f.Heading - turned, Math.Tau), going * delta, spec.Length) : 0;
            _headings[f.Parcel] = f.Heading;
            _machines.Set(f.Parcel, setup.Spec, at, f.Heading, Models.DefaultPaint(spec), speed: going, steer: (float)steer, crewed: true);
            _gear.See(f.Parcel, spec.Length, at, f.Heading, setup.Lowered, setup.Pto, VehicleWear.ImplementCode(setup.Work, setup.Load, false),
                FarmDriveSystem.IsHarvester(setup.Spec), true);
        }
        // a full combine swings its pipe out over the cart that drives along on the done side
        if (f.Task == FieldTask.Harvest && f.Rig == FarmRig.Combine && going > 0 && setup.Load > Unload && _farmParcels.TryGetValue(f.Parcel, out var parcel))
        {
            var side = Math.Cos(f.Heading - Fields.RowAngle(parcel)) > 0 ? -1 : 1;
            _pouring.Add((f.X, f.Y, side));
            Cart(f, side, going);
        }
        // chaff only comes out of a combine
        if (MachineMoved(f))
        {
            Dust?.Invoke(f.X, f.Y, _height(f.X, f.Y), f.Heading, f.Task == FieldTask.Harvest && f.Rig == FarmRig.Combine);
            if (f.Task == FieldTask.Plough) Ploughing?.Invoke(f.X, f.Y);
        }
    }

    /// <summary>Which side the combine near this spot unloads to (for the gear view), 0 when it does not.</summary>
    public int PourAt(double x, double y)
    {
        foreach (var (px, py, side) in _pouring)
            if (Math.Abs(px - x) < 2 && Math.Abs(py - y) < 2) return side;
        return 0;
    }

    private readonly List<(double X, double Y, int Side)> _pouring = [];
    private const int FarmerSeed = 5200;
    private const double MachinePace = 2;
    private const float Unload = 0.8f;
    private readonly Dictionary<long, double> _headings = [];
    private readonly Dictionary<long, Parcel> _farmParcels = [];
    // how far the machine got while it was here: a stolen one leaves its strip as it was
    private readonly Dictionary<long, (int Day, double Progress)> _cut = [];
    private readonly List<(double X, double Y)> _swaths = [];
    private bool _working;

    // the tractor with its trailer under the pipe of the combine
    private void Cart(in FarmerView f, int side, double speed)
    {
        double fx = Math.Cos(f.Heading), fy = Math.Sin(f.Heading);
        foreach (var (key, model, ahead) in (ReadOnlySpan<(long, string, double)>)[(1L << 60, "trekker-groot", 4.5), (1L << 61, "kipper", -2.6)])
        {
            // the local +Z of the gear view is (-sin, cos) on the map
            double x = f.X + fx * ahead - fy * side * CartSide, y = f.Y + fy * ahead + fx * side * CartSide;
            var spec = ModelRegister.Spec(model);
            _machines.Set(key | f.Parcel, model, new WorldPos(x, y, _height(x, y)), f.Heading, Models.DefaultPaint(spec), speed: speed, crewed: key == 1L << 60);
        }
    }

    private const double CartSide = 5.2;

    private double? CutOf(Parcel parcel, int farmers)
    {
        for (var i = 0; i < farmers; i++)
        {
            if (_farmers[i] is not { Machine: true } f || f.Parcel != parcel.Id || !Fields.Marks(f.Task)) continue;
            // taken by a player: nobody goes on with the work
            if (f.State == MachineState.Gone) return _cut.TryGetValue(parcel.Id, out var left) && left.Day == _day ? left.Progress : null;
            _cut[parcel.Id] = (_day, f.Progress);
            if (f.Progress < 1) _working = true;
            return f.Progress;
        }
        return _system.Fields.Done(parcel, _day, Hour);
    }

    private void DrawCrops(double focusX, double focusY)
    {
        _system.ParcelsNear(focusX, focusY, MassReach, _parcels);
        _massCounts.Clear();
        var farmers = _system.CopyFarmers(focusX, focusY, _farmers);
        _cropCounts.Clear();
        _farmParcels.Clear();
        _working = false;
        foreach (var parcel in _parcels)
        {
            var crop = _system.Fields.CropOf(parcel);
            var task = _system.Fields.TaskOf(parcel, _day);
            var cut = parcel.Area >= CountrysideSystem.MinWorkedArea && Fields.Marks(task) ? CutOf(parcel, farmers) : null;
            var due = cut is not null || parcel.Area >= CountrysideSystem.MinWorkedArea && _system.Fields.Due(parcel, _day) && !_system.Grazed(parcel);
            // pasture grows its grass with the rest of the green, except where it stands to be mown
            if (parcel.Use == ParcelUse.Meadow && (!due || task != FieldTask.Mow)) continue;
            if (due) _farmParcels[parcel.Id] = parcel;
            var stage = parcel.Use == ParcelUse.Meadow ? 3 : StageOf(parcel, crop);
            var sows = FarmRigs.Sows(parcel.Id, task);
            // in front of the seeder lies ploughed soil, and grain stands ripe in front of the combine
            if (due && sows) stage = CropMeshes.PloughedStage;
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
                // what is done is laid below, row by row
                if (cut is { } got && _system.Fields.Passed(parcel, got, x, y)) continue;
                var flat = at is CropMeshes.PloughedStage;
                var high = size * (flat ? 1 : 0.85f + (jitter >> 16) % 30 / 100f);
                var wide = far && !flat ? high * 1.5f : high;
                var turn = flat ? (float)-angle : (jitter >> 24) % 628 / 100f;
                Plant(crop, at, new Transform3D(new Basis(Vector3.Up, turn) * Basis.FromScale(new Vector3(wide, high, wide)), Place(x, y)));
            }
            Masses(parcel, crop, stage, cos, sin, focusX, focusY, cut);
            if (cut is { } strip) Behind(parcel, crop, task, strip, angle, focusX, focusY);
        }
        foreach (var (key, multi) in _crops) multi.VisibleInstanceCount = _cropCounts.GetValueOrDefault(key);
        foreach (var (key, multi) in _mass)
            if (multi is not null) multi.VisibleInstanceCount = _massCounts.GetValueOrDefault(key);
    }

    // the part of a field beyond the single plants, on a grid along its rows that is fixed to the world
    private void Masses(Parcel parcel, string crop, int stage, double cos, double sin, double focusX, double focusY, double? cut)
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
            if (!parcel.Contains(x, y) || cut is { } got && _system.Fields.Passed(parcel, got, x, y)) continue;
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

    // what lies behind the machine: bare ground in stubble, furrows or drilled rows, and straw or hay in its track
    private void Behind(Parcel parcel, string crop, FieldTask task, double progress, double angle, double focusX, double focusY)
    {
        const double length = 3.9, width = 1.2, far = 200;
        var turn = new Basis(Vector3.Up, (float)-angle);
        double cos = Math.Cos(angle), sin = Math.Sin(angle), u = focusX * cos + focusY * sin, v = -focusX * sin + focusY * cos;
        // a mown meadow keeps its own green: only the hay lies on it
        if (task != FieldTask.Mow)
        {
            var ground = task == FieldTask.Harvest ? CropMeshes.CutStage : FarmRigs.Sows(parcel.Id, task) ? CropMeshes.SownStage : CropMeshes.FurrowStage;
            for (var k = (long)((v - far) / width); k * width <= v + far; k++)
            for (var j = (long)((u - far) / length); j * length <= u + far; j++)
            {
                double x = j * length * cos - k * width * sin, y = j * length * sin + k * width * cos;
                if (parcel.Contains(x, y) && _system.Fields.Passed(parcel, progress, x, y, Gde.Countryside.Fields.Reach - 1.0))
                    Plant(crop, ground, new Transform3D(turn, Place(x, y)));
            }
        }
        if (task == FieldTask.Plough || crop is not ("graan" or "koolzaad" or "gras")) return;
        _system.Fields.Swaths(parcel, progress, 1.9, _swaths);
        foreach (var (x, y) in _swaths)
        {
            if (Math.Abs(x - focusX) > far || Math.Abs(y - focusY) > far) continue;
            var jitter = Gde.Countryside.Parcel.Hash((ulong)(long)(x * 8), (ulong)(long)(y * 8));
            var skew = new Basis(Vector3.Up, (float)-angle + (jitter % 41 - 20f) / 100);
            Plant(crop, CropMeshes.SwathStage, new Transform3D(skew, Place(x, y)));
        }
    }
}
