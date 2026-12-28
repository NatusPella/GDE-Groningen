using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Kade;

/// <summary>Takes on a job on the water from where one lies: freight at a quay of the canal, or piloting in a sea port.</summary>
public sealed record StartSailingJob(PlayerId Player) : ICommand;
public sealed record StopSailingJob(PlayerId Player) : ICommand;
/// <summary>The deckhand or the crew lends a hand to the skipper near by.</summary>
public sealed record HelpSailingJob(PlayerId Player) : ICommand;

/// <summary>Where the job goes now.</summary>
public sealed record SailingLeg(PlayerId Player, double X, double Y) : IEvent;
public sealed record SailingSaid(PlayerId Player, TextKey Text) : IEvent;
public sealed record SailingEnded(PlayerId Player, bool Done, long Earned) : IEvent;

/// <summary>A quay of De Drie Zusters or a sea port of the pilots.</summary>
public sealed record SailingPlace(string Id, double X, double Y, double BuoyX = 0, double BuoyY = 0, double Buoy2X = 0, double Buoy2Y = 0)
{
    public bool Port => BuoyX != 0;
    public TextKey Name => new("sailing.place." + Id);
}

/// <summary>A freight contract: cargo from one quay to another (game/js/vaarvracht.js).</summary>
public sealed record WaterContract(SailingPlace From, SailingPlace To, string Good, int Amount, double Km, long Wage, double LoadSeconds, double UnloadSeconds)
{
    public TextKey GoodName => new("sailing.good." + Good);
}

/// <summary>
/// The two careers on the water: freight along the canal (game/js/vaarvracht.js) and piloting sea ships at Lauwersoog
/// and the Eemshaven (game/js/zeeschipvaart.js). Each player their own job and pay; who helps gets the full pay too.
/// A running job is not saved.
/// </summary>
public sealed class SailingJobSystem(VehicleSystem vehicles, IWallet wallet, Func<int> day, CareerSystem? career = null) : ISystem
{
    public static readonly SailingPlace[] Quays =
    [
        new("west", -2597, -3562), new("rustpunt", 53, -2247), new("oost", 1603, -1212),
    ];
    public static readonly SailingPlace[] Ports =
    [
        new("lauwersoog", -23882, -19952, -24157, -20142, -24186, -20091), new("eemshaven", 17303, -24937, 16973, -25002),
    ];
    // tariff per km, surcharge, load and unload seconds, amount from and to
    private static readonly (string Id, int Tariff, int Surcharge, int Load, int Unload, int Least, int Most)[] Goods =
    [
        ("bieten", 34, 60, 12, 9, 30, 55), ("graan", 36, 62, 11, 8, 25, 50), ("aardappelen", 35, 60, 11, 8, 20, 45),
        ("uien", 37, 62, 12, 9, 15, 35), ("zand", 31, 56, 9, 7, 40, 70), ("kisten", 41, 66, 14, 11, 200, 600),
    ];
    private const double Start = 200, QuaySlow = 160, QuayLimit = 2.5, PortSlow = 300, PortLimit = 3, TooFastMost = 8,
        QuayReach = 45, StillSpeed = 1.3, BuoyReach = 40, HelpReach = 140, HelpSeconds = 1.5, PilotBudget = 260;

    private sealed class Job
    {
        public required PlayerId Player;
        public required SailingPlace Home;
        public WaterContract? Freight;
        public bool Out = true, Lookout, Lines;
        public double Time, Still, TooFast, Spare, Budget;
        public readonly HashSet<PlayerId> Crew = [];
    }

    private readonly List<Job> _jobs = [];

    public string Key => "sailing";

    public bool Busy(PlayerId player) => Find(player) is not null;

    private Job? Find(PlayerId player) => _jobs.Find(j => j.Player == player);

    private static double Far(double ax, double ay, double bx, double by) => Math.Sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

    /// <summary>The quay or port this player can take a job at now, in a boat of their own steering.</summary>
    public SailingPlace? PlaceFor(PlayerId player)
    {
        if (Find(player) is not null || vehicles.VehicleOf(player) is not { Spec.Family: VehicleFamily.Boat, Wrecked: false } v || v.Driver != player) return null;
        return Quays.Concat(Ports).FirstOrDefault(p => Far(v.X, v.Y, p.X, p.Y) <= Start);
    }

    /// <summary>The contract waiting at a quay today.</summary>
    public WaterContract ContractAt(SailingPlace from, int today)
    {
        var others = Quays.Where(q => q.Id != from.Id).ToArray();
        var seed = (uint)(today * 977 + Array.IndexOf(Quays, from) * 131 + 7);
        var to = others[seed % others.Length];
        var good = Goods[(seed / 7) % Goods.Length];
        var amount = good.Least + (int)(seed % (good.Most - good.Least + 1));
        var km = Math.Round(Far(from.X, from.Y, to.X, to.Y) * 1.25 / 10) / 100;
        var gross = Math.Round(km * good.Tariff + good.Surcharge);
        // fuel for a ship of 38 m and the toll of the quay
        var costs = Math.Round((5 + km * 2.4) * 2) + 6;
        return new WaterContract(from, to, good.Id, amount, km, (long)Math.Max(0, gross - costs), good.Load, good.Unload);
    }

    private SailingPlace Buoy(SailingPlace port) =>
        port.Buoy2X != 0 && day() % 2 == 1 ? port with { BuoyX = port.Buoy2X, BuoyY = port.Buoy2Y } : port;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StartSailingJob start when PlaceFor(start.Player) is { } place:
                var job = new Job { Player = start.Player, Home = place.Port ? Buoy(place) : place };
                if (place.Port)
                {
                    job.Budget = PilotBudget - (Math.Clamp(career?.Level(start.Player, "water") ?? 1, 1, 5) - 1) * 10;
                    context.Publish(new SailingSaid(start.Player, new TextKey("sailing.pilot.start")));
                }
                else
                {
                    job.Freight = ContractAt(place, day());
                    job.Spare = job.Freight.LoadSeconds;
                    job.Budget = job.Freight.Km * 1000 / 3 + 90;
                    context.Publish(new SailingSaid(start.Player, new TextKey("sailing.freight.load")));
                }
                _jobs.Add(job);
                Leg(job, context);
                break;
            case StopSailingJob stop when Find(stop.Player) is { } running:
                End(running, false, 0, context);
                break;
            case HelpSailingJob help:
                Help(help.Player, context);
                break;
        }
    }

    private void Help(PlayerId helper, SimContext context)
    {
        if (context.Find(helper) is not { } me) return;
        foreach (var job in _jobs)
        {
            if (job.Player == helper || context.Find(job.Player) is not { } skipper || skipper.Position.DistanceTo(me.Position) > HelpReach) continue;
            job.Crew.Add(helper);
            if (job.Freight is not null) job.Spare = Math.Max(0, job.Spare - HelpSeconds);
            else if (job.Out) job.Lookout = true;
            else job.Lines = true;
            context.Publish(new SailingSaid(helper, new TextKey(job.Freight is not null ? "sailing.help.freight" : job.Out ? "sailing.help.lookout" : "sailing.help.lines")));
            context.Publish(new SailingSaid(job.Player, new TextKey("sailing.helped")));
            return;
        }
    }

    private (double X, double Y) Goal(Job j) => j.Freight is { } f ? j.Out ? (f.From.X, f.From.Y) : (f.To.X, f.To.Y)
        : j.Out ? (j.Home.BuoyX, j.Home.BuoyY) : (j.Home.X, j.Home.Y);

    private void Leg(Job j, SimContext context)
    {
        var (x, y) = Goal(j);
        context.Publish(new SailingLeg(j.Player, x, y));
    }

    public void Tick(SimContext context)
    {
        for (var i = _jobs.Count - 1; i >= 0; i--)
        {
            var j = _jobs[i];
            if (context.Find(j.Player) is not { Connected: true } || vehicles.VehicleOf(j.Player) is not { Wrecked: false } v || v.Driver != j.Player)
            {
                End(j, false, 0, context);
                continue;
            }
            j.Time += context.Delta;
            var speed = Math.Abs(v.Speed);
            var slow = j.Freight is { } f ? Far(v.X, v.Y, f.From.X, f.From.Y) < QuaySlow && speed > QuayLimit || Far(v.X, v.Y, f.To.X, f.To.Y) < QuaySlow && speed > QuayLimit
                : Far(v.X, v.Y, j.Home.X, j.Home.Y) < PortSlow && speed > PortLimit;
            if (slow)
            {
                if (j.TooFast == 0) context.Publish(new SailingSaid(j.Player, new TextKey("sailing.slower")));
                j.TooFast += context.Delta;
            }
            if (j.TooFast >= TooFastMost || j.Freight is null && j.Time > j.Budget)
            {
                context.Publish(new SailingSaid(j.Player, new TextKey("sailing.failed")));
                End(j, false, 0, context);
                continue;
            }
            var (gx, gy) = Goal(j);
            var away = Far(v.X, v.Y, gx, gy);
            if (j.Freight is { } load)
            {
                if (away > QuayReach || speed > StillSpeed) continue;
                if ((j.Still += context.Delta) < j.Spare) continue;
                j.Still = 0;
                if (j.Out)
                {
                    j.Out = false;
                    j.Spare = load.UnloadSeconds;
                    context.Publish(new SailingSaid(j.Player, new TextKey("sailing.freight.sail")));
                    Leg(j, context);
                    continue;
                }
                var bonus = Math.Round(Math.Max(0, 1 - j.Time / j.Budget) * 30) - Math.Round(j.TooFast * 4);
                End(j, true, (long)Math.Max(0, load.Wage + bonus), context);
            }
            else if (j.Out)
            {
                if (away > (j.Lookout ? 60 : BuoyReach)) continue;
                j.Out = false;
                context.Publish(new SailingSaid(j.Player, new TextKey("sailing.pilot.back")));
                Leg(j, context);
            }
            else if (away <= (j.Lines ? 60 : QuayReach) && speed <= (j.Lines ? 2 : StillSpeed))
                End(j, true, PilotPay(j.Time, j.Budget, j.TooFast, (j.Lookout ? 10 : 0) + (j.Lines ? 10 : 0)), context);
        }
    }

    /// <summary>On time and calm in the harbour earns most; a clean round has a tip.</summary>
    public static long PilotPay(double seconds, double budget, double tooFast, int tips) =>
        (long)Math.Round(Math.Max(0, 90 + Math.Max(0, 1 - seconds / budget) * 70 - tooFast * 4)) + (tooFast == 0 ? 30 : 0) + tips;

    private void End(Job j, bool done, long earned, SimContext context)
    {
        _jobs.Remove(j);
        if (done)
        {
            var reason = new TextKey(j.Freight is null ? "sailing.money.pilot" : "sailing.money.freight");
            foreach (var who in j.Crew.Append(j.Player))
            {
                if (earned > 0) wallet.Earn(who, earned, reason, context);
                career?.Add(who, "water", context, 14, 1, j.Freight is null ? "loodsen:" + j.Home.Id : "vaarvracht");
                context.Publish(new SailingEnded(who, true, earned));
            }
            return;
        }
        context.Publish(new SailingEnded(j.Player, false, 0));
    }

    public JsonNode Save() => new JsonObject();

    public void Load(JsonNode data) => _jobs.Clear();
}
