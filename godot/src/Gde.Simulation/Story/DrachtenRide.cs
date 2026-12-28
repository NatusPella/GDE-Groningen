using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Story;

public sealed record StartDrachtenRide(PlayerId Player) : ICommand;

public sealed record DrachtenNotice(PlayerId Player, TextKey Text) : IEvent;

public enum RidePhase { City, Slalom, Police, Border }

/// <summary>
/// The side mission to Drachten (game/js/drachtenrit.js): once per player, over the A7 westwards, through a lane of
/// cones, with the police behind, to where the world ends. Everybody drives their own ride.
/// </summary>
public sealed class DrachtenRide(VehicleSystem vehicles, IWallet wallet, Func<PlayerId, int> stars) : ISystem, IAdoptsPlayer
{
    public static readonly WorldPos Start = new(-1369, 1144), Slalom = new(-12939, 4380), End = new(-25227, 10348);
    public const double Heading = 2.55, StartReach = 25, SlalomSight = 520, SlalomLength = 76, PoliceAfter = 150, EndReach = 260;
    public const double ConeReach = 1.4, LeftSeconds = 60;
    public const long Pay = 300, Tip = 100;
    private const int Clean = 3, Rough = 6;

    /// <summary>A taper and four blocks that close the left and right half of the lane in turn.</summary>
    public static readonly WorldPos[] Cones = BuildCones(10.5);

    private sealed class Ride
    {
        public RidePhase Phase;
        public readonly HashSet<int> Hit = [];
        public bool Police, Seen, Warned;
        public double Left;
    }

    private readonly Dictionary<PlayerId, Ride> _rides = [];
    private readonly HashSet<PlayerId> _done = [];

    public string Key => "story.drachten";

    public bool Done(PlayerId player) => _done.Contains(player);
    public RidePhase? PhaseOf(PlayerId player) => _rides.TryGetValue(player, out var ride) ? ride.Phase : null;
    public int ConesHit(PlayerId player) => _rides.TryGetValue(player, out var ride) ? ride.Hit.Count : 0;

    private static WorldPos[] BuildCones(double width)
    {
        double c = Math.Cos(Heading), s = Math.Sin(Heading), half = width / 2;
        WorldPos At(double along, double across) => new(Slalom.X + c * along - s * across, Slalom.Y + s * along + c * across);
        var cones = new List<WorldPos>();
        for (var k = 0; k < 3; k++) cones.Add(At(-SlalomLength / 2 - 18 + k * 6, -(half - 1.4 - k * 1.6)));
        for (var block = 0; block < 4; block++)
            for (var k = 0; k < 4; k++)
                cones.Add(At(-SlalomLength / 2 + block * SlalomLength / 4 + k * 0.6, (0.8 + k * 1.15) * (block % 2 == 0 ? -1 : 1)));
        return [.. cones];
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not StartDrachtenRide start || _done.Contains(start.Player) || _rides.ContainsKey(start.Player)) return;
        if (context.Find(start.Player) is not { } player || vehicles.VehicleOf(start.Player) is not { } v || v.Driver != start.Player
            || v.Spec.Family == VehicleFamily.Boat || v.Spec.Flies || player.Position.DistanceTo(Start) > StartReach) return;
        _rides[start.Player] = new Ride();
        Say(start.Player, "start", context);
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) _rides.Remove(left.Player);
    }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected || !_rides.TryGetValue(player.Id, out var ride)) continue;
            var v = vehicles.VehicleOf(player.Id);
            if (v is null || v.Wrecked || v.Driver != player.Id)
            {
                if ((ride.Left += context.Delta) < LeftSeconds && v?.Wrecked != true) continue;
                _rides.Remove(player.Id);
                Say(player.Id, "gone", context);
                continue;
            }
            ride.Left = 0;
            Drive(ride, player.Id, v.X, v.Y, context);
        }
    }

    private void Drive(Ride ride, PlayerId player, double x, double y, SimContext context)
    {
        double dx = x - Slalom.X, dy = y - Slalom.Y, along = dx * Math.Cos(Heading) + dy * Math.Sin(Heading), far = dx * dx + dy * dy;
        if (far < 200 * 200)
            for (var i = 0; i < Cones.Length; i++)
                if ((Cones[i].X - x) * (Cones[i].X - x) + (Cones[i].Y - y) * (Cones[i].Y - y) < ConeReach * ConeReach && ride.Hit.Add(i))
                    Say(player, "tick", context);
        if (ride.Phase == RidePhase.City && far < SlalomSight * SlalomSight)
        {
            ride.Phase = RidePhase.Slalom;
            Say(player, "slalom", context);
        }
        if (ride.Phase == RidePhase.Slalom && along > SlalomLength / 2 + 12)
        {
            ride.Phase = RidePhase.Police;
            Say(player, "straight", context);
        }
        if (ride.Phase == RidePhase.Police && !ride.Police && along > SlalomLength / 2 + PoliceAfter)
        {
            ride.Police = true;
            var rough = ride.Hit.Count >= Clean;
            Say(player, rough ? "police_rough" : "police", context);
            context.Publish(new StoryWanted(player, ride.Hit.Count >= Rough ? 3 : 2));
        }
        var wanted = stars(player);
        if (ride.Police && wanted > 0) ride.Seen = true;
        if (ride.Phase == RidePhase.Police && ride.Seen && wanted == 0)
        {
            ride.Phase = RidePhase.Border;
            Say(player, "lost", context);
        }
        if (ride.Phase is not (RidePhase.Police or RidePhase.Border) || (x - End.X) * (x - End.X) + (y - End.Y) * (y - End.Y) > EndReach * EndReach) return;
        if (wanted > 0)
        {
            if (!ride.Warned) Say(player, "shake", context);
            ride.Warned = true;
            return;
        }
        var clean = ride.Hit.Count < Clean;
        _rides.Remove(player);
        _done.Add(player);
        Say(player, "border", context);
        Say(player, clean ? "done_clean" : "done_rough", context);
        wallet.Earn(player, Pay + (clean ? Tip : 0), new TextKey("story.drachten.title"), context);
    }

    private static void Say(PlayerId player, string what, SimContext context) => context.Publish(new DrachtenNotice(player, new TextKey("story.drachten." + what)));

    public JsonNode Save() => new JsonObject
    {
        ["players"] = new JsonObject(_done.Select(p => KeyValuePair.Create(p.Value.ToString(CultureInfo.InvariantCulture), (JsonNode?)new JsonObject { ["done"] = 1 }))),
    };

    public void Load(JsonNode data)
    {
        Reset();
        foreach (var (id, _) in data["players"] as JsonObject ?? [])
            if (int.TryParse(id, CultureInfo.InvariantCulture, out var player)) _done.Add(new PlayerId(player));
    }

    // rides under way go on: only the own share is taken over
    public void Adopt(PlayerId player, JsonObject share)
    {
        if (share["done"] is not null) _done.Add(player);
    }

    public void Reset()
    {
        _rides.Clear();
        _done.Clear();
    }
}
