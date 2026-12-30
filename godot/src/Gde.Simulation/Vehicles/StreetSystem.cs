using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Parking;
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

public sealed partial class StreetSystem(VehicleSystem vehicles, IVehicleWorld world, Func<PlayerId, string, TuningParts>? tuning = null) : ISystem
{
    private const double SpawnMin = 60, SpawnMax = 110, LeaveRange = 90, KeepUntouched = 150, KeepUsed = 350, Jumped = 80, TunedReach = 8;
    private const int Every = 15, PerPlayer = 40, Ceiling = 120;

    private readonly record struct Held(long Id, double X, double Y);

    /// <summary>By bay key; a car out of the traffic has a negative key.</summary>
    private readonly Dictionary<long, Held> _held = [];
    private readonly Dictionary<int, (double X, double Y)> _seen = [];
    private readonly List<Bay> _near = [];
    private readonly Dictionary<long, Bay> _placed = [];
    private readonly List<long> _gone = [];
    private readonly HashSet<EntityId> _retired = [];
    private ParkingBays _bays = ParkingBays.Empty;
    private long _taken;
    private int _paint;

    private const double RackReach = 4;
    private readonly Dictionary<PlayerId, EntityId> _borrowed = [];

    public void Handle(ICommand command, SimContext context)
    {
        if (command is TakeScenery scenery) Take(scenery, context);
        if (command is not BorrowRackBike take || context.Find(take.Player) is not { Connected: true } player
            || vehicles.VehicleOf(take.Player) is not null || player.Position.DistanceTo(take.Rack) > RackReach) return;
        // one borrowed bike at a time: the last one goes back where nobody is on it
        if (_borrowed.TryGetValue(take.Player, out var old) && vehicles.Find(old) is { } left && !Occupied(left, context)) vehicles.Remove(old);
        _borrowed[take.Player] = vehicles.Spawn("stadsfiets", player.Position.X, player.Position.Y, player.Heading, lent: true).Id;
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
        if (_moving.Count > 0) Move(context);
        if (context.Tick % Every != 0) return;
        Stand();
        var players = context.Players;
        var anyone = false;
        for (var i = 0; i < players.Count; i++) anyone |= players[i].Connected;
        if (!anyone) return;
        Sweep(context);
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected) continue;
            Fill(players[i], context);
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
            if (v.Towing is not null || v.TowedBy is not null || Occupied(v, context) || Maneuvering(key)) continue;
            var untouched = v.Speed == 0 && v.Health >= 100 && Math.Abs(v.X - held.X) < 0.1 && Math.Abs(v.Y - held.Y) < 0.1;
            var keep = untouched ? KeepUntouched : KeepUsed;
            var close = false;
            var players = context.Players;
            for (var i = 0; i < players.Count && !close; i++)
                close = players[i].Connected && Square(players[i].Position.X - v.X, players[i].Position.Y - v.Y) < keep * keep;
            // the place emptied with the hour: the car goes, but only out of sight
            var doubled = _double.Contains(key);
            var emptied = untouched && key > 0 && _placed.TryGetValue(key, out var bay)
                && (doubled ? !DoubleHere(bay, Hour) : Taken?.Invoke(bay) == false);
            var left = emptied && !AnyWithin(context, v.X, v.Y, LeaveRange);
            // near enough to see it go, not so near that it starts under your nose
            if (emptied && !left && !doubled && MayStart(context) && !AnyWithin(context, v.X, v.Y, TooClose)
                && StartLeaving(context, key, _placed[key], v)) continue;
            if (left)
            {
                _gone.Add(key);
                _retired.Add(v.Id);
            }
            // cars from the traffic (negative key) are somebody's loot and stay
            else if (!close || untouched && key > 0 && Reserved?.Invoke(v.X, v.Y) == true)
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
            _placed.Remove(key);
            _double.Remove(key);
        }
    }

    private static bool AnyWithin(SimContext context, double x, double y, double range)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && Square(players[i].Position.X - x, players[i].Position.Y - y) < range * range) return true;
        return false;
    }

    private static bool Occupied(Vehicle v, SimContext context)
    {
        foreach (var seat in v.Occupants)
            if (seat is { } p && context.Find(p) is { Connected: true }) return true;
        return false;
    }

    private static double Square(double x, double y) => x * x + y * y;

    // kept here: written in the loop the list was made anew on every call
    private static readonly double[] Rings = [50, 80, SpawnMax];

    private void Fill(Player player, SimContext context)
    {
        var at = player.Position;
        // somebody who just arrived or jumped here gets the whole street at once, behind the loading screen
        var fresh = !_seen.TryGetValue(player.Id.Value, out var was) || Square(at.X - was.X, at.Y - was.Y) > Jumped * Jumped;
        _seen[player.Id.Value] = (at.X, at.Y);
        var around = 0;
        foreach (var held in _held.Values)
            if (Square(at.X - held.X, at.Y - held.Y) < KeepUntouched * KeepUntouched) around++;
        if (around >= PerPlayer) return;
        _near.Clear();
        _bays.Near(at.X, at.Y, SpawnMax, _near);
        // the nearest first, in rings: a full car park must not take the whole budget from the street beside you
        var inner = -1.0;
        foreach (var outer in Rings)
        {
            foreach (var bay in _near)
            {
                var distance = Square(at.X - bay.X, at.Y - bay.Y);
                if (distance > outer * outer || inner > 0 && distance <= inner * inner) continue;
                if (around >= PerPlayer || _held.Count >= Ceiling) return;
                if (_double.Count < AtOnce && DoubleHere(bay, Hour) && (fresh || distance >= SpawnMin * SpawnMin)) DoublePark(bay);
                if (_held.ContainsKey(bay.Key))
                {
                    _placed.TryAdd(bay.Key, bay); // after loading
                    continue;
                }
                if (!fresh && distance < SpawnMin * SpawnMin)
                {
                    // nothing appears out of thin air this close: it drives up and parks
                    if (distance > ArriveFrom * ArriveFrom && bay.Lane is not null && MayStart(context) && Taken?.Invoke(bay) != false
                        && StartArriving(context, bay)) around++;
                    continue;
                }
                if (Place(bay) is not { } v) continue;
                _held[bay.Key] = new Held(v.Id.Value, v.X, v.Y);
                _placed[bay.Key] = bay;
                around++;
            }
            inner = outer;
        }
    }

    private Vehicle? Place(Bay bay)
    {
        if (Plan(bay) is not var (model, paint, x, y, heading)) return null;
        if (!vehicles.Catalog.TryGet(model, out var size) || !Room(x, y, heading, size)) return null;
        return Spawn(model, paint, x, y, heading);
    }

    // what stands in this place today, and exactly how
    private (string Model, int Paint, double X, double Y, double Heading)? Plan(Bay bay)
    {
        if (Taken?.Invoke(bay) == false) return null;
        var (model, paint, x, y, heading) = (bay.Model, bay.Paint, bay.X, bay.Y, bay.Heading);
        if (bay.Real)
        {
            if (CarFor(bay) is not var (spec, colour)) return null;
            (model, paint) = (spec.Id, colour);
            var (turn, along, across) = ParkingOccupancy.Imperfect(bay.Key, bay.Kind, spec.Length, spec.Width, bay.Length, bay.Width, bay.Alone);
            double cos = Math.Cos(heading), sin = Math.Sin(heading);
            (x, y, heading) = (x + cos * along - sin * across, y + sin * along + cos * across, heading + turn);
        }
        return (model, paint, x, y, heading);
    }

    private Vehicle Spawn(string model, int paint, double x, double y, double heading)
    {
        var v = vehicles.Spawn(model, x, y, heading, foreign: true);
        v.Paint = paint;
        v.Locked = v.Spec.Family is VehicleFamily.Car or VehicleFamily.Truck;
        Dress?.Invoke(v);
        return v;
    }

    // another car every day, on a drive the same one; the first that fits the bay
    private (VehicleSpec Spec, int Paint)? CarFor(Bay bay)
    {
        var day = bay.Kind == BayClass.Driveway ? 0 : Day?.Invoke() ?? 0;
        for (var attempt = 0; attempt < 6; attempt++)
        {
            var random = (int)(ParkingOccupancy.Roll(bay.Key, day, 31 + attempt) * int.MaxValue);
            var look = TrafficLooks.Of(false, TrafficLooks.Variant(random, bay.Profile, 12), parked: true);
            if (vehicles.Catalog.TryGet(look.Model, out var spec) && spec.Length <= bay.Length - 0.2 && spec.Width <= bay.Width + 0.1)
                return (spec, look.Paint);
        }
        return null;
    }

    /// <summary>The game hour since the start of the calendar.</summary>
    private int Hour => Clock?.Invoke() ?? 0;

    public Func<int>? Clock { get; set; }

    /// <summary>The game day, which decides what stands in a place of the real data.</summary>
    public Func<int>? Day { get; set; }

    /// <summary>Whether a car stands at this place at this time of day; without it every place is taken.</summary>
    public Func<Bay, bool>? Taken { get; set; }

    /// <summary>Places under a roof: nothing is parked there, whatever the street data says.</summary>
    public Func<double, double, bool>? Indoors { get; set; }

    private bool Room(double x, double y, double heading, VehicleSpec size)
    {
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
        {
            var other = list[i];
            if (Square(other.X - x, other.Y - y) < 64 && Overlap(x, y, heading, size, other, 0.1)) return false;
        }
        return Free(x, y, heading, size, 0.1);
    }

    // no roof, water, reserved road or wall here
    private bool Free(double x, double y, double heading, VehicleSpec size, double margin)
    {
        if (Indoors?.Invoke(x, y) == true) return false;
        if (Reserved?.Invoke(x, y) == true || world.SurfaceAt(x, y) is Surface.Water or Surface.OpenWater) return false;
        Span<Obstacle> found = stackalloc Obstacle[24];
        var reach = size.Length / 2 - 0.6;
        var n = world.Obstacles(x, y, 3, found);
        double cx = Math.Cos(heading) * reach, cy = Math.Sin(heading) * reach;
        for (var i = 0; i < n; i++)
            for (var k = -1; k <= 1; k++)
                if (Distance(found[i], x + cx * k, y + cy * k) < found[i].Radius + size.Width / 2 + margin) return false;
        return true;
    }

    // two boxes, by their four axes: cars in bays beside each other stand 2.5 m apart
    private static bool Overlap(double x, double y, double heading, VehicleSpec size, Vehicle other, double margin)
    {
        double c = Math.Cos(heading), s = Math.Sin(heading), oc = Math.Cos(other.Heading), os = Math.Sin(other.Heading);
        foreach (var (ax, ay) in (ReadOnlySpan<(double, double)>)[(c, s), (-s, c), (oc, os), (-os, oc)])
        {
            var mine = Math.Abs(ax * c + ay * s) * size.Length / 2 + Math.Abs(ay * c - ax * s) * size.Width / 2;
            var theirs = Math.Abs(ax * oc + ay * os) * other.Spec.Length / 2 + Math.Abs(ay * oc - ax * os) * other.Spec.Width / 2;
            if (Math.Abs((other.X - x) * ax + (other.Y - y) * ay) > mine + theirs + margin) return false;
        }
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
            case Gde.Police.PoliceVehicleTaken police:
                vehicles.Handle(new EnterVehicle(police.Player, Drop(police.Model, police.Where, police.Heading, 0).Id), context);
                break;
            // somebody was taken off their bicycle without a car in the way: it lies there for whoever wants it
            case Gde.Combat.CyclistDown { Dropped: true } down:
                var ahead = Math.Min(3, down.BikeSpeed * 0.3);
                var look = TrafficLooks.Of(true, down.Variant);
                Drop(look.Model, new WorldPos(down.Where.X + Math.Cos(down.Heading) * ahead, down.Where.Y + Math.Sin(down.Heading) * ahead, down.Where.Height),
                    down.Heading, look.Paint, fallen: true);
                break;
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
        if (taken.Bike)
        {
            var bike = TrafficLooks.Of(true, taken.Variant);
            vehicles.Handle(new EnterVehicle(taken.Player, Drop(bike.Model, taken.Where, taken.Heading, bike.Paint).Id), context);
            return;
        }
        var rig = TrafficRigs.Of(taken.Variant);
        var v = vehicles.Spawn(rig.Model, taken.Where.X, taken.Where.Y, taken.Heading, foreign: true);
        v.Paint = TrafficLooks.Of(false, taken.Variant).Paint;
        // a tuned car of the traffic stays the car it was
        if (Gde.Racing.CarMeet.Traffic(taken.Variant) is { } look) (v.Paint, v.Tuning) = (look.Paint, look.Parts);
        if (rig.Trailer is not null) vehicles.Couple(v, vehicles.Spawn(rig.Trailer, v.X, v.Y, v.Heading));
        _held[--_taken] = new Held(v.Id.Value, v.X, v.Y);
        vehicles.Handle(new EnterVehicle(taken.Player, v.Id), context);
    }

    public void Reset()
    {
        _seen.Clear();
        _moving.Clear();
        _standing.Clear();
        _refused.Clear();
    }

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
        _placed.Clear();
        _moving.Clear();
        _double.Clear();
        foreach (var row in save["held"].Items())
            _held[row[0].Long()] = new Held(row[1].Long(), row[2].Num(), row[3].Num());
    }
}
