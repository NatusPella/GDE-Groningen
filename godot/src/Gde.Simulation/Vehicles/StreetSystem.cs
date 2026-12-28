using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Traffic;

namespace Gde.Vehicles;

/// <summary>Visible parts of an upgraded vehicle, bits of <see cref="Vehicle.Tuning"/>.</summary>
[Flags]
public enum TuningParts { None = 0, Engine = 1, Exhaust = 2, Grip = 4, Brakes = 8, Diff = 16 }

/// <summary>
/// The vehicles of the street: parked ones appear round every player and can be taken, a car taken out of the
/// traffic becomes a vehicle, and a respray or an upgrade shows on the vehicle. Parked vehicles belong to the
/// world: every player sees the same ones.
/// </summary>
/// <param name="tuning">The visible upgrades a player has for a vehicle of this model.</param>
/// <summary>Take a bike out of the rack you stand at (game/js/rideprops.js).</summary>
public sealed record BorrowRackBike(PlayerId Player, WorldPos Rack) : ICommand;

public sealed class StreetSystem(VehicleSystem vehicles, IVehicleWorld world, Func<PlayerId, string, TuningParts>? tuning = null) : ISystem
{
    private const double SpawnMin = 35, SpawnMax = 110, KeepUntouched = 150, KeepUsed = 350, Jumped = 80, TunedReach = 8;
    private const int Every = 15, PerPlayer = 24, Ceiling = 96;

    private readonly record struct Held(long Id, double X, double Y);

    /// <summary>By bay key; a car out of the traffic has a negative key.</summary>
    private readonly Dictionary<long, Held> _held = [];
    private readonly Dictionary<int, (double X, double Y)> _seen = [];
    private readonly List<Bay> _near = [];
    private readonly List<long> _gone = [];
    private readonly HashSet<EntityId> _retired = [];
    private ParkingBays _bays = ParkingBays.Empty;
    private long _taken;
    private int _paint;

    private const double RackReach = 4;
    private readonly Dictionary<PlayerId, EntityId> _borrowed = [];

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not BorrowRackBike take || context.Find(take.Player) is not { Connected: true } player
            || vehicles.VehicleOf(take.Player) is not null || player.Position.DistanceTo(take.Rack) > RackReach) return;
        // one borrowed bike at a time: the last one goes back where nobody is on it
        if (_borrowed.TryGetValue(take.Player, out var old) && vehicles.Find(old) is { } left && !Occupied(left, context)) vehicles.Remove(old);
        _borrowed[take.Player] = vehicles.Spawn("stadsfiets", player.Position.X, player.Position.Y, player.Heading).Id;
    }

    public string Key => "vehicles.street";

    /// <summary>Places where nothing may be parked for now, such as the road of a chase.</summary>
    public Func<double, double, bool>? Reserved { get; set; }

    /// <summary>Gives a parked car that just appeared its own look, such as at a car meet.</summary>
    public Action<Vehicle>? Dress { get; set; }

    /// <summary>Vehicles of the street that still exist.</summary>
    public int Count => _held.Count;

    public void Use(ParkingBays bays) => _bays = bays;

    public bool IsStreet(EntityId id)
    {
        foreach (var held in _held.Values)
            if (held.Id == id.Value) return true;
        return false;
    }

    public void Tick(SimContext context)
    {
        if (context.Tick % Every != 0) return;
        var players = context.Players;
        var anyone = false;
        for (var i = 0; i < players.Count; i++) anyone |= players[i].Connected;
        if (!anyone) return;
        Sweep(context);
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected) continue;
            Fill(players[i]);
            Tune(players[i]);
        }
    }

    private void Sweep(SimContext context)
    {
        _gone.Clear();
        _retired.Clear();
        foreach (var (key, held) in _held)
        {
            if (vehicles.Find(new EntityId(held.Id)) is not { } v) { _gone.Add(key); continue; }
            if (v.Towing is not null || v.TowedBy is not null || Occupied(v, context)) continue;
            var untouched = v.Speed == 0 && v.Health >= 100 && Math.Abs(v.X - held.X) < 0.1 && Math.Abs(v.Y - held.Y) < 0.1;
            var keep = untouched ? KeepUntouched : KeepUsed;
            var close = false;
            var players = context.Players;
            for (var i = 0; i < players.Count && !close; i++)
                close = players[i].Connected && Square(players[i].Position.X - v.X, players[i].Position.Y - v.Y) < keep * keep;
            // cars from the traffic (negative key) are somebody's loot and stay
            if (!close || untouched && key > 0 && Reserved?.Invoke(v.X, v.Y) == true)
            {
                _gone.Add(key);
                // untouched and out of everybody's sight: the object can be a parked car again
                if (!close && untouched) _retired.Add(v.Id);
            }
        }
        foreach (var key in _gone)
        {
            var id = new EntityId(_held[key].Id);
            if (_retired.Contains(id)) vehicles.Retire(id);
            else vehicles.Remove(id);
            _held.Remove(key);
        }
    }

    private static bool Occupied(Vehicle v, SimContext context)
    {
        foreach (var seat in v.Occupants)
            if (seat is { } p && context.Find(p) is { Connected: true }) return true;
        return false;
    }

    private static double Square(double x, double y) => x * x + y * y;

    private void Fill(Player player)
    {
        var at = player.Position;
        // somebody who just arrived or jumped here gets the whole street at once, behind the loading screen
        var fresh = !_seen.TryGetValue(player.Id.Value, out var was) || Square(at.X - was.X, at.Y - was.Y) > Jumped * Jumped;
        _seen[player.Id.Value] = (at.X, at.Y);
        var around = 0;
        foreach (var held in _held.Values)
            if (Square(at.X - held.X, at.Y - held.Y) < KeepUntouched * KeepUntouched) around++;
        _near.Clear();
        _bays.Near(at.X, at.Y, SpawnMax, _near);
        foreach (var bay in _near)
        {
            if (around >= PerPlayer || _held.Count >= Ceiling) return;
            if (_held.ContainsKey(bay.Key) || (!fresh && Square(at.X - bay.X, at.Y - bay.Y) < SpawnMin * SpawnMin)) continue;
            if (!Room(bay)) continue;
            var v = vehicles.Spawn(bay.Model, bay.X, bay.Y, bay.Heading, foreign: true);
            v.Paint = bay.Paint;
            v.Locked = v.Spec.Family is VehicleFamily.Car or VehicleFamily.Truck;
            Dress?.Invoke(v);
            _held[bay.Key] = new Held(v.Id.Value, v.X, v.Y);
            around++;
        }
    }

    /// <summary>Whether a car stands at this place at this time of day; without it every place is taken.</summary>
    public Func<Bay, bool>? Taken { get; set; }

    /// <summary>Places under a roof: nothing is parked there, whatever the street data says.</summary>
    public Func<double, double, bool>? Indoors { get; set; }

    private bool Room(Bay bay)
    {
        if (Indoors?.Invoke(bay.X, bay.Y) == true || Taken?.Invoke(bay) == false) return false;
        if (Reserved?.Invoke(bay.X, bay.Y) == true || world.SurfaceAt(bay.X, bay.Y) is Surface.Water or Surface.OpenWater) return false;
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
            if (Square(list[i].X - bay.X, list[i].Y - bay.Y) < 25) return false;
        Span<Obstacle> found = stackalloc Obstacle[24];
        var n = world.Obstacles(bay.X, bay.Y, 3, found);
        double cx = Math.Cos(bay.Heading) * 1.6, cy = Math.Sin(bay.Heading) * 1.6;
        for (var i = 0; i < n; i++)
            for (var k = -1; k <= 1; k++)
                if (Distance(found[i], bay.X + cx * k, bay.Y + cy * k) < found[i].Radius + 1) return false;
        return true;
    }

    private static double Distance(Obstacle o, double x, double y)
    {
        double ex = o.Bx - o.Ax, ey = o.By - o.Ay, l2 = ex * ex + ey * ey;
        var t = l2 > 1e-12 ? Math.Clamp(((x - o.Ax) * ex + (y - o.Ay) * ey) / l2, 0, 1) : 0;
        return Math.Sqrt(Square(x - o.Ax - ex * t, y - o.Ay - ey * t));
    }

    // upgrades show on the vehicle its owner drives or stands beside
    private void Tune(Player player)
    {
        if (tuning is null) return;
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
        {
            var v = list[i];
            var own = v.Driver == player.Id ||
                (v.Driver is null && !v.Foreign && Square(v.X - player.Position.X, v.Y - player.Position.Y) < TunedReach * TunedReach);
            // upgrades belong to the own car, not to a stolen one of the same model
            if (!own || v.StolenBy is not null) continue;
            var parts = tuning(player.Id, v.Spec.Id);
            if (parts != TuningParts.None) v.Tuning = parts;
        }
    }

    private readonly Dictionary<PlayerId, (EntityId Vehicle, int Paint)> _before = [];

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case TrafficCarTaken taken: TakeOver(taken, context); break;
            case Gde.Economy.WorkUndone { Paint: true } undone when _before.Remove(undone.Player, out var was) && vehicles.Find(was.Vehicle) is { } back:
                back.Paint = was.Paint;
                break;
            case VehicleResprayed sprayed when vehicles.VehicleOf(sprayed.Player) is { } v:
                _before[sprayed.Player] = (v.Id, v.Paint);
                if (TrafficLooks.ShopPaint(sprayed.Paint) is > 0 and var chosen)
                {
                    v.Paint = chosen;
                    break;
                }
                // never the colour it had: the police look for that one
                _paint = (_paint + 3) % TrafficLooks.Standard;
                if (v.Paint == _paint + 1) _paint = (_paint + 1) % TrafficLooks.Standard;
                v.Paint = _paint + 1;
                break;
            case PlayerLeft left: _seen.Remove(left.Player.Value); break;
        }
    }

    /// <summary>The driver gets out and the car is taken: theft, without violence.</summary>
    private void TakeOver(TrafficCarTaken taken, SimContext context)
    {
        var rig = TrafficRigs.Of(taken.Variant);
        var v = vehicles.Spawn(rig.Model, taken.Where.X, taken.Where.Y, taken.Heading, foreign: true);
        v.Paint = TrafficLooks.Of(false, taken.Variant).Paint;
        // a tuned car of the traffic stays the car it was
        if (Gde.Racing.CarMeet.Traffic(taken.Variant) is { } look) (v.Paint, v.Tuning) = (look.Paint, look.Parts);
        if (rig.Trailer is not null) vehicles.Couple(v, vehicles.Spawn(rig.Trailer, v.X, v.Y, v.Heading));
        _held[--_taken] = new Held(v.Id.Value, v.X, v.Y);
        vehicles.Handle(new EnterVehicle(taken.Player, v.Id), context);
    }

    public void Reset() => _seen.Clear();

    public JsonNode Save()
    {
        var rows = new JsonArray();
        foreach (var (key, held) in _held) rows.Add(new JsonArray(key, held.Id, held.X, held.Y));
        return new JsonObject { ["taken"] = _taken, ["paint"] = _paint, ["held"] = rows };
    }

    public void Load(JsonNode data)
    {
        // through text: a value read from a file and one made here do not have the same type
        var save = JsonNode.Parse(data.ToJsonString())!;
        _taken = save["taken"].Long();
        _paint = save["paint"].Int();
        _held.Clear();
        foreach (var row in save["held"].Items())
            _held[row[0].Long()] = new Held(row[1].Long(), row[2].Num(), row[3].Num());
    }
}
