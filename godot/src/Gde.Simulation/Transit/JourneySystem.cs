using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Gde.World;

namespace Gde.Transit;

public sealed record JourneyStarted(PlayerId Player, RideMode Mode, WorldPos To) : IEvent;

/// <summary>The player has arrived; their own machine moves them there.</summary>
public sealed record JourneyEnded(PlayerId Player, RideMode Mode, WorldPos To) : IEvent;

/// <summary>
/// The paid journey of the map, driven through the world (game/js/reisrit3d.js, ridepath.js): the first and the last
/// stretch are really driven, the middle is a jump in time. Everyone rides their own seat and skips for themselves
/// (<see cref="SkipRideCommand"/>); the positions come from the simulation, so all players see the same.
/// </summary>
public sealed class JourneySystem : ISystem
{
    /// <summary>Real seconds of each driven stretch (game/js/ritpad.js openS and sluitS).</summary>
    public const double Stretch = 9;

    private sealed class Journey
    {
        public required PlayerId Player;
        public required RideMode Mode;
        public required WorldPos To;
        public Route? Path; // null after loading a save: the player arrives at once
        public double Time;
        public double? Height;
    }

    private readonly List<Journey> _journeys = [];

    public string Key => "transit.journeys";

    /// <summary>The way over road or rail, or null when there is none; then the map shows its picture instead.</summary>
    public Func<WorldPos, WorldPos, RideMode, Route?> Plan { get; set; } = static (_, _, _) => null;

    public RideMode? Of(PlayerId player)
    {
        foreach (var j in _journeys)
            if (j.Player == player) return j.Mode;
        return null;
    }

    /// <summary>A trip to the stadium ends at its gate, not on the centre spot where its landmark lies (#1506).</summary>
    public static WorldPos Entrance(WorldPos to)
    {
        double x = to.X - 1797.54, y = to.Y - 1457.51;
        return x * x + y * y <= 60 * 60 ? new WorldPos(1797.3, 1554, to.Height) : to;
    }

    public static double Speed(RideMode mode) => mode switch { RideMode.Train => 33, RideMode.Bus => 16, _ => 22 };

    public static double Duration(double length, RideMode mode) => Math.Min(length / Speed(mode), 2 * Stretch);

    /// <summary>Metres along the path after a while: with a long way the middle is skipped.</summary>
    public static double Along(double time, double length, RideMode mode)
    {
        var driven = Speed(mode) * Stretch;
        if (length <= 2 * driven) return Math.Min(length, time * Speed(mode));
        return time < Stretch ? time * Speed(mode) : Math.Min(length, length - driven + (time - Stretch) * Speed(mode));
    }

    /// <summary>Where the journey under way of this player ends, so that the ground there can be read in time.</summary>
    public WorldPos? DestinationOf(PlayerId player)
    {
        foreach (var j in _journeys)
            if (j.Player == player) return j.To;
        return null;
    }

    public bool Start(PlayerId player, WorldPos from, WorldPos to, RideMode mode, SimContext context)
    {
        to = Entrance(to);
        if (Of(player) is not null || context.Find(player) is not { } rider || Plan(from, to, mode) is not { } path) return false;
        var journey = new Journey { Player = player, Mode = mode, To = to, Path = path };
        _journeys.Add(journey);
        Carry(rider, journey);
        context.Publish(new JourneyStarted(player, mode, to));
        return true;
    }

    /// <summary>Height of what carries the player there: place, heading, its height a moment ago and the kind of ride.</summary>
    public Func<double, double, double, double?, RideMode, double?>? Surface { get; set; }

    private void Carry(Player player, Journey journey)
    {
        var path = journey.Path!;
        var (position, heading) = path.At(Along(journey.Time, path.Length, journey.Mode));
        journey.Height = Surface?.Invoke(position.X, position.Y, heading, journey.Height, journey.Mode) ?? journey.Height;
        (player.Position, player.Heading) = (position with { Height = journey.Height ?? 0 }, heading);
    }

    private void Arrive(int index, SimContext context)
    {
        var journey = _journeys[index];
        _journeys.RemoveAt(index);
        if (context.Find(journey.Player) is { } player) player.Position = journey.To;
        context.Publish(new JourneyEnded(journey.Player, journey.Mode, journey.To));
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not SkipRideCommand skip) return;
        for (var i = 0; i < _journeys.Count; i++)
            if (_journeys[i].Player == skip.Player)
            {
                Arrive(i, context);
                return;
            }
    }

    public void Tick(SimContext context)
    {
        for (var i = _journeys.Count - 1; i >= 0; i--)
        {
            var journey = _journeys[i];
            journey.Time += context.Delta;
            if (journey.Path is not { } path || journey.Time >= Duration(path.Length, journey.Mode)) Arrive(i, context);
            else if (context.Find(journey.Player) is { } player) Carry(player, journey);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not PlayerLeft left) return;
        // the ticket is paid: whoever drops out is at the destination when they come back
        for (var i = _journeys.Count - 1; i >= 0; i--)
            if (_journeys[i].Player == left.Player) Arrive(i, context);
    }

    public JsonNode Save()
    {
        var journeys = new JsonArray();
        foreach (var j in _journeys)
            journeys.Add(new JsonArray(j.Player.Value.ToString(CultureInfo.InvariantCulture), (int)j.Mode, j.To.X, j.To.Y));
        return new JsonObject { ["journeys"] = journeys };
    }

    public void Load(JsonNode data)
    {
        _journeys.Clear();
        foreach (var n in data["journeys"].Items())
            _journeys.Add(new Journey
            {
                Player = new PlayerId(int.Parse(n[0].Text(), CultureInfo.InvariantCulture)), Mode = (RideMode)n[1].Int(),
                To = new WorldPos(n[2].Num(), n[3].Num()),
            });
    }
}
