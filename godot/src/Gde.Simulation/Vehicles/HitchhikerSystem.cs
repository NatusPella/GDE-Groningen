using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Vehicles;

/// <summary>A line of the hitchhiker for one occupant of the car; {0} is <paramref name="Place"/>.</summary>
public sealed record HitchSaid(PlayerId Player, TextKey Line, string Place) : IEvent;

/// <summary>The ride began: where the driver is asked to go.</summary>
public sealed record HitchRide(PlayerId Player, double X, double Y) : IEvent;

/// <summary>A place to stand at the side of the road, with the name of the nearest village or district.</summary>
public readonly record struct HitchStop(WorldPos Where, string Place);

/// <summary>
/// A hitchhiker with a story (issue 1618), one in the world at a time: they stand at a bus stop some way from a driver,
/// get in when a car with a free seat stops beside them, talk on the way and pay at the other end. Once a game day per driver.
/// </summary>
public sealed class HitchhikerSystem(VehicleSystem vehicles, Func<IReadOnlyList<HitchStop>> stops, Func<int> day, Action<PlayerId, long, SimContext> pay) : ISystem
{
    public const int Stories = 5, Lines = 3;
    public const double SpawnFrom = 200, SpawnTo = 700, Forget = 1000, PickUp = 8, Arrive = 35, TripFrom = 1200, TripTo = 4000;
    private const double Still = 1.5, LineSeconds = 15;
    private const int Every = 6, LookEvery = 60;

    private readonly Dictionary<PlayerId, int> _rode = [];
    private HitchStop _from, _to;
    private PlayerId? _driver;
    private EntityId _car;
    private int _story, _line;
    private long _next;

    public string Key => "vehicles.hitchhiker";

    /// <summary>Where the hitchhiker waits with a thumb out; null when there is none or they sit in a car.</summary>
    public WorldPos? Waiting { get; private set; }

    /// <summary>Picks the face and clothes, the same on every machine.</summary>
    public int Seed { get; private set; }

    public PlayerId? Driver => _driver;

    public WorldPos Destination => _to.Where;

    public void Tick(SimContext context)
    {
        if (context.Tick % Every != 0) return;
        if (_driver is { } driver) Ride(driver, context);
        else if (Waiting is { } at) Wait(at, context);
        else if (context.Tick % LookEvery == 0) Look(context);
    }

    private void Look(SimContext context)
    {
        var today = day();
        for (var i = 0; i < context.Players.Count; i++)
        {
            var player = context.Players[i];
            if (!player.Connected || _rode.GetValueOrDefault(player.Id, -1) == today || CarOf(player.Id) is null) continue;
            var seed = (uint)(today * 2654435761u + (uint)player.Id.Value * 40503u);
            var all = stops();
            if (Pick(all, player.Position, SpawnFrom, SpawnTo, "", seed) is not { } from) continue;
            if (Pick(all, from.Where, TripFrom, TripTo, from.Place, seed / 7 + 1) is not { } to) continue;
            (_from, _to, Waiting) = (from, to, from.Where);
            Seed = (int)(seed % (1 << 20));
            _story = (int)(seed % Stories);
            return;
        }
    }

    // the seed-th of the stops in the ring, so that no list has to be made
    private static HitchStop? Pick(IReadOnlyList<HitchStop> all, WorldPos around, double from, double to, string notPlace, uint seed)
    {
        var count = 0;
        for (var i = 0; i < all.Count; i++)
            if (Fits(all[i], around, from, to, notPlace)) count++;
        if (count == 0) return null;
        var wanted = (int)(seed % (uint)count);
        for (var i = 0; i < all.Count; i++)
            if (Fits(all[i], around, from, to, notPlace) && wanted-- == 0) return all[i];
        return null;
    }

    private static bool Fits(in HitchStop stop, WorldPos around, double from, double to, string notPlace) =>
        stop.Place != notPlace && stop.Where.DistanceTo(around) is var d && d >= from && d <= to;

    // the car this player drives, when somebody can get in
    private Vehicle? CarOf(PlayerId player)
    {
        if (vehicles.VehicleOf(player) is not { } car || car.Spec.Family != VehicleFamily.Car || car.SeatOf(player) != 0 || car.Wrecked) return null;
        for (var seat = 1; seat < car.Occupants.Length; seat++)
            if (car.Occupants[seat] is null) return car;
        return null;
    }

    private void Wait(WorldPos at, SimContext context)
    {
        var anyNear = false;
        for (var i = 0; i < context.Players.Count; i++)
        {
            var player = context.Players[i];
            if (!player.Connected) continue;
            var distance = player.Position.DistanceTo(at);
            anyNear |= distance <= Forget;
            if (distance > PickUp || CarOf(player.Id) is not { } car || Math.Abs(car.Speed) > Still) continue;
            (_driver, _car, Waiting, _line) = (player.Id, car.Id, null, 0);
            _next = context.Tick + (long)(LineSeconds / Simulation.TickSeconds);
            _rode[player.Id] = day();
            context.Publish(new HitchRide(player.Id, _to.Where.X, _to.Where.Y));
            Say(car, new TextKey("hitch.ask"), _to.Place, context);
            return;
        }
        if (!anyNear) Waiting = null;
    }

    private void Ride(PlayerId driver, SimContext context)
    {
        if (context.Find(driver) is not { Connected: true } player || vehicles.VehicleOf(driver) is not { } car
            || car.Id != _car || car.SeatOf(driver) != 0 || car.Wrecked)
        {
            context.Publish(new HitchSaid(driver, new TextKey("hitch.left"), ""));
            _driver = null;
            return;
        }
        if (player.Position.DistanceTo(_to.Where) <= Arrive && Math.Abs(car.Speed) <= Still)
        {
            var reward = Reward(_from.Where, _to.Where);
            pay(driver, reward, context);
            Say(car, new TextKey($"hitch.thanks.{_story}"), _to.Place, context);
            _driver = null;
            return;
        }
        if (_line >= Lines || context.Tick < _next) return;
        Say(car, new TextKey($"hitch.story.{_story}.{_line++}"), _to.Place, context);
        _next = context.Tick + (long)(LineSeconds / Simulation.TickSeconds);
    }

    public static long Reward(WorldPos from, WorldPos to) => Math.Clamp(10 + (long)(from.DistanceTo(to) / 200), 15, 40);

    private static void Say(Vehicle car, TextKey line, string place, SimContext context)
    {
        foreach (var occupant in car.Occupants)
            if (occupant is { } player) context.Publish(new HitchSaid(player, line, place));
    }

    public JsonNode Save()
    {
        var rode = new JsonObject();
        foreach (var (player, when) in _rode) rode[player.Value.ToString()] = when;
        return new JsonObject { ["rode"] = rode };
    }

    public void Load(JsonNode data)
    {
        (_driver, Waiting) = (null, null);
        _rode.Clear();
        foreach (var (player, when) in data["rode"] as JsonObject ?? [])
            _rode[new PlayerId(int.Parse(player))] = when!.GetValue<int>();
    }

    public void Reset() => (_driver, Waiting) = (null, null);
}
