using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;
using Gde.Transit;

namespace Gde.Atlas;

public sealed record SetWaypoint(PlayerId Player, double X, double Y) : ICommand;

public sealed record ClearWaypoint(PlayerId Player) : ICommand;

/// <summary>"Kaart delen": what this player explored is added to the map of everyone in the game, once.</summary>
public sealed record ShareMap(PlayerId Player) : ICommand;

public sealed record MapShared(PlayerId Player) : IEvent;

/// <summary>"Naar huis": to the front door of the home this player chose (home.js goHome). Only that player travels.</summary>
public sealed record GoHomeCommand(PlayerId Player) : ICommand;

/// <summary>Shift and click on the map with "Kaartsprong" on (kaartteleport.js): free and at once, alone only.</summary>
public sealed record JumpToPointCommand(PlayerId Player, double X, double Y) : ICommand;

public sealed record WaypointReached(PlayerId Player) : IEvent;

/// <summary>Sent by the client that sees its player arrive.</summary>
public sealed record ArriveAtWaypoint(PlayerId Player) : ICommand;

/// <summary>
/// The group decided to travel; the client of this player moves to the position. A ride has where it started, how
/// you ride and how long it takes, for the picture of the ride.
/// </summary>
public sealed record Travelled(PlayerId Player, WorldPos To, WorldPos From = default, string Mode = "", double Seconds = 0) : IEvent;

public sealed record TravelRefused(PlayerId Player, TextKey Reason) : IEvent;

/// <summary>What a proposed trip means for one player: where to (no name for a spot on the map) and at what price.</summary>
public sealed record TripOffer(string? Name, WorldPos To, double Metres, TravelOption? Option);

/// <summary>
/// Waypoint and explored map per player, saved; both survive leaving and joining again. Fast travel is something
/// you join in on: propose it with <see cref="StartParticipationCommand"/> and a topic from <see cref="TravelTopic"/>;
/// only who says yes pays and travels.
/// </summary>
public sealed class MapSystem : ISystem
{
    public const string TravelPrefix = "travel:";
    private const char SpotMark = '@';
    // well beyond the national grid; anything further is nonsense that would break the map and the save
    private const double MaxCoordinate = 1e7;
    private const int RevealTicks = 15;
    /// <summary>A viewpoint shows the land around it (fogmask.js VIEWPOINT_R).</summary>
    public const double ViewpointRadius = 2200;
    private const string Viewpoints = "uitkijkpunten";

    private sealed class Explorer
    {
        public FogMask Fog = new();
        public WorldPos At;
        public long Tick = -1;
    }

    private readonly Dictionary<PlayerId, WorldPos> _waypoints = [];
    private readonly Dictionary<PlayerId, Explorer> _explored = [];

    public string Key => "map";

    /// <summary>Fixed destinations by id, the same for everyone; set once the province data is read.</summary>
    public IReadOnlyDictionary<string, Destination> Destinations { get; set; } = new Dictionary<string, Destination>();

    /// <summary>Why a player cannot travel now (wanted, busy, in a vehicle), or null.</summary>
    public Func<PlayerId, TextKey?>? TravelBlock { get; set; }

    /// <summary>Where a player lives; set by the game.</summary>
    public Func<PlayerId, WorldPos?>? Home { get; set; }

    private const double AlreadyHome = 25;

    public WorldPos? Waypoint(PlayerId player) => _waypoints.TryGetValue(player, out var at) ? at : null;

    /// <summary>How much land a terp or a dune shows around it: less than a built viewpoint.</summary>
    public const double HighPlaceRadius = 900;
    private readonly Dictionary<PlayerId, List<(double X, double Y)>> _high = [];

    /// <summary>The high places this player stood on: viewpoints of their own on the map.</summary>
    public IReadOnlyList<(double X, double Y)> HighPlaces(PlayerId player) => _high.TryGetValue(player, out var places) ? places : [];

    /// <summary>Once per place; a guest calls this for itself, from the event the host sends.</summary>
    public void RememberHighPlace(PlayerId player, double x, double y)
    {
        if (!OnTheMap(new WorldPos(x, y))) return;
        if (!_high.TryGetValue(player, out var places)) _high[player] = places = [];
        foreach (var (px, py) in places)
            if (Math.Abs(px - x) < 1 && Math.Abs(py - y) < 1) return;
        places.Add((x, y));
        Explored(player).Fog.Reveal(x, y, HighPlaceRadius);
    }

    /// <summary>The land round a viewpoint; a guest calls this for itself.</summary>
    public void Reveal(PlayerId player, double x, double y) => Explored(player).Fog.Reveal(x, y, ViewpointRadius);

    public FogMask? Fog(PlayerId player) => _explored.TryGetValue(player, out var explorer) ? explorer.Fog : null;

    public static string TravelTopic(Destination destination) => TravelPrefix + destination.Id;

    /// <summary>A trip to a spot on the map; the spot is fixed when proposed, so everybody agrees to the same one.</summary>
    public static string TravelToSpotTopic(double x, double y) =>
        string.Create(CultureInfo.InvariantCulture, $"{TravelPrefix}{SpotMark}{x:0},{y:0}");

    public static bool OnTheMap(WorldPos at) =>
        Math.Abs(at.X) <= MaxCoordinate && Math.Abs(at.Y) <= MaxCoordinate && Math.Abs(at.Height) <= MaxCoordinate;

    /// <summary>The topic of a trip with a means of transport.</summary>
    public static string With(string topic, RideMode mode) => $"{topic}|{mode}";

    /// <summary>The ways from here to there; with a wallet, everyone pays for their own ticket.</summary>
    public Func<WorldPos, WorldPos, IReadOnlyList<TravelOption>>? Rides { get; set; }

    /// <summary>The paths of those rides, for the preview on the map.</summary>
    public Func<WorldPos, WorldPos, List<(RideMode Mode, (double X, double Y)[] Walk1, (double X, double Y)[] Ride, (double X, double Y)[] Walk2)>>? RideLines { get; set; }

    public IWallet? Wallet { get; set; }

    /// <summary>From this far the story page offers to travel to the next step (#1597).</summary>
    public const double StoryTripFrom = 3000;

    public static bool OffersStoryTrip(WorldPos from, double x, double y) => from.DistanceTo(new WorldPos(x, y)) >= StoryTripFrom;

    /// <summary>What a ticket of this price costs this player (a travel card in Bezit); unset is the full price.</summary>
    public Func<PlayerId, long, long>? Fare { get; set; }

    /// <summary>The ways from here to there at the prices of one player.</summary>
    public IReadOnlyList<TravelOption>? RidesFor(PlayerId player, WorldPos from, WorldPos to) =>
        Rides?.Invoke(from, to) is not { } options ? null
        : Fare is null ? options : [.. options.Select(o => o with { Price = Fare(player, o.Price) })];

    /// <summary>Drives a paid ride through the world; false: there is no way to drive, the player is there at once.</summary>
    public Func<PlayerId, WorldPos, WorldPos, RideMode, SimContext, bool>? Journey { get; set; }

    /// <summary>A travel vote is opened: a slow planner of rides may start loading.</summary>
    public Action? Planning { get; set; }

    /// <summary>Why this player cannot jump over the map now, or null.</summary>
    public Func<PlayerId, TextKey?>? JumpBlock { get; set; }

    /// <summary>Where somebody who jumps to a spot is set down: a click in a building lands on the nearest street (mapgoal.js).</summary>
    public Func<WorldPos, WorldPos>? DropOff { get; set; }

    /// <summary>Moves the clock on by the travel time; only used when one player is in the game.</summary>
    public Action<double>? PassTime { get; set; }

    /// <summary>The explored map of the old game (fogmask.js) is added to this one; its waypoint only where none is set.</summary>
    public void Import(PlayerId player, string? explored, WorldPos? waypoint)
    {
        if (explored is not null && FogMask.Decode(explored) is { } old)
        {
            if (!_explored.TryGetValue(player, out var owner)) _explored[player] = owner = new Explorer();
            owner.Fog.Add(old);
        }
        if (waypoint is { } at && OnTheMap(at)) _waypoints.TryAdd(player, at);
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case SetWaypoint set when OnTheMap(new WorldPos(set.X, set.Y)):
                _waypoints[set.Player] = new WorldPos(set.X, set.Y);
                break;
            case ClearWaypoint clear:
                _waypoints.Remove(clear.Player);
                break;
            case ShareMap share when Fog(share.Player) is { } mine:
                foreach (var other in context.Players)
                    if (other.Connected && other.Id != share.Player) Explored(other.Id).Fog.Add(mine);
                context.Publish(new MapShared(share.Player));
                break;
            case GoHomeCommand go when context.Find(go.Player) is { Connected: true } player && Home?.Invoke(go.Player) is { } home:
                if (TravelBlock?.Invoke(go.Player) is { } why) context.Publish(new TravelRefused(go.Player, why));
                else if (player.Position.DistanceTo(home) <= AlreadyHome) context.Publish(new TravelRefused(go.Player, new TextKey("map.travel.home_already")));
                else
                {
                    var from = player.Position;
                    player.Position = home;
                    context.Publish(new Travelled(go.Player, home, from));
                }
                break;
            case JumpToPointCommand jump when context.Find(jump.Player) is { Connected: true } player && OnTheMap(new WorldPos(jump.X, jump.Y)):
                var others = context.Players.Count(o => o.Connected) > 1;
                if (others) context.Publish(new TravelRefused(jump.Player, new TextKey("map.travel.jump_together")));
                else if ((JumpBlock?.Invoke(jump.Player) ?? TravelBlock?.Invoke(jump.Player)) is { } held) context.Publish(new TravelRefused(jump.Player, held));
                else
                {
                    var was = player.Position;
                    var clicked = new WorldPos(jump.X, jump.Y);
                    player.Position = DropOff?.Invoke(clicked) ?? clicked;
                    context.Publish(new Travelled(jump.Player, player.Position, was));
                }
                break;
            case ArriveAtWaypoint arrive:
                if (_waypoints.Remove(arrive.Player)) context.Publish(new WaypointReached(arrive.Player));
                break;
        }
    }

    public void Tick(SimContext context)
    {
        if (context.Tick % RevealTicks != 0) return;
        for (var i = 0; i < context.Players.Count; i++)
        {
            var player = context.Players[i];
            // no position before the first move
            if (!player.Connected || player.Position == default) continue;
            var explorer = Explored(player.Id);
            var (at, last) = (player.Position, explorer.At);
            var moved = explorer.Tick < 0 ? 0 : Math.Sqrt((at.X - last.X) * (at.X - last.X) + (at.Y - last.Y) * (at.Y - last.Y));
            // a jump (fast travel, loading) shows the destination only
            var radius = moved > FogMask.JumpM ? FogMask.TravelRadius : FogMask.RadiusFor(moved / Math.Max(1, context.Tick - explorer.Tick) / context.Delta);
            explorer.Fog.Reveal(at.X, at.Y, radius);
            (explorer.At, explorer.Tick) = (at, context.Tick);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        // a new football career points the way to its first match at once
        if (happened is Gde.Football.FootballCareerStarted career && OnTheMap(new WorldPos(career.X, career.Y)))
            _waypoints[career.Player] = new WorldPos(career.X, career.Y);
        if (happened is VoteOpened { Kind: VoteKind.Participation } asked && asked.Topic.StartsWith(TravelPrefix, StringComparison.Ordinal)) Planning?.Invoke();
        if (happened is Gde.Activities.HighPlaceReached high)
        {
            RememberHighPlace(high.Player, high.X, high.Y);
            return;
        }
        if (happened is Gde.Places.ViewpointDiscovered lookout && context.Find(lookout.Player) is { } looker)
        {
            Reveal(looker.Id, looker.Position.X, looker.Position.Y);
            return;
        }
        // a bought map of the area (the tobacconist): the surroundings of the counter for that player
        if (happened is Gde.Economy.AreaMapBought map)
        {
            Explored(map.Player).Fog.Reveal(map.X, map.Y, map.Radius);
            return;
        }
        if (happened is Gde.Activities.ItemDiscovered { Set: Viewpoints } found && context.Find(found.Player) is { } viewer)
        {
            Explored(viewer.Id).Fog.Reveal(viewer.Position.X, viewer.Position.Y, ViewpointRadius);
            return;
        }
        if (happened is not ParticipationClosed trip || !trip.Activity.StartsWith(TravelPrefix, StringComparison.Ordinal)) return;
        var (topic, mode) = Parse(trip.Activity);
        if (Target(topic) is not { } target)
        {
            foreach (var id in trip.Participants) context.Publish(new TravelRefused(id, new TextKey("map.travel.unknown")));
            return;
        }
        var arrived = 0;
        double longest = 0;
        foreach (var id in trip.Participants)
        {
            if (context.Find(id) is not { Connected: true } player) continue;
            if (TravelBlock?.Invoke(player.Id) is { } why)
            {
                context.Publish(new TravelRefused(player.Id, why));
                continue;
            }
            var from = player.Position;
            var seconds = 0.0;
            // a trip without a means of transport only exists in a game without rides: it would be free
            if (mode is null && Rides is not null)
            {
                context.Publish(new TravelRefused(player.Id, new TextKey("map.travel.no_ride")));
                continue;
            }
            if (mode is { } ride)
            {
                var option = RidesFor(player.Id, from, target)?.FirstOrDefault(o => o.Mode == ride);
                if (option is null || option.Blocked is not null)
                {
                    context.Publish(new TravelRefused(player.Id, option?.Blocked ?? new TextKey("map.travel.no_ride")));
                    continue;
                }
                if (Wallet is not null && !Wallet.TrySpend(player.Id, option.Price, new TextKey("map.travel.reason"), context))
                {
                    context.Publish(new TravelRefused(player.Id, new TextKey("map.travel.no_money")));
                    continue;
                }
                seconds = option.Seconds;
                longest = Math.Max(longest, seconds);
            }
            // side by side, not on top of each other
            var to = new WorldPos(target.X + arrived++ * 1.5, target.Y);
            if (mode is { } driven && Journey?.Invoke(player.Id, from, to, driven, context) == true) continue;
            player.Position = to;
            context.Publish(new Travelled(player.Id, to, from, mode?.ToString() ?? "", seconds));
        }
        // the clock is everybody's: it only jumps for someone playing alone
        if (longest > 0 && context.Players.Count(p => p.Connected) == 1) PassTime?.Invoke(longest);
    }

    private Explorer Explored(PlayerId player)
    {
        if (!_explored.TryGetValue(player, out var explorer)) _explored[player] = explorer = new Explorer();
        return explorer;
    }

    /// <summary>
    /// The explored map of a game of the JavaScript version (field "kaart": the grid and run lengths). It only adds;
    /// another grid or damaged data is left out.
    /// </summary>
    public bool Import(PlayerId player, JsonNode? saved)
    {
        if (saved is not JsonObject data || Number(data["w"]) != FogMask.Width || Number(data["h"]) != FogMask.Height
            || Number(data["res"]) != FogMask.Res || Number(data["x0"]) != FogMask.X0 || Number(data["y0"]) != FogMask.Y0
            || data["rle"] is not JsonValue text || !text.TryGetValue(out string? rle) || FogMask.Decode(rle) is not { } mask) return false;
        Explored(player).Fog.Add(mask);
        return true;

        static double? Number(JsonNode? node) =>
            node is JsonValue value && double.TryParse(value.ToJsonString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var n) ? n : null;
    }

    private static (string Topic, RideMode? Mode) Parse(string activity)
    {
        var parts = activity.Split('|');
        return (parts[0], parts.Length > 1 && Enum.TryParse<RideMode>(parts[1], out var mode) && Enum.IsDefined(mode) ? mode : null);
    }

    /// <summary>For the question on screen of a player who is asked along; null when the topic is no trip.</summary>
    public TripOffer? Offer(string activity, WorldPos from, PlayerId player = default)
    {
        if (!activity.StartsWith(TravelPrefix, StringComparison.Ordinal)) return null;
        var (topic, mode) = Parse(activity);
        if (Target(topic) is not { } target) return null;
        var name = Destinations.TryGetValue(topic[TravelPrefix.Length..], out var d) ? d.Name : null;
        var option = mode is { } ride ? RidesFor(player, from, target)?.FirstOrDefault(o => o.Mode == ride) : null;
        return new TripOffer(name, target, from.DistanceTo(target), option);
    }

    private WorldPos? Target(string topic)
    {
        var rest = topic[TravelPrefix.Length..];
        if (rest.Length == 0 || rest[0] != SpotMark)
            return Destinations.TryGetValue(rest, out var d) ? new WorldPos(d.X, d.Y) : null;
        var xy = rest[1..].Split(',');
        return xy.Length == 2 && double.TryParse(xy[0], NumberStyles.Float, CultureInfo.InvariantCulture, out var x)
            && double.TryParse(xy[1], NumberStyles.Float, CultureInfo.InvariantCulture, out var y)
            && new WorldPos(x, y) is var spot && OnTheMap(spot) ? spot : null;
    }

    public JsonNode Save()
    {
        var data = new JsonObject();
        foreach (var (player, at) in _waypoints) data[player.Value.ToString(CultureInfo.InvariantCulture)] = new JsonArray(at.X, at.Y);
        var fog = new JsonObject();
        foreach (var (player, explorer) in _explored) fog[player.Value.ToString(CultureInfo.InvariantCulture)] = explorer.Fog.Encode();
        data["fog"] = fog;
        var high = new JsonObject();
        foreach (var (player, places) in _high)
            high[player.Value.ToString(CultureInfo.InvariantCulture)] = new JsonArray(places.Select(p => (JsonNode)new JsonArray(p.X, p.Y)).ToArray());
        data["high"] = high;
        return data;
    }

    public void Load(JsonNode data)
    {
        _waypoints.Clear();
        _explored.Clear();
        _high.Clear();
        foreach (var (key, value) in data.AsObject())
        {
            if (key == "fog")
            {
                foreach (var (player, text) in value!.AsObject())
                    if (FogMask.Decode(text!.GetValue<string>()) is { } mask)
                        _explored[new PlayerId(int.Parse(player, CultureInfo.InvariantCulture))] = new Explorer { Fog = mask };
            }
            else if (key == "high")
            {
                foreach (var (player, places) in value!.AsObject())
                    _high[new PlayerId(int.Parse(player, CultureInfo.InvariantCulture))] =
                        places!.AsArray().Select(p => (p![0]!.GetValue<double>(), p[1]!.GetValue<double>())).ToList();
            }
            else _waypoints[new PlayerId(int.Parse(key, CultureInfo.InvariantCulture))] = new WorldPos(value![0]!.GetValue<double>(), value[1]!.GetValue<double>());
        }
    }
}
