using Gde.Core;
using Gde.Environment;

namespace Gde.Transit;

/// <summary>Buy a ticket at a machine and be at the destination after a short journey (game/js/stationtravel.js).</summary>
public sealed record BuyTripCommand(PlayerId Player, int From, int To) : ICommand;

public sealed record TicketTrip(PlayerId Player, WorldPos To, WorldPos From, int Station, double Seconds) : IEvent;

/// <summary>A destination of a machine: the fare and the minutes of the direct train there.</summary>
public readonly record struct TripOffer(int Station, long Fare, int Minutes);

/// <summary>The ticket machines: one on the platform of every station where a train calls. No state of its own.</summary>
public sealed class TicketSystem(TrainPlan plan, IClock clock, IWallet wallet, Func<PlayerId, bool> wanted) : ISystem
{
    public const double Reach = 3, Aside = 4.5, Along = 6, Clear = 3.5;

    private Dictionary<int, WorldPos>? _spots;

    public string Key => "transit.tickets";

    /// <summary>Where the machines stand, by station of the plan.</summary>
    public IReadOnlyDictionary<int, WorldPos> Spots => _spots ??= Place(plan);

    private static Dictionary<int, WorldPos> Place(TrainPlan plan)
    {
        // beside the first call of a station, clear of every track a train of that station stands on
        var stops = new Dictionary<int, List<(Route Path, double Along)>>();
        foreach (var type in Enum.GetValues<DayType>())
            foreach (var leg in plan.Legs(type))
                foreach (var call in leg.Calls)
                {
                    if (call.Station < 0) continue;
                    if (!stops.TryGetValue(call.Station, out var list)) stops[call.Station] = list = [];
                    list.Add((leg.Path, call.Along));
                }

        var found = new Dictionary<int, WorldPos>();
        foreach (var (station, list) in stops)
        {
            var tracks = new List<WorldPos>();
            foreach (var (path, along) in list)
                for (var d = -30.0; d <= 30; d += 2)
                    tracks.Add(path.At(Math.Clamp(along + d, 0, path.Length)).Position);
            var (at, heading) = list[0].Path.At(Math.Min(list[0].Path.Length, list[0].Along + Along));
            var best = default(WorldPos);
            var room = -1.0;
            for (var aside = Aside; aside < 40 && room < Clear; aside += 2.5)
                foreach (var side in (ReadOnlySpan<int>)[1, -1])
                {
                    var spot = new WorldPos(at.X - Math.Sin(heading) * aside * side, at.Y + Math.Cos(heading) * aside * side);
                    var free = tracks.Min(spot.DistanceTo);
                    if (free > room) (best, room) = (spot, free);
                    if (room >= Clear) break;
                }
            found[station] = best;
        }
        return found;
    }

    public int Near(WorldPos at)
    {
        foreach (var (station, spot) in Spots)
            if (spot.DistanceTo(at) <= Reach) return station;
        return -1;
    }

    /// <summary>The stations a direct train of today reaches from here, nearest first.</summary>
    public List<TripOffer> Offers(int station)
    {
        var best = new Dictionary<int, TripOffer>();
        foreach (var leg in plan.Legs(TrainTimetable.TypeOfDay(clock.Day)))
        {
            var from = Array.FindIndex(leg.Calls, c => c.Station == station);
            if (from < 0) continue;
            for (var k = from + 1; k < leg.Calls.Length; k++)
            {
                var call = leg.Calls[k];
                if (call.Station < 0 || call.Station == station) continue;
                // calls are in real seconds of the day, and the night goes faster than the day
                var hours = DayClock.ToHour(call.Arrive % DayClock.DaySeconds) - DayClock.ToHour(leg.Calls[from].Depart % DayClock.DaySeconds);
                var minutes = Math.Max(1, (int)Math.Round((hours + 24) % 24 * 60));
                if (!best.TryGetValue(call.Station, out var old) || minutes < old.Minutes)
                    best[call.Station] = new TripOffer(call.Station, TrainSystem.Fare(call.Along - leg.Calls[from].Along), minutes);
            }
        }
        return [.. best.Values.OrderBy(o => o.Minutes).ThenBy(o => o.Station)];
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not BuyTripCommand c || context.Find(c.Player) is not { } player) return;
        if (!Spots.TryGetValue(c.From, out var machine) || machine.DistanceTo(player.Position) > Reach + 1 || !Spots.TryGetValue(c.To, out var to)) return;
        if (wanted(c.Player))
        {
            context.Publish(new TransitRefused(c.Player, new TextKey("folk.ticket.wanted")));
            return;
        }
        TripOffer offer = default;
        foreach (var o in Offers(c.From))
            if (o.Station == c.To) offer = o;
        if (offer.Minutes == 0) return;
        if (!wallet.TrySpend(c.Player, offer.Fare, new TextKey("transit.train.ticket"), context))
        {
            context.Publish(new TransitRefused(c.Player, new TextKey("transit.train.no_money")));
            return;
        }
        var from = player.Position;
        player.Position = to;
        context.Publish(new TicketTrip(c.Player, to, from, c.To, offer.Minutes * 60));
    }

    public void Tick(SimContext context) { }
}
