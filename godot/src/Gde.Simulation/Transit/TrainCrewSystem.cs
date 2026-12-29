using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Transit;

/// <summary>Check the ticket of a seated traveller: the conductor's round of game/js/treincontrole.js.</summary>
public sealed record CheckTicketCommand(PlayerId Player, int Car, int Passenger) : ICommand;

/// <summary>A sign of life of the driver for the dead man's switch.</summary>
public sealed record AcknowledgeCabCommand(PlayerId Player) : ICommand;

public enum TicketAnswer { Fine, Searching, Machine }

public sealed record TicketChecked(PlayerId Player, TicketAnswer Answer, int Done, int Goal) : IEvent;
public sealed record TicketRoundPaid(PlayerId Player, long Euro) : IEvent;
public sealed record VigilanceAsked(PlayerId Player) : IEvent;
public sealed record VigilanceBraked(PlayerId Player) : IEvent;

/// <summary>
/// The people who work a train that is ridden. The driver is whoever holds the lever (<see cref="TrainSystem"/>); the
/// first one aboard a train another player drives, or else the first who checks a ticket, is the conductor until he
/// gets off. A finished round also pays the driver a share. Nobody has rights because he hosts.
/// </summary>
public sealed class TrainCrewSystem(TrainSystem trains, IWallet wallet) : ISystem
{
    public const int Goal = 5;
    public const long Pay = 45, DriverShare = 8;
    public const double RestSeconds = 300, AskAfter = 35, Grace = 8, MovingFrom = 1.5;

    private sealed class Round
    {
        public readonly HashSet<int> Done = [];
        public double Rest;
    }

    private sealed class Cab
    {
        public double Quiet;
        public bool Warned, Braking;
    }

    private readonly Dictionary<PlayerId, Round> _rounds = [];
    private readonly Dictionary<PlayerId, TrainId> _conductors = [];
    private readonly Dictionary<PlayerId, Cab> _cabs = [];
    private readonly List<PlayerId> _gone = [];

    private bool _asked;

    public string Key => "transit.crew";

    public int Done(PlayerId player) => _rounds.TryGetValue(player, out var r) ? r.Done.Count : 0;
    public bool Resting(PlayerId player) => _rounds.TryGetValue(player, out var r) && r.Rest > 0;
    public bool Checked(PlayerId player, int car, int passenger) => _rounds.TryGetValue(player, out var r) && r.Done.Contains(car * 100 + passenger);
    public PlayerId? ConductorOf(TrainId train)
    {
        foreach (var (player, id) in _conductors)
            if (id == train) return player;
        return null;
    }

    /// <summary>Seconds until the switch brakes, while it asks; otherwise null.</summary>
    public double? Warning(PlayerId player) => _cabs.TryGetValue(player, out var c) && c.Warned && !c.Braking ? Math.Max(0, AskAfter + Grace - c.Quiet) : null;

    /// <summary>Hooked into the train: true holds the brake on.</summary>
    public bool Braking(PlayerId player) => _cabs.TryGetValue(player, out var c) && c.Braking;

    public static TicketAnswer Answer(TrainId train, int car, int passenger)
    {
        var k = (TrainInterior.Seed(train, car) / 7 + passenger * 3) % 10;
        return k < 6 ? TicketAnswer.Fine : k < 9 ? TicketAnswer.Searching : TicketAnswer.Machine;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case CheckTicketCommand c: Check(c, context); break;
            case ThrottleCommand c: Sign(c.Player); break;
            case AcknowledgeCabCommand c: Sign(c.Player); break;
        }
    }

    private void Sign(PlayerId player)
    {
        if (_cabs.TryGetValue(player, out var cab) && !cab.Braking) (cab.Quiet, cab.Warned) = (0, false);
    }

    private void Check(CheckTicketCommand c, SimContext context)
    {
        if (trains.Rider(c.Player) is not { } rider || trains.Driving(c.Player) is not null) return;
        if (ConductorOf(rider.Train) is { } other && other != c.Player) return;
        TrainView? view = null;
        foreach (var t in trains.Trains)
            if (t.Id == rider.Train) view = t;
        if (view is not { } train) return;
        var cars = TrainInterior.Train(train.Leg);
        if (c.Car < 0 || c.Car >= cars.Length) return;
        var aboard = TrainInterior.Passengers(cars[c.Car], TrainInterior.Seed(train.Id, c.Car), TrainInterior.FillOf(train.Leg));
        if (c.Passenger < 0 || c.Passenger >= aboard.Count || !aboard[c.Passenger].Seated) return;
        if (!_rounds.TryGetValue(c.Player, out var round)) _rounds[c.Player] = round = new Round();
        if (round.Rest > 0 || !round.Done.Add(c.Car * 100 + c.Passenger)) return;
        _conductors[c.Player] = rider.Train;
        context.Publish(new TicketChecked(c.Player, Answer(train.Id, c.Car, c.Passenger), round.Done.Count, Goal));
        if (round.Done.Count < Goal) return;
        round.Done.Clear();
        round.Rest = RestSeconds;
        wallet.Earn(c.Player, Pay, new TextKey("folk.conductor.pay"), context);
        context.Publish(new TicketRoundPaid(c.Player, Pay));
        if (trains.DriverOf(rider.Train) is { } driver) wallet.Earn(driver, DriverShare, new TextKey("transit.train.conductor"), context);
    }

    public void Tick(SimContext context)
    {
        foreach (var round in _rounds.Values)
            if (round.Rest > 0) round.Rest -= context.Delta;
        _gone.Clear();
        foreach (var player in _conductors.Keys)
            if (trains.Rider(player) is null) _gone.Add(player);
        foreach (var player in _gone) _conductors.Remove(player);

        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var id = players[i].Id;
            if (trains.Driving(id) is not { } speed)
            {
                _cabs.Remove(id);
                continue;
            }
            if (!_cabs.TryGetValue(id, out var cab)) _cabs[id] = cab = new Cab();
            if (cab.Braking)
            {
                if (speed < 0.3) (cab.Braking, cab.Warned, cab.Quiet) = (false, false, 0);
                continue;
            }
            if (speed < MovingFrom)
            {
                (cab.Quiet, cab.Warned) = (0, false);
                continue;
            }
            cab.Quiet += context.Delta;
            if (!cab.Warned && cab.Quiet > AskAfter)
            {
                cab.Warned = true;
                context.Publish(new VigilanceAsked(id));
            }
            if (cab.Warned && cab.Quiet > AskAfter + Grace)
            {
                cab.Braking = true;
                context.Publish(new VigilanceBraked(id));
            }
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is TrainRole { Conductor: true } role && trains.Rider(role.Player) is { } rider && ConductorOf(rider.Train) is null)
            _conductors[role.Player] = rider.Train;
        if (happened is not PlayerLeft left) return;
        _conductors.Remove(left.Player);
        _cabs.Remove(left.Player);
    }

    // The state goes to guests every second, so nothing to say is no section at all. Only the first call, at
    // registration, gives the empty one: that is what Simulation.Load resets to when the section is missing.
    public JsonNode? Save()
    {
        if (_rounds.Count == 0 && _conductors.Count == 0 && _cabs.Count == 0 && _asked) return null;
        _asked = true;
        var rounds = new JsonArray();
        foreach (var (player, r) in _rounds.OrderBy(p => p.Key.Value))
            rounds.Add(new JsonArray(player.Value, r.Rest, new JsonArray([.. r.Done.Order().Select(d => (JsonNode)d)])));
        var conductors = new JsonArray();
        foreach (var (player, train) in _conductors.OrderBy(p => p.Key.Value))
            conductors.Add(new JsonArray(player.Value, (int)train.Type, train.Leg, train.Call));
        var cabs = new JsonArray();
        foreach (var (player, c) in _cabs.OrderBy(p => p.Key.Value)) cabs.Add(new JsonArray(player.Value, c.Quiet, c.Warned, c.Braking));
        return new JsonObject { ["rounds"] = rounds, ["conductors"] = conductors, ["cabs"] = cabs };
    }

    public void Load(JsonNode data)
    {
        Reset();
        foreach (var n in data["rounds"].Items())
        {
            var round = new Round { Rest = n[1].Num() };
            foreach (var d in n[2].Items()) round.Done.Add(d.Int());
            _rounds[new PlayerId(n[0].Int())] = round;
        }
        foreach (var n in data["conductors"].Items())
            _conductors[new PlayerId(n[0].Int())] = new TrainId((DayType)n[1].Int(), n[2].Int(), n[3].Int());
        foreach (var n in data["cabs"].Items())
            _cabs[new PlayerId(n[0].Int())] = new Cab { Quiet = n[1].Num(), Warned = n[2].Flag(), Braking = n[3].Flag() };
    }

    public void Reset()
    {
        _rounds.Clear();
        _conductors.Clear();
        _cabs.Clear();
    }
}
