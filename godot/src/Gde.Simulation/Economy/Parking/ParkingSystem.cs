using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Parking;

/// <summary>Pays the next half hour for the own vehicle parked near this meter.</summary>
public sealed record BuyParking(PlayerId Player) : ICommand;

/// <summary>Puts the own vehicle the player drives into the garage here.</summary>
public sealed record StoreInGarage(PlayerId Player) : ICommand;

/// <summary>Takes a stored vehicle out of the garage and pays for its stay.</summary>
public sealed record FetchFromGarage(PlayerId Player, int Index = -1) : ICommand;

/// <summary>The player's own setting "Parkeerbeleid": off parks free and without a ticket. Not saved; told again after joining.</summary>
public sealed record SetParkingRules(PlayerId Player, bool Paid) : ICommand;

public sealed record ParkingNotice(PlayerId Player, TextKey Text, long Amount = 0, int Minutes = 0) : IEvent;

/// <summary>A garage: where its gate is.</summary>
public readonly record struct GarageSite(string Id, double X, double Y);

/// <summary>
/// Paid parking, the warden and the garages (game/js/parkeerbon.js, parkeerwacht.js, parkeergarage.js). Per player: a ticket is
/// for whoever parked the vehicle, and a garage holds what that player put in. A game minute is a real second.
/// </summary>
public sealed class ParkingSystem(ParkingMap map, VehicleSystem vehicles, IWallet wallet, Func<EntityId, bool> fromStreet) : ISystem
{
    public const double BayReach = 3.5, ZoneReach = 25, MeterReach = 3, OwnerGone = 12, GarageReach = 15;
    private const double WardenStart = 22, WardenStop = 1.6, WardenSpeed = 1.5, WriteSeconds = 3, MeterToCar = 60;
    private const int Wardens = 2;

    public static readonly GarageSite[] Garages = [new("forum", 403, 73), new("ossenmarkt", -136, -269)];

    private sealed class Parked
    {
        public required long Vehicle;
        public required PlayerId Owner;
        public double Since = -1, PaidUntil;
        public bool Ticketed;
        /// <summary>The car park it stands in and since which game minute, for the bill on leaving.</summary>
        public (Lot Lot, Zone? Zone, double From)? In;
    }

    public sealed class Warden
    {
        public required long Vehicle;
        public required PlayerId Owner;
        public required Ticket Ticket;
        public WorldPos Position, Home;
        public double Heading, Writing;
        public bool Leaving;
    }

    private readonly record struct Stored(string Spec, int Paint, int Tuning, double Health, double Fuel, double Since, string Garage);

    private readonly List<Parked> _parked = [];
    private readonly List<Warden> _wardens = [];
    private readonly Dictionary<int, List<Stored>> _garages = [];
    private double _seconds;
    private readonly HashSet<int> _free = [];

    public bool Pays(PlayerId player) => !_free.Contains(player.Value);

    public void SetRules(PlayerId player, bool paid)
    {
        if (paid) _free.Remove(player.Value);
        else _free.Add(player.Value);
    }

    /// <summary>Whether a person cannot be here: a wall or a hall.</summary>
    public Func<double, double, bool>? Blocked { get; set; }

    // the warden comes and goes along a straight line that is free of walls all the way, the longest there is
    private WorldPos WayIn(Vehicle v, double first)
    {
        foreach (var reach in (ReadOnlySpan<double>)[WardenStart, 14, 8, 4])
            for (var k = 0; k < 16; k++)
            {
                var angle = first + k * Math.PI / 8;
                double dx = Math.Cos(angle), dy = Math.Sin(angle);
                var free = true;
                for (var d = WardenStop; d <= reach && free; d += 0.4) free = Blocked?.Invoke(v.X + dx * d, v.Y + dy * d) != true;
                if (free) return new WorldPos(v.X + dx * reach, v.Y + dy * reach, v.Z);
            }
        // walled in on every side: stands beside the car and writes
        return new WorldPos(v.X + Math.Cos(first) * WardenStop, v.Y + Math.Sin(first) * WardenStop, v.Z);
    }

    public string Key => "parking";
    public ParkingMap Map => map;
    public IReadOnlyList<Warden> Walking => _wardens;

    public int StoredAt(PlayerId player, string garage) =>
        _garages.TryGetValue(player.Value, out var list) ? list.Count(s => s.Garage == garage) : 0;

    /// <summary>The cars of a player in a garage, in the order of the bays.</summary>
    public IReadOnlyList<(string Spec, int Paint)> StoredCars(PlayerId player, string garage) =>
        _garages.TryGetValue(player.Value, out var list) ? [.. list.Where(s => s.Garage == garage).Select(s => (s.Spec, s.Paint))] : [];

    /// <summary>Whether something at this spot and height is down in the car park under the Forum.</summary>
    public Func<double, double, double, bool>? InCarPark { get; set; }

    /// <summary>The garage here: down in the car park under the Forum, or at the mouth of one.</summary>
    public GarageSite? GarageAt(double x, double y, double z) => InCarPark?.Invoke(x, y, z) == true ? Garages[0] : GarageNear(x, y);

    public static GarageSite? GarageNear(double x, double y)
    {
        foreach (var site in Garages)
            if ((site.X - x) * (site.X - x) + (site.Y - y) * (site.Y - y) < GarageReach * GarageReach) return site;
        return null;
    }

    /// <summary>Whether this vehicle is somebody's own car: bought or their first one, not one from the street.</summary>
    public bool Owns(Vehicle v) =>
        v.Spec.Family is VehicleFamily.Car or VehicleFamily.Truck && !v.Foreign && !v.Lent && !fromStreet(v.Id);

    /// <summary>What the meter here would ask of this player now, in whole euros; null when there is nothing to buy.</summary>
    public (long Euros, int Minutes)? Offer(PlayerId player, WorldPos at, double now)
    {
        if (!Pays(player) || !map.MeterNear(at.X, at.Y, MeterReach) || Car(player, at) is not var (parked, v) || map.ZoneNear(v.X, v.Y, ZoneReach) is not { } zone) return null;
        if (ParkingRules.Buy(zone, now, parked.PaidUntil) is not var (cents, until)) return null;
        return (Math.Max(1, (cents + 99) / 100), (int)(until - now));
    }

    private (Parked, Vehicle)? Car(PlayerId player, WorldPos at)
    {
        foreach (var parked in _parked)
            if (parked.Owner == player && vehicles.Find(new EntityId(parked.Vehicle)) is { Driver: null } v
                && Math.Abs(v.X - at.X) < MeterToCar && Math.Abs(v.Y - at.Y) < MeterToCar) return (parked, v);
        return null;
    }

    /// <summary>Game minutes since the start of the calendar.</summary>
    public static double Now(IClock? clock) => clock is null ? 0 : clock.Day * 1440 + clock.Hour * 60;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BuyParking buy: Pay(buy.Player, context); break;
            case StoreInGarage store: Store(store.Player, context); break;
            case FetchFromGarage fetch: Fetch(fetch.Player, fetch.Index, context); break;
            case SetParkingRules rules: SetRules(rules.Player, rules.Paid); break;
        }
    }

    private static void Tell(PlayerId player, string key, SimContext context, long amount = 0, int minutes = 0) =>
        context.Publish(new ParkingNotice(player, new TextKey(key), amount, minutes));

    private void Pay(PlayerId player, SimContext context)
    {
        if (context.Find(player) is not { } who) return;
        var now = Now(context.Clock);
        if (Offer(player, who.Position, now) is not var (euros, minutes) || Car(player, who.Position) is not var (parked, _)) return;
        if (!wallet.TrySpend(player, euros, new TextKey("parking.paid_reason"), context))
        {
            Tell(player, "parking.no_money", context);
            return;
        }
        parked.PaidUntil = now + minutes;
        Tell(player, "parking.paid", context, euros, minutes);
    }

    private void Store(PlayerId player, SimContext context)
    {
        if (vehicles.VehicleOf(player) is not { } v || v.Driver != player || !Owns(v) || v.Towing is not null || v.Wrecked
            || Math.Abs(v.Speed) > 1 || GarageAt(v.X, v.Y, v.Z) is not { } site) return;
        if (!_garages.TryGetValue(player.Value, out var list)) _garages[player.Value] = list = [];
        list.Add(new Stored(v.Spec.Id, v.Paint, (int)v.Tuning, v.Health, v.Fuel, Now(context.Clock), site.Id));
        for (var seat = 0; seat < v.Occupants.Length; seat++)
            if (v.Occupants[seat] is { } occupant) vehicles.Eject(occupant, context);
        vehicles.Remove(v.Id);
        _parked.RemoveAll(p => p.Vehicle == v.Id.Value);
        Tell(player, "parking.stored", context);
    }

    private void Fetch(PlayerId player, int which, SimContext context)
    {
        if (context.Find(player) is not { } who || vehicles.VehicleOf(player) is not null
            || GarageAt(who.Position.X, who.Position.Y, who.Position.Height) is not { } site || !_garages.TryGetValue(player.Value, out var list)) return;
        // the car picked in the hall, or else the last one brought
        var index = list.FindLastIndex(s => s.Garage == site.Id);
        for (int i = 0, n = 0; which >= 0 && i < list.Count; i++)
            if (list[i].Garage == site.Id && n++ == which) index = i;
        if (index < 0) return;
        var stored = list[index];
        var euros = Pays(player) ? (ParkingRules.GarageCents(Now(context.Clock) - stored.Since) + 99) / 100 : 0;
        if (euros > 0 && !wallet.TrySpend(player, euros, new TextKey("parking.garage_reason"), context))
        {
            Tell(player, "parking.no_money", context);
            return;
        }
        list.RemoveAt(index);
        var v = vehicles.Spawn(stored.Spec, who.Position.X + 2.5, who.Position.Y, who.Heading);
        if (InCarPark?.Invoke(who.Position.X, who.Position.Y, who.Position.Height) == true) v.Z = who.Position.Height;
        (v.Paint, v.Tuning, v.Health, v.Fuel) = (stored.Paint, (TuningParts)stored.Tuning, stored.Health, stored.Fuel);
        Tell(player, "parking.fetched", context, euros);
    }

    public void Tick(SimContext context)
    {
        _seconds += context.Delta;
        for (var i = _wardens.Count - 1; i >= 0; i--)
            if (Walk(_wardens[i], context)) _wardens.RemoveAt(i);
        if (context.Tick % 30 != 0) return;
        Notice(context);
        var now = Now(context.Clock);
        for (var i = _parked.Count - 1; i >= 0; i--)
        {
            var parked = _parked[i];
            if (vehicles.Find(new EntityId(parked.Vehicle)) is not { } v)
            {
                _parked.RemoveAt(i);
                continue;
            }
            if (v.Driver is not null || Math.Abs(v.Speed) >= 0.3)
            {
                (parked.Since, parked.Ticketed) = (-1, false);
                if (v.Driver is not null) Leave(parked, now, context);
                continue;
            }
            if (parked.Since < 0)
            {
                parked.Since = _seconds;
                // a bay of the municipality has its own rules; elsewhere the car park asks on leaving
                if (map.Near(v.X, v.Y, BayReach) is not { Source: 0 } && map.LotAt(v.X, v.Y) is { } lot)
                    parked.In ??= (lot, map.ZoneNear(v.X, v.Y, ZoneReach), now);
            }
            if (parked.Ticketed || !Pays(parked.Owner) || _wardens.Count >= Wardens || context.Clock is not { } clock || InCarPark?.Invoke(v.X, v.Y, v.Z) == true || !Away(parked.Owner, v, context)) continue;
            if (map.Near(v.X, v.Y, BayReach) is not { } bay) continue;
            var zone = bay.Zone ?? map.ZoneNear(v.X, v.Y, ZoneReach);
            var ticket = ParkingRules.Assess(bay.Group, zone, (Gde.Environment.Calendar.WeekdayOf(clock.Day) + 6) % 7, clock.Hour, _seconds - parked.Since, parked.PaidUntil, now);
            if (ticket == Ticket.None) continue;
            parked.Ticketed = true;
            var angle = parked.Vehicle * 2.399963;
            var from = WayIn(v, angle);
            _wardens.Add(new Warden { Vehicle = parked.Vehicle, Owner = parked.Owner, Ticket = ticket, Position = from, Home = from });
        }
    }

    private void Leave(Parked parked, double now, SimContext context)
    {
        if (parked.In is not var (lot, zone, from)) return;
        parked.In = null;
        if (!Pays(parked.Owner) || now - from < 5) return;
        var euros = Math.Min(lot.Bill(now - from, zone), wallet.Balance(parked.Owner));
        if (euros > 0 && wallet.TrySpend(parked.Owner, euros, new TextKey("parking.lot_reason"), context))
            Tell(parked.Owner, "parking.lot_paid", context, euros);
    }

    // whoever gets out of an own vehicle has parked it
    private void Notice(SimContext context)
    {
        foreach (var v in vehicles.Vehicles)
        {
            if (v.Driver is not { } driver || !Owns(v)) continue;
            // no lambda here: its closure would be made for every vehicle of the world, every time
            Parked? found = null;
            for (var i = 0; i < _parked.Count && found is null; i++)
                if (_parked[i].Vehicle == v.Id.Value) found = _parked[i];
            if (found is null) _parked.Add(new Parked { Vehicle = v.Id.Value, Owner = driver });
            else if (found.Owner != driver)
            {
                _parked.Remove(found);
                _parked.Add(new Parked { Vehicle = v.Id.Value, Owner = driver });
            }
        }
    }

    private static bool Away(PlayerId owner, Vehicle v, SimContext context) =>
        context.Find(owner) is not { Connected: true } player
        || (player.Position.X - v.X) * (player.Position.X - v.X) + (player.Position.Y - v.Y) * (player.Position.Y - v.Y) > OwnerGone * OwnerGone;

    // walks up, writes, walks away; an owner who comes back in time is left alone
    private bool Walk(Warden warden, SimContext context)
    {
        var v = vehicles.Find(new EntityId(warden.Vehicle));
        if (!warden.Leaving && (v is null || v.Driver is not null || !Pays(warden.Owner) || !Away(warden.Owner, v, context)))
        {
            warden.Leaving = true;
            if (_parked.Find(p => p.Vehicle == warden.Vehicle) is { } parked) parked.Ticketed = false;
        }
        var to = warden.Leaving || v is null ? warden.Home : v.Position;
        double dx = to.X - warden.Position.X, dy = to.Y - warden.Position.Y, distance = Math.Sqrt(dx * dx + dy * dy);
        var stop = warden.Leaving ? 0.5 : WardenStop;
        if (distance > 1e-6) warden.Heading = Math.Atan2(dy, dx);
        if (distance > stop)
        {
            var step = Math.Min(distance - stop, WardenSpeed * context.Delta);
            warden.Position = new WorldPos(warden.Position.X + dx / distance * step, warden.Position.Y + dy / distance * step, warden.Position.Height);
            return false;
        }
        if (warden.Leaving) return true;
        warden.Writing += context.Delta;
        if (warden.Writing < WriteSeconds) return false;
        var fine = Math.Min(ParkingRules.Fine(warden.Ticket), wallet.Balance(warden.Owner));
        var reason = new TextKey("parking.ticket." + warden.Ticket.ToString().ToLowerInvariant());
        if (fine > 0) wallet.TrySpend(warden.Owner, fine, reason, context);
        context.Publish(new ParkingNotice(warden.Owner, fine > 0 ? reason : new TextKey("parking.ticket.waived"), fine));
        warden.Leaving = true;
        return false;
    }

    public void Reset()
    {
        _parked.Clear();
        _wardens.Clear();
        _garages.Clear();
    }

    public JsonNode Save()
    {
        var garages = new JsonArray();
        foreach (var (player, list) in _garages)
            foreach (var s in list) garages.Add(new JsonArray(player, s.Spec, s.Paint, s.Tuning, s.Health, s.Fuel, s.Since, s.Garage));
        var parked = new JsonArray();
        foreach (var p in _parked) parked.Add(new JsonArray(p.Vehicle, p.Owner.Value, p.PaidUntil));
        return new JsonObject { ["garages"] = garages, ["parked"] = parked };
    }

    public void Load(JsonNode data)
    {
        Reset();
        foreach (var row in data["garages"].Items())
        {
            var player = row[0].Int();
            if (!_garages.TryGetValue(player, out var list)) _garages[player] = list = [];
            list.Add(new Stored(row[1].Text(), row[2].Int(), row[3].Int(), row[4].Num(),
                row[5].Num(), row[6].Num(), row[7].Text()));
        }
        foreach (var row in data["parked"].Items())
            _parked.Add(new Parked { Vehicle = row[0].Long(), Owner = new PlayerId(row[1].Int()), PaidUntil = row[2].Num() });
    }
}
