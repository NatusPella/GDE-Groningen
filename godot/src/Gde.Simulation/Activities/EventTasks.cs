using Gde.Core;

namespace Gde.Activities;

/// <summary>A task a career has during a summer event (game/js/evenementtaken.js). Never required.</summary>
public sealed record EventTask(string Event, string Trade)
{
    public TextKey Name => new("activities.event." + Event);
    public TextKey Text => new($"activities.event.{Event}.{Trade}");
}

/// <summary>Which events run on a calendar day and what they ask of a trade; the work pays 15 percent more.</summary>
public static class EventTasks
{
    public const double Bonus = 0.15;
    public const int BeetPeriod = 7;

    private sealed record Entry(string Id, int From, int To, int Period, string[] Trades);

    private static readonly Entry[] Events =
    [
        new("oogstfeest", 46, 48, 0, ["landbouw", "bus", "taxi", "horeca"]),
        new("waddenbeker", 30, 31, 0, ["water", "bus", "trein", "taxi"]),
        new("vaart", 10, 10, 0, ["water", "horeca"]),
        new("zomerkermis", 8, 17, 0, ["horeca", "kermis", "bus", "taxi", "trein"]),
        new("bietencampagne", 0, 0, BeetPeriod, ["landbouw", "water", "vracht"]),
    ];

    private static bool Active(Entry e, int day) => e.Period > 0 ? day > 0 && day % e.Period == 0 : day >= e.From && day <= e.To;

    /// <summary>The day of the summer calendar; see the data for the events' days.</summary>
    public static IEnumerable<EventTask> For(string trade, int day) =>
        Events.Where(e => Active(e, day) && e.Trades.Contains(trade)).Select(e => new EventTask(e.Id, trade));

    /// <summary>Factor on the pay of a trade today; two events at once do not stack.</summary>
    public static double PayFactor(string trade, int day) => For(trade, day).Any() ? 1 + Bonus : 1;
}
