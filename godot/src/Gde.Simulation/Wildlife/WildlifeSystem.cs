using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Combat;
using Gde.Core;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Terrain;
using Gde.Vehicles;

namespace Gde.Wildlife;

/// <summary>An animal of the water or the street went into the player's animal book.</summary>
public sealed record WildlifeSeen(PlayerId Player, string Species, TextKey Name) : IEvent;

/// <summary>A cat or a dog went under a car. <paramref name="Small"/>: with gore on, nothing is left of it.
/// <paramref name="Again"/>: told once more for somebody who joined, without the bang and the blood.</summary>
public sealed record AnimalRunOver(ulong Animal, bool Dog, int Coat, WorldPos Where, double Heading, double Since, bool Small, PlayerId? By, bool Again = false) : IEvent;

/// <summary>
/// The part of the animals that is the same for everybody and that counts: who gets run over, and who has seen
/// which species. Where they are follows from <see cref="Fauna"/>, which every screen works out for itself.
/// </summary>
public sealed class WildlifeSystem(Fauna fauna, TerrainWorld terrain, Func<double> time, PedestrianSystem? walkers,
    IReadOnlyList<Vehicle> vehicles, IReadOnlyList<(double X, double Y)> pigeonSquares) : ISystem
{
    // wildlife.js ONTDEK_M, RUN_OVER_SPEED and gore3d.js GIB_SPEED
    private const double SeeReach = 9, RunOverSpeed = 4.5, GibSpeed = 12.5, SquareReach = 16;

    private static readonly string[] Species = ["Duck", "Swan", "Goose", "Heron", "Seal", "Fish", "Cat", "Dog", "Gull", "Pigeon"];

    private readonly MoverTracker _movers = new();
    private readonly Dictionary<PlayerId, int> _seen = [];
    private readonly PedestrianView[] _walkers = new PedestrianView[1024];
    private readonly List<AnimalRunOver> _lying = [];
    private int _walking;

    public string Key => "wildlife";

    public Fauna Fauna => fauna;

    public bool HasSeen(PlayerId player, string species) => (_seen.GetValueOrDefault(player) & 1 << Array.IndexOf(Species, species)) != 0;

    public void Tick(SimContext context)
    {
        var now = time();
        var players = context.Players;
        var fast = false;
        for (var i = 0; i < vehicles.Count; i++) fast |= Math.Abs(vehicles[i].Speed) >= RunOverSpeed;
        if (context.Tick % 6 != 0 && !fast) return;
        var movers = _movers.Update(players, vehicles, now);
        if (walkers is not null) _walking = walkers.CopyTo(_walkers, context.Tick);
        // one new cell a tick: reading one asks the map a few hundred questions
        var mayRead = true;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            var look = context.Tick % 30 == 0;
            int cx = Cell(player.Position.X), cy = Cell(player.Position.Y);
            for (var x = cx - 1; x <= cx + 1; x++)
            for (var y = cy - 1; y <= cy + 1; y++)
            {
                if (Read(x, y, ref mayRead) is not { } cell) continue;
                foreach (var critter in cell)
                {
                    fauna.Watch(critter, now, movers);
                    if (!look || fauna.Dead(critter.Id, now)) continue;
                    var pose = Fauna.Pose(critter, now);
                    if (pose.Visible && Near(player.Position, pose.X, pose.Y, SeeReach)) See(player.Id, Name(critter.Kind), context);
                }
            }
            if (look) LookAround(player, now, context);
        }
        for (var i = 0; fast && i < vehicles.Count; i++) RunOver(vehicles[i], now, ref mayRead, context);
    }

    private static int Cell(double v) => (int)Math.Floor(v / Fauna.Cell);

    private Critter[]? Read(int x, int y, ref bool mayRead)
    {
        if (!fauna.Known(x, y))
        {
            if (!mayRead || !terrain.Ready((x + 0.5) * Fauna.Cell, (y + 0.5) * Fauna.Cell)) return null;
            mayRead = false;
        }
        return fauna.At(x, y);
    }

    private static bool Near(WorldPos at, double x, double y, double reach) =>
        Math.Abs(at.X - x) <= reach && Math.Abs(at.Y - y) <= reach;

    private static string Name(FaunaKind kind) => kind switch
    {
        FaunaKind.Drake or FaunaKind.Hen => "Duck",
        _ => kind.ToString(),
    };

    // dogs, gulls and pigeons are not of the cells
    private void LookAround(Player player, double now, SimContext context)
    {
        var at = player.Position;
        for (var i = 0; i < _walking; i++)
        {
            if (!Fauna.HasDog(_walkers[i]) || !Near(at, _walkers[i].X, _walkers[i].Y, SeeReach) || fauna.Dead(Fauna.DogId(_walkers[i].Id.Value), now)) continue;
            See(player.Id, "Dog", context);
            break;
        }
        foreach (var (x, y) in pigeonSquares)
            if (Near(at, x, y, SquareReach)) See(player.Id, "Pigeon", context);
        if (!terrain.Ready(at.X, at.Y)) return;
        for (var k = 0; k < 8; k++)
        {
            var (sin, cos) = Math.SinCos(k * Math.PI / 4);
            if (!terrain.IsWater(at.X + cos * SeeReach, at.Y + sin * SeeReach)) continue;
            See(player.Id, "Gull", context);
            break;
        }
    }

    private void See(PlayerId player, string species, SimContext context)
    {
        var bit = 1 << Array.IndexOf(Species, species);
        var seen = _seen.GetValueOrDefault(player);
        if ((seen & bit) != 0) return;
        _seen[player] = seen | bit;
        context.Publish(new WildlifeSeen(player, species, new TextKey($"wildlife.book.{species.ToLowerInvariant()}")));
    }

    // game/js/wildlife.js runOverAnimal: cars, not bikes, scooters or boats; only cats and dogs stand on land here
    private void RunOver(Vehicle v, double now, ref bool mayRead, SimContext context)
    {
        var speed = Math.Abs(v.Speed);
        if (speed < RunOverSpeed || v.Spec.Family is VehicleFamily.Bicycle or VehicleFamily.Scooter or VehicleFamily.Boat or VehicleFamily.Plane
                or VehicleFamily.Helicopter or VehicleFamily.Trailer) return;
        int cx = Cell(v.X), cy = Cell(v.Y);
        for (var x = cx - 1; x <= cx + 1; x++)
        for (var y = cy - 1; y <= cy + 1; y++)
        {
            if (Read(x, y, ref mayRead) is not { } cell) continue;
            foreach (var cat in cell)
            {
                if (cat.Kind != FaunaKind.Cat || fauna.Dead(cat.Id, now)) continue;
                var pose = Fauna.Pose(cat, now);
                if (!Under(v, pose.X, pose.Y, 0.2)) continue;
                v.Speed *= 0.93 + 0.07 * 0.6 * 0.5;
                Lie(new AnimalRunOver(cat.Id, false, (int)(cat.Id % 4), new WorldPos(pose.X, pose.Y, pose.Z), Flung(v), now, true, v.Driver), context);
            }
        }
        for (var i = 0; i < _walking; i++)
        {
            ref readonly var w = ref _walkers[i];
            if (Math.Abs(w.X - v.X) > 12 || Math.Abs(w.Y - v.Y) > 12 || !Fauna.HasDog(w)) continue;
            var id = Fauna.DogId(w.Id.Value);
            if (fauna.Dead(id, now)) continue;
            var pose = fauna.DogPose(w, now);
            if (!Under(v, pose.X, pose.Y, 0.25)) continue;
            v.Speed *= 0.86 + 0.14 * 0.3 * 0.5;
            v.Health -= 2 * 0.7;
            Lie(new AnimalRunOver(id, true, Fauna.DogCoat(w.Id.Value), new WorldPos(pose.X, pose.Y, terrain.TerrainHeight(pose.X, pose.Y)),
                Flung(v), now, speed > GibSpeed, v.Driver), context);
        }
    }

    private static bool Under(Vehicle v, double x, double y, double radius)
    {
        double dx = x - v.X, dy = y - v.Y, fx = Math.Cos(v.Heading), fy = Math.Sin(v.Heading);
        return Math.Abs(dx * fx + dy * fy) < v.Spec.Length / 2 + radius && Math.Abs(dy * fx - dx * fy) < v.Spec.Width / 2 + radius;
    }

    // the direction it was thrown in, as atan2(dy, dx)
    private static double Flung(Vehicle v) => v.Speed < 0 ? v.Heading + Math.PI : v.Heading;

    private void Lie(AnimalRunOver happened, SimContext context)
    {
        fauna.Kill(CarcassOf(happened));
        _lying.RemoveAll(e => happened.Since - e.Since >= Fauna.CarcassSeconds);
        _lying.Add(happened);
        context.Publish(happened);
    }

    /// <summary>The body it leaves behind, the same for the simulation and for every screen.</summary>
    public static Carcass CarcassOf(AnimalRunOver e)
    {
        // flung a little along the car's path
        var (sin, cos) = Math.SinCos(e.Heading);
        return new Carcass(e.Animal, e.Dog ? FaunaKind.Dog : FaunaKind.Cat, e.Coat, e.Where.X + cos * 1.2, e.Where.Y + sin * 1.2,
            (float)e.Where.Height, (float)Math.Atan2(cos, sin), e.Since, e.Small);
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case WeaponFired { Weapon: not "waterpistool" } shot: fauna.Bang(shot.From.X, shot.From.Y, time()); break;
            case Explosion blast: fauna.Bang(blast.Where.X, blast.Where.Y, time()); break;
            case PoliceShotFired shot: fauna.Bang(shot.From.X, shot.From.Y, time()); break;
            // who joins later must see the same bodies
            case PlayerJoined:
                var now = time();
                foreach (var lying in _lying)
                    if (now - lying.Since < Fauna.CarcassSeconds) context.Publish(lying with { Again = true });
                break;
            case AnimalPetted petted when context.Find(petted.Player) is { } who:
                int cx = Cell(who.Position.X), cy = Cell(who.Position.Y);
                for (var x = cx - 1; x <= cx + 1; x++)
                for (var y = cy - 1; y <= cy + 1; y++)
                    if (fauna.Known(x, y))
                        foreach (var critter in fauna.At(x, y))
                            if (Fauna.PetId(critter.Id) == petted.Animal.Value) fauna.Stroke(critter, time(), who.Position.X, who.Position.Y);
                for (var i = 0; i < _walking; i++)
                {
                    var id = Fauna.DogId(_walkers[i].Id.Value);
                    if (Fauna.PetId(id) == petted.Animal.Value)
                        fauna.StrokeDog(id, fauna.DogPose(_walkers[i], time()), time(), who.Position.X, who.Position.Y);
                }
                break;
        }
    }

    // per player the names, so that a guest brings home what was seen on a visit
    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (id, bits) in _seen)
        {
            var names = new JsonArray();
            for (var i = 0; i < Species.Length; i++)
                if ((bits & 1 << i) != 0) names.Add((JsonNode)Species[i]);
            players[id.Value.ToString()] = names;
        }
        return new JsonObject { ["players"] = players };
    }

    public void Load(JsonNode data)
    {
        _seen.Clear();
        foreach (var (id, names) in data["players"] as JsonObject ?? [])
        {
            if (!int.TryParse(id, out var number)) continue;
            var bits = 0;
            foreach (var name in names as JsonArray ?? [])
                if (Array.IndexOf(Species, name?.ToString()) is >= 0 and var index) bits |= 1 << index;
            _seen[new PlayerId(number)] = bits;
        }
    }

    public void Reset()
    {
        _seen.Clear();
        _lying.Clear();
        fauna.Clear();
    }
}
