using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Transit;

/// <summary>Out of the chair and into the aisle of the bus one rides.</summary>
public sealed record BusStandCommand(PlayerId Player) : ICommand;
/// <summary>Down into a free chair beside where one stands.</summary>
public sealed record BusSitCommand(PlayerId Player, int Chair) : ICommand;
/// <summary>Where somebody who stands has walked to, in the frame of the bus; Facing is relative to the nose.</summary>
public sealed record BusWalkCommand(PlayerId Player, double X, double Z, double Facing) : ICommand;

/// <summary>The bus somebody is in. Key tells one bus from another; Seat is their seat of a vehicle, -1 on a scheduled bus.</summary>
public readonly record struct BusRide(string Model, long Key, int Seat);

/// <summary>Where somebody is inside their bus.</summary>
public readonly record struct CabinSpot(long Key, int Chair, bool Standing, double X, double Z, double Facing);

/// <summary>
/// Inside the buses: who sits on which chair and who walks about, for a scheduled bus and for a bus a player drives
/// (there the chair is the seat of the vehicle). Every player is somewhere for everybody else; nobody may do what
/// another may not.
/// </summary>
/// <param name="fill">How full the scheduled buses are now, 0 to 1.</param>
public sealed class CabinSystem(BusSystem? buses, VehicleSystem vehicles, Func<double> fill) : ISystem
{
    /// <summary>The model of the scheduled buses.</summary>
    public const string Scheduled = "streekbus";

    private readonly SortedDictionary<int, CabinSpot> _spots = [];
    private readonly List<int> _gone = [];

    public string Key => "transit.cabin";

    public static long KeyOf(BusId id) => -(1L + id.Line * 100_000_000L + (id.Run + 10_000_000L) * 2 + (id.Direction > 0 ? 0 : 1));

    public BusRide? RideOf(PlayerId player)
    {
        if (vehicles.VehicleOf(player) is { } v)
            return v.Spec.Family == VehicleFamily.Bus ? new BusRide(v.Spec.Id, v.Id.Value, v.SeatOf(player)) : null;
        return buses?.Riding(player) is { } id ? new BusRide(Scheduled, KeyOf(id), -1) : null;
    }

    /// <summary>Where this player is in their bus; null outside one and for the driver.</summary>
    public CabinSpot? Of(PlayerId player) => _spots.TryGetValue(player.Value, out var spot) ? spot : null;

    public bool Standing(PlayerId player) => Of(player) is { Standing: true };

    /// <summary>The travellers of the computer in a scheduled bus, on their chairs.</summary>
    public List<Passenger> Travellers(long key) => key < 0
        ? BusInterior.Passengers(BusInterior.Of(Scheduled), (int)(-key % int.MaxValue), fill()) : [];

    /// <summary>Whether a player may sit down on this chair of the bus with this key.</summary>
    public bool Free(PlayerId player, long key, int chair)
    {
        foreach (var (other, spot) in _spots)
            if (other != player.Value && spot.Key == key && spot.Chair == chair && !spot.Standing) return false;
        if (key < 0) return chair > 0 && Travellers(key).All(p => p.Index != chair);
        if (vehicles.Find(new EntityId(key)) is not { } v || chair < 0 || chair >= Gde.Vehicles.Boarding.SeatsOf(v.Spec)) return false;
        return v.Occupants[chair] is not { } there || there == player || Standing(there);
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BusStandCommand c when context.Find(c.Player) is not null && RideOf(c.Player) is { } ride && !Standing(c.Player):
                // the driver stays at the wheel
                if (ride.Seat == 0) return;
                var chair = ride.Seat > 0 ? ride.Seat : Of(c.Player)?.Chair ?? -1;
                if (chair < 0) return;
                var (x, z) = BusInterior.Beside(BusInterior.Of(ride.Model), chair);
                _spots[c.Player.Value] = new(ride.Key, chair, true, x, z, 0);
                break;
            case BusSitCommand c when context.Find(c.Player) is { } player && RideOf(c.Player) is { } ride && Of(c.Player) is { Standing: true } spot:
                var bus = BusInterior.Of(ride.Model);
                if (c.Chair < 0 || c.Chair >= bus.Chairs.Count || Math.Abs(BusInterior.Beside(bus, c.Chair).X - spot.X) > BusInterior.SitReach + 0.3) return;
                if (!Free(c.Player, ride.Key, c.Chair) || ride.Seat >= 0 && !vehicles.Reseat(c.Player, c.Chair, Standing, context))
                {
                    context.Publish(new TransitRefused(c.Player, new TextKey("transit.bus.seat_taken")));
                    return;
                }
                // whoever stood and had that chair has the old one now
                if (ride.Seat >= 0)
                    // no lambda here: one capturing c and ride would make every command allocate, also other systems' ones
                    foreach (var (other, theirs) in _spots.ToList())
                        if (other != c.Player.Value && theirs.Key == ride.Key && theirs.Chair == c.Chair)
                            _spots[other] = theirs with { Chair = ride.Seat };
                _spots[c.Player.Value] = spot with { Chair = c.Chair, Standing = false };
                break;
            case BusWalkCommand c when Of(c.Player) is { Standing: true } spot && RideOf(c.Player) is { } ride:
                if (double.IsFinite(c.Facing) && BusInterior.CanStand(BusInterior.Of(ride.Model), c.X, c.Z))
                    _spots[c.Player.Value] = spot with { X = c.X, Z = c.Z, Facing = c.Facing };
                break;
        }
    }

    public void Tick(SimContext context)
    {
        _gone.Clear();
        foreach (var (id, spot) in _spots)
        {
            var player = new PlayerId(id);
            // out of that bus, at the wheel, or put in another seat by the seat key: nothing to remember
            if (context.Find(player) is not { Connected: true } || RideOf(player) is not { } ride || ride.Key != spot.Key || ride.Seat == 0
                || ride.Seat > 0 && ride.Seat != spot.Chair) _gone.Add(id);
        }
        foreach (var id in _gone) _spots.Remove(id);
        if (buses is null) return;
        for (var i = 0; i < context.Players.Count; i++)
        {
            var player = context.Players[i].Id;
            if (_spots.ContainsKey(player.Value) || buses.Riding(player) is not { } id) continue;
            var key = KeyOf(id);
            var chairs = BusInterior.Of(Scheduled).Chairs.Count;
            for (var chair = 1; chair < chairs; chair++)
                if (Free(player, key, chair))
                {
                    _spots[player.Value] = new(key, chair, false, 0, 0, 0);
                    break;
                }
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) Forget(left.Player);
    }

    // apart from On: the lambda would otherwise allocate for every event of the game
    private void Forget(PlayerId player) => _spots.Remove(player.Value);

    /// <summary>A guest takes what the host has.</summary>
    public void Mirror(PlayerId player, CabinSpot? spot)
    {
        if (spot is { } there) _spots[player.Value] = there;
        else _spots.Remove(player.Value);
    }

    public JsonNode Save()
    {
        var spots = new JsonArray();
        foreach (var (id, s) in _spots)
            spots.Add(new JsonArray(id, s.Key, s.Chair, s.Standing, s.X, s.Z, s.Facing));
        return new JsonObject { ["spots"] = spots };
    }

    public void Load(JsonNode data)
    {
        _spots.Clear();
        foreach (var n in data["spots"].Items())
            _spots[n[0].Int()] = new CabinSpot(n[1].Long(), n[2].Int(), n[3].Flag(), n[4].Num(), n[5].Num(), n[6].Num());
    }
}
