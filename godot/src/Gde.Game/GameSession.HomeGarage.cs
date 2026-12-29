using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Game;

public sealed partial class GameSession
{
    /// <summary>The door of the home garage is up: a player is near it or inside.</summary>
    public bool HomeGarageOpen()
    {
        var players = Simulation.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && HomeGaragePlan.OpensFor(players[i].Position.X, players[i].Position.Y)) return true;
        return false;
    }
}

/// <summary>
/// The own vehicles that are at home stand in the bays of the private garage while their owner is around, and go when
/// everybody has left (game/js/home.js). Part of the world: it runs where the world runs, a guest sees the vehicles.
/// Ownership is per player, the bays are shared and first come.
/// </summary>
public sealed class HomeGarageStock(GameSession session) : ISystem
{
    private const double Arrive = 120, Leave = 180, Taken = 1.6;
    private const int Every = 30;
    private readonly HashSet<long> _stocked = [];

    public string Key => "game.homegarage";

    private VehicleSystem Vehicles => session.Vehicles;

    public void Tick(SimContext context)
    {
        if (context.Tick % Every != 0) return;
        var (cx, cy) = HomeGaragePlan.DoorCentre;
        var centre = new WorldPos(cx, cy);
        var around = false;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            var distance = player.Position.DistanceTo(centre);
            around |= distance < Leave;
            if (distance < Arrive) Fill(player.Id, context);
        }
        if (!around) Empty();
        // driven out: from now on an ordinary vehicle of its owner
        else _stocked.RemoveWhere(id => Vehicles.Find(new EntityId(id)) is not { } v || !HomeGaragePlan.Inside(v.Position.X, v.Position.Y));
    }

    private void Fill(PlayerId owner, SimContext context)
    {
        if (session.Economy.Garage.Of(owner) is not { } mine) return;
        foreach (var (spec, record) in mine)
        {
            if (record.Parked is not null || record.Lost || !Fits(spec) || Present(owner, spec)) continue;
            // the car of the story has its own bay straight behind the door
            var hero = spec == "escapade" && Clear(HomeGaragePlan.HeroBay) ? HomeGaragePlan.HeroBay : ((double X, double Y, double Heading)?)null;
            if ((hero ?? FreeBay()) is not { } bay) return;
            var placed = Vehicles.Spawn(spec, bay.X, bay.Y, bay.Heading).Id;
            _stocked.Add(placed.Value);
            context.Publish(new VehiclePlaced(owner, placed));
        }
    }

    // cars and two-wheelers fit a bay; boats, buses, lorries and aircraft are brought where they belong
    private bool Fits(string id)
    {
        foreach (var s in Vehicles.Catalog.All)
            if (s.Id == id)
                return s.Family is VehicleFamily.Car or VehicleFamily.Motorcycle or VehicleFamily.Scooter or VehicleFamily.Bicycle;
        return false;
    }

    private bool Present(PlayerId owner, string spec)
    {
        var list = Vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
        {
            var v = list[i];
            if (v.Spec.Id != spec) continue;
            var theirs = session.Owned.OwnerOf(v.Id);
            // the one of the story stands in its bay before anybody owns it
            if (theirs == owner || theirs is null && HomeGaragePlan.Inside(v.Position.X, v.Position.Y)) return true;
        }
        return false;
    }

    private (double X, double Y, double Heading)? FreeBay()
    {
        foreach (var bay in HomeGaragePlan.Bays)
            if (Clear(bay)) return bay;
        return null;
    }

    private bool Clear((double X, double Y, double Heading) bay)
    {
        var list = Vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
            if (Math.Abs(list[i].Position.X - bay.X) < Taken && Math.Abs(list[i].Position.Y - bay.Y) < Taken) return false;
        return true;
    }

    private void Empty()
    {
        foreach (var id in _stocked)
            if (Vehicles.Find(new EntityId(id)) is { } v && Array.TrueForAll(v.Occupants, o => o is null)) Vehicles.Remove(v.Id);
        _stocked.Clear();
    }

    public void Handle(ICommand command, SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        // brought to the player instead: the one in the bay goes
        var (player, spec) = happened switch
        {
            VehicleDeliveryPaid p => (p.Player, p.Vehicle),
            _ => (default, (string?)null),
        };
        if (spec is null) return;
        foreach (var id in _stocked)
        {
            if (Vehicles.Find(new EntityId(id)) is not { } v || v.Spec.Id != spec || session.Owned.OwnerOf(v.Id) != player
                || !Array.TrueForAll(v.Occupants, o => o is null)) continue;
            Vehicles.Remove(v.Id);
            _stocked.Remove(id);
            return;
        }
    }

    public void Reset() => _stocked.Clear();

    public JsonNode Save() => new JsonObject { ["stocked"] = new JsonArray([.. _stocked.Order().Select(id => (JsonNode)id)]) };

    public void Load(JsonNode data)
    {
        _stocked.Clear();
        foreach (var id in data["stocked"]?.AsArray() ?? []) _stocked.Add(id!.GetValue<long>());
    }
}
