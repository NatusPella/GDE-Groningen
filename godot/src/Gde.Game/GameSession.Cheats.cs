using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Atlas;
using Gde.Combat;
using Gde.Core;
using Gde.Environment;
using Gde.Net;
using Gde.Story;
using Gde.Traffic;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>Cheat ids, the same as in the JavaScript game.</summary>
public static class Cheats
{
    public const string Vehicle = "voertuig", Teleport = "teleport", NoPolice = "geenpolitie", Unbreakable = "eeuwig",
        Gravity = "zwaartekracht", Dialect = "gronings", Evening = "zomeravond", Night = "nachtstad", FastDay = "snelletijd",
        NoTraffic = "geenverkeer", QuietRoad = "stilleweg", Bicycles = "fietsenstad", RushHour = "avondspits",
        AlwaysGreen = "altijdgroen", Storm = "storm", GreasyRoads = "frituurvet", Turbo = "turbo", Magazine = "magazijn",
        Showroom = "alles", Mopeds = "brommerstad", Orange = "oranjekoorts", Rainbow = "regenboogverkeer",
        Miniature = "minimobielen", Tractors = "alleentrekkers", Giants = "reuzenwagens", Bins = "kliko", Limo = "trekkerlimo",
        BigHeads = "grotekoppen", SmallPeople = "kleinemensjes", GiantPigeon = "reuzenduif", PigeonStorm = "duivenstorm",
        Mirror = "spiegelstad", Disco = "disco", SlowCrash = "slowmo", Bouncing = "stuiter";
}

/// <summary>Argument: the vehicle model for <see cref="Cheats.Vehicle"/>.</summary>
public sealed record CheatCommand(PlayerId Player, string Cheat, string? Argument = null) : ICommand;

public sealed record CheatDone(PlayerId Player, TextKey Text) : IEvent;

/// <summary>A switch went over, so that the screen of a guest knows it too.</summary>
public sealed record CheatChanged(PlayerId Player, string Cheat, bool On) : IEvent;

/// <summary>The parts of the world the streken reach into.</summary>
public sealed record CheatWorld(ClockSystem Clock, WeatherSystem Weather, TrafficSystem Traffic, VehicleSystem Vehicles,
    Func<PlayerId, bool> InMission, Action<PlayerId, string> GiveRound);

/// <summary>
/// Streken (game/js/cheats.js). A player's own ones touch only that player. A world streek is nobody's right: alone it
/// switches at once, with others only after a group vote (ADR 0069). Closed until the story hands them over (step M04),
/// or with --cheats on the command line. World streken and own ones that change the game rest during a mission.
/// </summary>
public sealed class CheatSystem(Func<PlayerId, string, bool> stepDone, Func<PlayerId, string, bool> achieved, MapSystem map,
    VehicleSystem vehicles, VehicleDelivery delivery, CheatWorld? world = null) : ISystem
{
    public const string UnlockStep = "M04";
    private const double EveningHour = 20.5, NightHour = 0.5, FastDaySpeed = 5, FadeSeconds = 60;
    private const double SlowPace = 0.3, SlowSeconds = 1.5, HardHit = 7, CrashSpeed = 14;
    private readonly HashSet<(int Player, string Cheat)> _on = [];
    private double _fade = 1;
    private bool _busy;
    private double _slow;

    /// <summary>Open for everyone, for testing.</summary>
    public bool AllOpen { get; set; }

    public string Key => "game.cheats";

    public bool Open(PlayerId player) => AllOpen || stepDone(player, UnlockStep);

    public bool Unlocked(PlayerId player, CheatDef cheat) => AllOpen
        || Open(player) && (cheat.Step is null || stepDone(player, cheat.Step)) && (cheat.Achievement is null || achieved(player, cheat.Achievement));

    /// <summary>Switched on; for a world streek by anybody.</summary>
    public bool IsOn(PlayerId player, string cheat) => CheatList.Find(cheat)?.Scope == CheatScope.World ? Anywhere(cheat) : _on.Contains((player.Value, cheat));

    /// <summary>Switched on and not resting because of a mission.</summary>
    public bool Active(PlayerId player, string cheat) =>
        _on.Contains((player.Value, cheat)) && (CheatList.Find(cheat)!.Safe || world is null || !world.InMission(player));

    /// <summary>A look or a look of the world as this screen draws it: a safe one also during a mission.</summary>
    public bool Shows(PlayerId player, string cheat) =>
        IsOn(player, cheat) && (CheatList.Find(cheat)!.Safe || world is null || !world.InMission(player));

    /// <summary>A streek that changes the game is on for this player: nothing is earned or counted (cheats.js).</summary>
    public bool Blocks(PlayerId player)
    {
        foreach (var row in _on)
            if (CheatList.Find(row.Cheat) is { Safe: false } def && (def.Scope == CheatScope.World || row.Player == player.Value)) return true;
        return false;
    }

    /// <summary>How fast time goes: slower for a moment after a hard crash with Slow-mo on.</summary>
    public double Pace => _slow > 0 && Anywhere(Cheats.SlowCrash) ? SlowPace : 1;

    // the look of the traffic on this screen
    public TrafficLook? TrafficLookFor(PlayerId player)
    {
        if (_on.Count == 0) return null;
        foreach (var row in _on)
            if (CheatList.Look(row.Cheat) is { } look && Shows(player, row.Cheat)) return look;
        return null;
    }

    // one message when the achievements stop or start counting
    private void Switch(PlayerId who, CheatDef def, SimContext context)
    {
        var before = new List<bool>(context.Players.Count);
        for (var i = 0; i < context.Players.Count; i++) before.Add(Blocks(context.Players[i].Id));
        Toggle(who, def, context);
        for (var i = 0; i < before.Count; i++)
        {
            var player = context.Players[i];
            if (player.Connected && Blocks(player.Id) != before[i])
                context.Publish(new CheatDone(player.Id, new TextKey(before[i] ? "cheats.counting" : "cheats.not_counting")));
        }
    }

    private bool Anywhere(string cheat)
    {
        foreach (var row in _on)
            if (row.Cheat == cheat) return true;
        return false;
    }

    /// <summary>What a guest hears from the host.</summary>
    public void Mirror(CheatChanged changed)
    {
        if (changed.On) _on.Add((changed.Player.Value, changed.Cheat));
        else _on.Remove((changed.Player.Value, changed.Cheat));
    }

    private static int Connected(SimContext context)
    {
        var count = 0;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i].Connected) count++;
        return count;
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not CheatCommand c || context.Find(c.Player) is not { } player
            || CheatList.Find(c.Cheat) is not { } def || !Unlocked(c.Player, def)) return;
        switch (def.Id)
        {
            case Cheats.Vehicle:
                if (c.Argument is { } model)
                    context.Publish(new CheatDone(c.Player, new TextKey(delivery.Place(c.Player, model, context) ? "cheats.vehicle" : "cheats.vehicle.none")));
                break;
            case Cheats.Teleport:
                if (map.Waypoint(c.Player) is not { } to) context.Publish(new CheatDone(c.Player, new TextKey("cheats.teleport.none")));
                else
                {
                    vehicles.Eject(c.Player, context);
                    player.Position = to;
                    context.Publish(new Travelled(c.Player, to));
                }
                break;
            default:
                if (def.Scope == CheatScope.World && Connected(context) > 1) context.Publish(new CheatDone(c.Player, new TextKey("cheats.vote_needed")));
                else Switch(c.Player, def, context);
                break;
        }
    }

    private void Toggle(PlayerId player, CheatDef def, SimContext context)
    {
        var on = !IsOn(player, def.Id);
        if (!on) Off(context, row => row.Cheat == def.Id && (def.Scope == CheatScope.World || row.Player == player.Value));
        else
        {
            if (def.Group is { } group)
                Off(context, row => CheatList.Find(row.Cheat) is { } other && other.Group == group
                    && (other.Scope == CheatScope.World || row.Player == player.Value));
            _on.Add((player.Value, def.Id));
            context.Publish(new CheatChanged(player, def.Id, true));
            if (def.Id == Cheats.QuietRoad) _fade = 1;
            if (def.Id == Cheats.NoPolice) context.Publish(new StoryWanted(player, 0));
        }
        context.Publish(new CheatDone(player, new TextKey(on ? "cheats.on" : "cheats.off")));
    }

    private void Off(SimContext context, Predicate<(int Player, string Cheat)> which)
    {
        foreach (var row in _on.Where(r => which(r)).ToArray())
        {
            _on.Remove(row);
            context.Publish(new CheatChanged(new PlayerId(row.Player), row.Cheat, false));
        }
    }

    public void Tick(SimContext context)
    {
        if (world is null) return;
        // nothing on and nothing left to put back: not a thing to do
        if (_on.Count == 0 && !_busy) return;
        _slow = Math.Max(0, _slow - context.Delta);
        var resting = false;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i].Connected && world.InMission(context.Players[i].Id)) resting = true;
        bool Has(string cheat) => (!resting || CheatList.Find(cheat)!.Safe) && Anywhere(cheat);

        world.Clock.Held = Has(Cheats.Evening) ? EveningHour : Has(Cheats.Night) ? NightHour : null;
        world.Clock.Speed = Has(Cheats.FastDay) ? FastDaySpeed : 1;
        world.Weather.Forced = Has(Cheats.Storm) ? WeatherKind.Onweer : null;
        world.Traffic.AlwaysGreen = Has(Cheats.AlwaysGreen);
        _fade = Has(Cheats.QuietRoad) ? Math.Max(0, _fade - context.Delta / FadeSeconds) : 1;
        var (cars, bikes) = Has(Cheats.NoTraffic) ? (0.0, 0.0) : Has(Cheats.QuietRoad) ? (_fade, _fade)
            : Has(Cheats.Bicycles) ? (0.0, 3.0) : Has(Cheats.RushHour) ? (2.5, 1.0) : Has(Cheats.Mopeds) ? (1.0, 0.5)
            : Has(Cheats.Rainbow) ? (1.2, 1.0) : Has(Cheats.Miniature) ? (1.6, 1.0) : Has(Cheats.Bins) ? (1.2, 1.0)
            : Has(Cheats.Tractors) ? (0.7, 0.0) : Has(Cheats.Limo) ? (0.8, 1.0) : Has(Cheats.Giants) ? (0.6, 1.0) : (1.0, 1.0);
        (world.Traffic.CheatCars, world.Traffic.CheatBikes) = (cars, bikes);
        _busy = _on.Count > 0;
    }

    /// <summary>Tyre grip of the driver's vehicle: Frituurvet-wegen.</summary>
    public double Grip(Vehicle v) => _on.Count > 0 && v.Driver is { } driver && Active(driver, Cheats.GreasyRoads) ? 0.45 : 1;

    /// <summary>Top speed and pull of the driver's vehicle: Turbo-Escapade.</summary>
    public double Power(Vehicle v) => _on.Count > 0 && v.Driver is { } driver && v.Spec.Id == "escapade" && Active(driver, Cheats.Turbo) ? 1.35 : 1;

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case WantedChanged { Stars: > 0 } wanted when Active(wanted.Player, Cheats.NoPolice):
                context.Publish(new StoryWanted(wanted.Player, 0));
                break;
            case PlayerHurt hurt when Active(hurt.Player, Cheats.Unbreakable):
                context.Publish(new HealPlayer(hurt.Player, hurt.Amount));
                break;
            case WeaponFired fired when Active(fired.Player, Cheats.Magazine):
                world?.GiveRound(fired.Player, fired.Weapon);
                break;
            case VoteResolved { Kind: VoteKind.Group, Outcome: VoteOutcome.Yes } vote
                when CheatList.OfTopic(vote.Topic) is { Scope: CheatScope.World } def && Unlocked(vote.Proposer, def):
                Switch(vote.Proposer, def, context);
                break;
            // who joins later hears what is on already
            case PlayerJoined:
                foreach (var row in _on) context.Publish(new CheatChanged(new PlayerId(row.Player), row.Cheat, true));
                break;
            case VehicleImpact hit when _on.Count > 0:
                Crash(hit, context);
                break;
        }
    }

    private void Crash(VehicleImpact hit, SimContext context)
    {
        if (vehicles.Find(hit.Vehicle) is not { Driver: { } driver } v || v.Spec.Flies || v.Spec.Family == VehicleFamily.Boat) return;
        var closing = hit.Strength * CrashSpeed;
        // real seconds: the slowed time itself counts less
        if (closing > HardHit && Shows(driver, Cheats.SlowCrash)) _slow = SlowSeconds * SlowPace;
        if (Shows(driver, Cheats.Bouncing)) vehicles.Bounce(v, closing * 0.6);
    }

    /// <summary>The player's own streken that were on in the old game; a world streek stays a choice of the group.</summary>
    public void Import(PlayerId player, IEnumerable<string> on)
    {
        foreach (var id in on)
            if (CheatList.Find(id) is { Scope: CheatScope.Own, Action: false } && _on.Add((player.Value, id))) _busy = true;
    }

    public JsonNode Save() => new JsonArray([.. _on.Select(o => (JsonNode)new JsonArray(o.Player, o.Cheat))]);

    public void Load(JsonNode data)
    {
        _on.Clear();
        _busy = true;
        foreach (var row in data.Items())
            if (CheatList.Find(row.At(1).Text()) is not null) _on.Add((row.At(0).Int(), row.At(1).Text()));
    }

    public void Reset()
    {
        _on.Clear();
        _busy = true;
        _fade = 1;
    }
}
