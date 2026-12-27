using Gde.Core;
using Gde.Environment;
using Gde.Pedestrians;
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
    private const int PerKind = 48, Kinds = (int)FaunaKind.Cat, Meshes = Kinds + FaunaMeshes.CatCoats;

    private readonly GameSession _session = null!;
    private readonly Action<string, WorldPos, double>? _sound;
    private readonly MultiMesh[] _swarms = new MultiMesh[Meshes];
    private readonly int[] _shown = new int[Meshes];
    private readonly List<Mover> _movers = [];
    private readonly Dictionary<PlayerId, (double X, double Y, double At, double Speed)> _last = [];
    private Fauna _fauna = null!;
    private double _time = double.NaN, _trim;

    public WildlifeView() => throw new NotSupportedException();

    public WildlifeView(GameSession session, Action<string, WorldPos, double>? sound) => (_session, _sound) = (session, sound);

    public override void _Ready()
    {
        var region = (IPedestrianEnvironment)_session;
        _fauna = new Fauna(_session.World.Terrain!, (x, y) => region.Region(new WorldPos(x, y)));
        var material = FaunaMeshes.Material();
        for (var i = 0; i < Meshes; i++)
        {
            var kind = (FaunaKind)Math.Min(i, Kinds);
            _swarms[i] = new MultiMesh
            {
                TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true,
                Mesh = FaunaMeshes.Make(kind, material, i - Kinds), InstanceCount = PerKind, VisibleInstanceCount = 0,
            };
            AddChild(new MultiMeshInstance3D
            {
                Multimesh = _swarms[i], CustomAabb = new Aabb(new Vector3(-300, -20, -300), new Vector3(600, 80, 600)),
                CastShadow = kind is FaunaKind.Fish ? GeometryInstance3D.ShadowCastingSetting.Off : GeometryInstance3D.ShadowCastingSetting.On,
            });
        }
    }

    public void UpdateFrame(double delta, double originX, double originY, WorldPos focus)
    {
        var clock = _session.Clock;
        var time = clock.Day * DayClock.DaySeconds + clock.DaySeconds;
        var before = double.IsNaN(_time) || time < _time || time - _time > 2 ? time : _time;
        _time = time;
        Movers(time);
        Array.Clear(_shown);
        var terrain = _session.World.Terrain!;
        var reach = (int)Math.Ceiling(Near / Fauna.Cell);
        int cx = (int)Math.Floor(focus.X / Fauna.Cell), cy = (int)Math.Floor(focus.Y / Fauna.Cell);
        // one new cell a frame: reading it asks the map a few hundred questions
        var mayRead = true;
        var movers = System.Runtime.InteropServices.CollectionsMarshal.AsSpan(_movers);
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
        for (var i = 0; i < Meshes; i++) _swarms[i].VisibleInstanceCount = _shown[i];
        if ((_trim -= delta) <= 0)
        {
            _trim = 5;
            _fauna.Trim(focus.X, focus.Y, Forget);
        }
    }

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
        var at = _shown[mesh];
        if (at == PerKind) return;
        var bob = c.Kind is FaunaKind.Drake or FaunaKind.Hen or FaunaKind.Goose or FaunaKind.Swan
            ? 0.012f * MathF.Sin((float)(_time % 1000) * 2.1f + (c.Id & 63)) : 0;
        var height = pose.Z + bob;
        // fish show as a back just under the surface
        if (c.Kind == FaunaKind.Fish) height += 0.015f;
        else if (c.Kind == FaunaKind.Seal && !c.Ashore) height -= 0.22f;
        var basis = new Basis(Vector3.Up, pose.Heading) * new Basis(Vector3.Right, pose.Pitch);
        _swarms[mesh].SetInstanceTransform(at, new Transform3D(basis, new Vector3((float)(pose.X - originX), height, (float)(pose.Y - originY))));
        var stride = c.Kind switch { FaunaKind.Cat => pose.Walk >= 1 ? 16 : 9, FaunaKind.Fish => 14, _ => 6 };
        _swarms[mesh].SetInstanceCustomData(at, new Color(pose.Walk, pose.Flap, c.Id & 63, stride));
        _shown[mesh] = at + 1;
    }

    // where everybody is and how fast they come, from where they were a moment ago
    private void Movers(double time)
    {
        _movers.Clear();
        var players = _session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            var p = player.Position;
            if (!_last.TryGetValue(player.Id, out var was)) _last[player.Id] = was = (p.X, p.Y, time, 0);
            else if (time - was.At >= 0.2 || time < was.At)
            {
                var far = Math.Sqrt((p.X - was.X) * (p.X - was.X) + (p.Y - was.Y) * (p.Y - was.Y));
                // a jump is a journey, not speed
                _last[player.Id] = was = (p.X, p.Y, time, far > 60 || time <= was.At ? 0 : far / (time - was.At));
            }
            _movers.Add(new Mover(p.X, p.Y, was.Speed));
        }
    }
}
