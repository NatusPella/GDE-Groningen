using Gde.Activities;
using Gde.Combat;
using Gde.Core;
using Gde.Game.Atmosphere;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Wildlife;
using Godot;

namespace Gde.Game.City;

/// <summary>
/// Draws the animals of <see cref="Fauna"/> round the camera: one multimesh per kind, the legs, wings and tails move
/// in the shader. Every screen works the same animals out of the map and the clock.
/// </summary>
public partial class WildlifeView : Node3D
{
    private const double Near = 90, NearFish = 40, NearCat = 60, Forget = 200;
    private const int PerKind = 48, Kinds = (int)FaunaKind.Cat, FirstDog = Kinds + FaunaMeshes.CatCoats,
        Meshes = FirstDog + FaunaMeshes.DogCoats;

    private readonly GameSession _session = null!;
    private readonly Action<string, WorldPos, double>? _sound;
    private readonly MultiMesh[] _swarms = new MultiMesh[Meshes];
    private readonly int[] _shown = new int[Meshes];
    private readonly MoverTracker _movers = new();
    private readonly PedestrianView[] _walkers = new PedestrianView[512];
    private MultiMesh _leads = null!;
    private int _walking, _led;
    private Fauna _fauna = null!;
    private double _time = double.NaN, _trim;

    public QualityName Quality { get; set; } = QualityName.Hoog;

    /// <summary>The own player is bent over a cat or a dog.</summary>
    public bool Stroking => _time < _stroking;

    private double _stroking = double.NegativeInfinity;

    public WildlifeView() => throw new NotSupportedException();

    public WildlifeView(GameSession session, Action<string, WorldPos, double>? sound) => (_session, _sound) = (session, sound);

    public override void _Ready()
    {
        _fauna = _session.Wildlife!.Fauna;
        var material = FaunaMeshes.Material();
        for (var i = 0; i < Meshes; i++)
        {
            var kind = i >= FirstDog ? FaunaKind.Dog : (FaunaKind)Math.Min(i, Kinds);
            _swarms[i] = new MultiMesh
            {
                TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours,
                Mesh = FaunaMeshes.Make(kind, material, i >= FirstDog ? i - FirstDog : i - Kinds), InstanceCount = PerKind, VisibleInstanceCount = 0,
            };
            Instancing.Whiten(_swarms[i]);
            AddChild(new MultiMeshInstance3D
            {
                Multimesh = _swarms[i], CustomAabb = new Aabb(new Vector3(-300, -20, -300), new Vector3(600, 80, 600)),
                CastShadow = kind is FaunaKind.Fish ? GeometryInstance3D.ShadowCastingSetting.Off : GeometryInstance3D.ShadowCastingSetting.On,
            });
        }
        var line = new BoxMesh { Size = new Vector3(0.015f, 0.015f, 1) };
        line.Material = new StandardMaterial3D { AlbedoColor = new Color(0.16f, 0.1f, 0.07f) };
        _leads = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = line, InstanceCount = PerKind, VisibleInstanceCount = 0 };
        AddChild(new MultiMeshInstance3D
        {
            Multimesh = _leads, CustomAabb = new Aabb(new Vector3(-300, -20, -300), new Vector3(600, 80, 600)),
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
        });
    }

    /// <summary>The walkers of this tick, on every screen: some have a dog with them.</summary>
    public void Walkers(ReadOnlySpan<PedestrianView> walkers)
    {
        _walking = Math.Min(walkers.Length, _walkers.Length);
        walkers[.._walking].CopyTo(_walkers);
    }

    public void Handle(IEvent happened)
    {
        if (_fauna is null) return;
        switch (happened)
        {
            case WeaponFired { Weapon: not "waterpistool" } shot: _fauna.Bang(shot.From.X, shot.From.Y, _session.WildlifeTime); break;
            case Explosion blast: _fauna.Bang(blast.Where.X, blast.Where.Y, _session.WildlifeTime); break;
            case PoliceShotFired shot: _fauna.Bang(shot.From.X, shot.From.Y, _session.WildlifeTime); break;
            case AnimalRunOver run: _fauna.Kill(WildlifeSystem.CarcassOf(run)); break;
            case AnimalPetted petted: Stroke(petted); break;
        }
    }

    private void Stroke(AnimalPetted petted)
    {
        if (_session.Simulation.Find(petted.Player) is not { } by) return;
        var at = by.Position;
        var now = _session.WildlifeTime;
        var reach = (int)Math.Ceiling(8 / Fauna.Cell);
        int cx = (int)Math.Floor(at.X / Fauna.Cell), cy = (int)Math.Floor(at.Y / Fauna.Cell);
        for (var x = cx - reach; x <= cx + reach; x++)
        for (var y = cy - reach; y <= cy + reach; y++)
        {
            if (!_fauna.Known(x, y)) continue;
            foreach (var critter in _fauna.At(x, y))
            {
                if (Fauna.PetId(critter.Id) != petted.Animal.Value) continue;
                _fauna.Stroke(critter, now, at.X, at.Y);
                Stroked(petted.Player, "synth_purr", critter.HomeX, critter.HomeY);
            }
        }
        for (var i = 0; i < _walking; i++)
        {
            var id = Fauna.DogId(_walkers[i].Id.Value);
            if (Fauna.PetId(id) != petted.Animal.Value) continue;
            var pose = _fauna.DogPose(_walkers[i], now);
            _fauna.StrokeDog(id, pose, now, at.X, at.Y);
            Stroked(petted.Player, "synth_yip", pose.X, pose.Y);
        }
    }

    private void Stroked(PlayerId player, string sound, double x, double y)
    {
        _sound?.Invoke(sound, new WorldPos(x, y, _session.World.Terrain!.TerrainHeight(x, y)), 0.8);
        if (player == Me) _stroking = _session.WildlifeTime + 2.4;
    }

    /// <summary>The player on this screen.</summary>
    public PlayerId Me { get; set; }

    /// <summary>The cat or dog within reach that may be stroked.</summary>
    public (long Id, bool Dog, WorldPos Where)? Pettable(WorldPos at, double reach)
    {
        if (_fauna is null) return null;
        var now = _session.WildlifeTime;
        int cx = (int)Math.Floor(at.X / Fauna.Cell), cy = (int)Math.Floor(at.Y / Fauna.Cell);
        for (var x = cx - 1; x <= cx + 1; x++)
        for (var y = cy - 1; y <= cy + 1; y++)
        {
            if (!_fauna.Known(x, y)) continue;
            foreach (var cat in _fauna.At(x, y))
            {
                if (cat.Kind != FaunaKind.Cat || !cat.Tame || !double.IsNaN(cat.ScaredAt) || _fauna.Dead(cat.Id, now)) continue;
                var pose = Fauna.Pose(cat, now);
                if (pose.Visible && Math.Abs(pose.X - at.X) <= reach && Math.Abs(pose.Y - at.Y) <= reach)
                    return (Fauna.PetId(cat.Id), false, new WorldPos(pose.X, pose.Y, at.Height));
            }
        }
        for (var i = 0; i < _walking; i++)
        {
            if (!Fauna.HasDog(_walkers[i]) || Math.Abs(_walkers[i].X - at.X) > reach + 2 || Math.Abs(_walkers[i].Y - at.Y) > reach + 2) continue;
            var id = Fauna.DogId(_walkers[i].Id.Value);
            var pose = _fauna.DogPose(_walkers[i], now);
            if (!_fauna.Dead(id, now) && Math.Abs(pose.X - at.X) <= reach && Math.Abs(pose.Y - at.Y) <= reach)
                return (Fauna.PetId(id), true, new WorldPos(pose.X, pose.Y, at.Height));
        }
        return null;
    }

    public void UpdateFrame(double delta, double originX, double originY, WorldPos focus)
    {
        var clock = _session.Clock;
        var time = _session.WildlifeTime;
        var before = double.IsNaN(_time) || time < _time || time - _time > 2 ? time : _time;
        _time = time;
        Array.Clear(_shown);
        _led = 0;
        var terrain = _session.World.Terrain!;
        var reach = (int)Math.Ceiling(Near / Fauna.Cell);
        int cx = (int)Math.Floor(focus.X / Fauna.Cell), cy = (int)Math.Floor(focus.Y / Fauna.Cell);
        // one new cell a frame: reading it asks the map a few hundred questions
        var mayRead = true;
        var movers = _movers.Update(_session.Simulation.Players, _session.Vehicles.Vehicles, time);
        // a weaker machine draws a part of the animals (wildlife.js wildlifeLimits)
        double wild = Quality switch { QualityName.Laag => 0.4, QualityName.Middel => 0.7, _ => 1 };
        double fowl = Quality switch { QualityName.Laag => 0.4, QualityName.Middel => 0.6, _ => 1 };
        for (var dx = -reach; dx <= reach; dx++)
        for (var dy = -reach; dy <= reach; dy++)
        {
            int i = cx + dx, j = cy + dy;
            if (!_fauna.Known(i, j))
            {
                if (!mayRead || !terrain.Ready((i + 0.5) * Fauna.Cell, (j + 0.5) * Fauna.Cell)) continue;
                mayRead = false;
            }
            foreach (var critter in _fauna.At(i, j))
            {
                var near = critter.Kind switch { FaunaKind.Fish => NearFish, FaunaKind.Cat => NearCat, _ => Near };
                if (Math.Abs(critter.HomeX - focus.X) > near || Math.Abs(critter.HomeY - focus.Y) > near) continue;
                var share = critter.Kind switch
                {
                    FaunaKind.Cat => 1,
                    FaunaKind.Heron or FaunaKind.Seal or FaunaKind.Fish => wild,
                    _ => fowl,
                };
                if (Fauna.Rank(critter.Id) >= share || _fauna.Dead(critter.Id, time)) continue;
                var calm = double.IsNaN(critter.ScaredAt);
                _fauna.Watch(critter, time, movers);
                var pose = Fauna.Pose(critter, time);
                if (calm && !double.IsNaN(critter.ScaredAt)) Startled(critter, pose);
                if (!pose.Visible) continue;
                Show(critter, pose, originX, originY);
                if (Fauna.Call(critter, before, time) is { } call && Mouthy(critter, clock.Night, time))
                    _sound?.Invoke(call, new WorldPos(pose.X, pose.Y, pose.Z), critter.Kind == FaunaKind.Fish ? 0.25 : 0.6);
            }
        }
        Dogs(time, originX, originY, focus);
        Carcasses(time, originX, originY, focus);
        for (var i = 0; i < Meshes; i++) _swarms[i].VisibleInstanceCount = _shown[i];
        _leads.VisibleInstanceCount = _led;
        if ((_trim -= delta) <= 0)
        {
            _trim = 5;
            _fauna.Trim(focus.X, focus.Y, Forget, _session.Simulation.Players);
        }
    }

    private void Dogs(double time, double originX, double originY, WorldPos focus)
    {
        var terrain = _session.World.Terrain!;
        for (var i = 0; i < _walking; i++)
        {
            ref readonly var w = ref _walkers[i];
            if (!Fauna.HasDog(w) || Math.Abs(w.X - focus.X) > NearCat || Math.Abs(w.Y - focus.Y) > NearCat) continue;
            var id = Fauna.DogId(w.Id.Value);
            if (_fauna.Dead(id, time)) continue;
            var pose = _fauna.DogPose(w, time);
            pose.Z = (float)terrain.TerrainHeight(pose.X, pose.Y);
            Put(FirstDog + Fauna.DogCoat(w.Id.Value), pose, pose.Z, originX, originY, (float)(id & 63), 9);
            if (_led == PerKind) continue;
            // from the hand of the owner to the collar
            var (sin, cos) = Math.SinCos(w.Heading);
            var side = (pose.X - w.X) * -sin + (pose.Y - w.Y) * cos >= 0 ? 0.24 : -0.24;
            var hand = new Vector3((float)(w.X - sin * side - originX), (float)terrain.TerrainHeight(w.X, w.Y) + 0.85f, (float)(w.Y + cos * side - originY));
            var collar = new Vector3((float)(pose.X - originX) + 0.24f * MathF.Sin(pose.Heading), pose.Z + 0.55f, (float)(pose.Y - originY) + 0.24f * MathF.Cos(pose.Heading));
            var along = collar - hand;
            if (along.LengthSquared() < 0.01f) continue;
            var basis = Basis.LookingAt(along.Normalized(), Vector3.Up);
            basis.Z *= along.Length();
            _leads.SetInstanceTransform(_led++, new Transform3D(basis, hand + along / 2));
        }
    }

    // on its side; with gore on there is nothing left of a small animal that was hit hard
    private void Carcasses(double time, double originX, double originY, WorldPos focus)
    {
        if (_fauna.Carcasses.Count == 0) return;
        foreach (var (id, body) in _fauna.Carcasses)
        {
            if (!_fauna.Dead(id, time) || body.Small && Gore || Math.Abs(body.X - focus.X) > Near || Math.Abs(body.Y - focus.Y) > Near) continue;
            var mesh = body.Kind == FaunaKind.Dog ? FirstDog + body.Coat : Kinds + body.Coat;
            var at = _shown[mesh];
            if (at == PerKind) continue;
            var basis = new Basis(Vector3.Up, body.Heading) * new Basis(Vector3.Back, 1.42f);
            var height = body.Kind == FaunaKind.Dog ? 0.14f : 0.09f;
            _swarms[mesh].SetInstanceTransform(at, new Transform3D(basis, new Vector3((float)(body.X - originX), body.Level + height, (float)(body.Y - originY))));
            _swarms[mesh].SetInstanceCustomData(at, default);
            _shown[mesh] = at + 1;
        }
    }

    /// <summary>The gore switch of the settings, of this screen.</summary>
    public bool Gore { get; set; } = true;

    // day animals are mostly quiet at night
    private static bool Mouthy(Critter c, double night, double time) =>
        night <= 0.6 || c.Kind is FaunaKind.Cat or FaunaKind.Seal || (c.Id + (ulong)(time / 16)) % 4 == 0;

    private void Startled(Critter c, in FaunaPose pose)
    {
        var at = new WorldPos(pose.X, pose.Y, pose.Z);
        if (c.Kind == FaunaKind.Heron) _sound?.Invoke("synth_heron", at, 0.8);
        else if (c.Kind == FaunaKind.Cat) _sound?.Invoke("cat_meow", at, 0.5);
        else if (c.Kind != FaunaKind.Fish) _sound?.Invoke("dobber_plons", at, 0.5);
    }

    private void Show(Critter c, in FaunaPose pose, double originX, double originY)
    {
        var mesh = c.Kind == FaunaKind.Cat ? Kinds + (int)(c.Id % FaunaMeshes.CatCoats) : (int)c.Kind;
        var bob = c.Kind is FaunaKind.Drake or FaunaKind.Hen or FaunaKind.Goose or FaunaKind.Swan
            ? 0.012f * MathF.Sin((float)(_time % 1000) * 2.1f + (c.Id & 63)) : 0;
        var height = pose.Z + bob;
        // fish show as a back just under the surface
        if (c.Kind == FaunaKind.Fish) height += 0.015f;
        else if (c.Kind == FaunaKind.Seal && !c.Ashore) height -= 0.22f;
        var stride = c.Kind switch { FaunaKind.Cat => pose.Walk >= 1 ? 16 : 9, FaunaKind.Fish => 14, _ => 6 };
        // swimming and floating need no steps; over land or in the air the shader has to walk or flap
        if (Audit.AuditProbe.Movers is { } movers && c.Kind is not (FaunaKind.Fish or FaunaKind.Seal)
            && _session.World.Terrain!.SurfaceAt(pose.X, pose.Y) is not (Gde.Vehicles.Surface.Water or Gde.Vehicles.Surface.OpenWater))
            movers.Add(new(("wild", unchecked((long)c.Id)), c.Kind.ToString(), pose.X, pose.Y, height, null, pose.Walk > 0.05f || pose.Flap > 0.05f));
        Put(mesh, pose, height, originX, originY, c.Id & 63, stride);
    }

    private void Put(int mesh, in FaunaPose pose, float height, double originX, double originY, float phase, float stride)
    {
        var at = _shown[mesh];
        if (at == PerKind) return;
        var basis = new Basis(Vector3.Up, pose.Heading) * new Basis(Vector3.Right, pose.Pitch);
        _swarms[mesh].SetInstanceTransform(at, new Transform3D(basis, new Vector3((float)(pose.X - originX), height, (float)(pose.Y - originY))));
        _swarms[mesh].SetInstanceCustomData(at, new Color(pose.Walk, pose.Flap, phase, stride));
        _shown[mesh] = at + 1;
    }
}
