using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Progress;
using Gde.Transit;

namespace Gde.SideJobs;

/// <summary>Begin a service in the train this player drives (game/js/machinist.js, key G).</summary>
public sealed record StartServiceCommand(PlayerId Player) : ICommand;
public sealed record ServiceDoorsCommand(PlayerId Player) : ICommand;
/// <summary>Sell a ticket to a traveller without one (key 3). Multiplayer: the driver of the service sells, the money is
/// part of that player's pay.</summary>
public sealed record ServiceTicketCommand(PlayerId Player) : ICommand;
/// <summary>The one question of the conductor, option 0 or 1.</summary>
public sealed record ServiceChoiceCommand(PlayerId Player, int Option) : ICommand;
/// <summary>Give the service up, or put the result away.</summary>
public sealed record StopServiceCommand(PlayerId Player) : ICommand;

public sealed record MachinistNotice(PlayerId Player, TextKey Text, string[] Args) : IEvent;
public sealed record ServiceFinished(PlayerId Player, ServiceResult Result, int Pay, int Medal) : IEvent;

/// <summary>What the driver's board shows.</summary>
public sealed record ServiceView(string? Station, int Stop, int Stops, int ToStop, int Kmh, int LimitKmh, int BrakeMetres, int DelaySeconds,
    bool Doors, int Riders, int[] Scores, TextKey? Ahead, string[]? AheadArgs, int Pay, int Medal, bool Done, int Ticketless = 0);

/// <summary>
/// The stopping train services of whoever drives a train: one per player, so two drivers never share a score.
/// The train itself is Transit's; a service only watches it, and holds the power off while the doors are open.
/// Services are not saved.
/// </summary>
public sealed class MachinistSystem : ISystem
{
    public const string Trade = "trein";
    public const long ConductorTicket = 1;

    private sealed class Run
    {
        public required TrainService Service;
        public double Time;
        public ConductorCase? Case;
        public int Chosen = -1;
        public bool Paid;
        public int Pay, Medal;
        public double Speed;
        /// <summary>The halt whose ticketless travellers the conductor was told about.</summary>
        public int Told = -1;
    }

    private readonly TrainSystem _trains;
    private readonly ConductorCase[] _cases;
    private readonly Dictionary<PlayerId, Run> _runs = [];
    private readonly List<PlayerId> _ended = [];

    public MachinistSystem(TrainSystem trains, ConductorCase[] cases)
    {
        (_trains, _cases) = (trains, cases);
        trains.PowerBlocked = player => _runs.TryGetValue(player, out var r) && !r.Service.Finished && r.Service.DoorsOpen(r.Time);
    }

    public string Key => "sidejobs.machinist";

    /// <summary>Set on a guest of a session: the board comes from the host.</summary>
    public Func<PlayerId, ServiceView?>? Remote { get; set; }

    public TrainService? ServiceOf(PlayerId player) => _runs.GetValueOrDefault(player)?.Service;

    /// <summary>The driver of the train this player is the conductor of, if any (another player, per player pay).</summary>
    public Func<PlayerId, PlayerId?>? DriverFor { get; set; }

    public ServiceView? Describe(PlayerId player)
    {
        if (Remote is { } remote) return remote(player);
        if (!_runs.TryGetValue(player, out var r)) return null;
        var s = r.Service;
        var stop = s.Current;
        return new ServiceView(stop?.Name, s.Index, s.Plan.Count, stop is null ? 0 : (int)Math.Round(s.ToStop is double.PositiveInfinity ? 0 : s.ToStop),
            (int)Math.Round(r.Speed * 3.6), (int)Math.Round(s.Limit * 3.6), (int)Math.Round(r.Speed * r.Speed / (2 * TrainService.Brake)),
            stop is null ? 0 : (int)Math.Round(r.Time - stop.Due), s.DoorsOpen(r.Time), s.Riders, s.Plan.Take(s.Index).Select(p => (int)p.Score).ToArray(),
            s.Ahead?.Text, s.Ahead?.Args, r.Pay, r.Medal, s.Finished, s.DoorsOpen(r.Time) ? s.Ticketless : 0);
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StartServiceCommand c: Begin(c.Player, context); break;
            case ServiceDoorsCommand c when _runs.TryGetValue(c.Player, out var r):
                r.Service.PressDoors(r.Time, r.Speed);
                Tell(c.Player, r, context);
                break;
            case ServiceTicketCommand c when _runs.TryGetValue(c.Player, out var r):
                r.Service.SellTicket(r.Time);
                break;
            // the conductor of another player's train sells from the same queue, so nobody is sold two tickets
            case ServiceTicketCommand c when DriverFor?.Invoke(c.Player) is { } driver && driver != c.Player
                    && _runs.TryGetValue(driver, out var theirs) && theirs.Service.SellTicket(theirs.Time, toFares: false):
                context.Publish(new SharedReward([c.Player], ConductorTicket, JobRules.Lit("geen_medaille"), Trade));
                context.Publish(new MachinistNotice(c.Player, new TextKey("sidejobsui.train.conductor_sold"), []));
                break;
            case ServiceChoiceCommand c when _runs.TryGetValue(c.Player, out var r) && r.Case is { } asked && r.Chosen < 0 && !r.Service.Finished
                    && c.Option >= 0 && c.Option < asked.Options.Length:
                r.Chosen = c.Option;
                context.Publish(new MachinistNotice(c.Player, new TextKey(asked.Options[c.Option].Reply), []));
                break;
            case StopServiceCommand c when _runs.TryGetValue(c.Player, out var r):
                if (r.Service.Finished) _runs.Remove(c.Player);
                else
                {
                    r.Service.Abandon();
                    Settle(c.Player, r, context);
                }
                break;
        }
    }

    private void Begin(PlayerId player, SimContext context)
    {
        if (_runs.TryGetValue(player, out var old) && !old.Service.Finished) return;
        if (!_trains.TryCab(player, out var leg, out var along, out var speed)) return;
        var stations = _trains.Plan.Stations;
        var halts = leg.Calls.Where(c => c.Station >= 0).Select(c => new Halt(stations[c.Station].Name, c.Along));
        if (TrainService.Start(halts, along, TrainSystem.TopSpeed, 0) is not { } service)
        {
            context.Publish(new MachinistNotice(player, JobRules.Lit("geen_halte_meer_voor_je_stap_in"), []));
            return;
        }
        var run = new Run { Service = service, Speed = speed };
        if (_cases.Length > 0) run.Case = _cases[(service.Plan.Count * 5 + (int)(context.Tick % 1000)) % _cases.Length];
        _runs[player] = run;
        context.Publish(new MachinistNotice(player, JobRules.Lit("geen_dienst_meer_vandaag_0_halten"), [service.Plan.Count.ToString()]));
        if (run.Case is { } asked)
            context.Publish(new MachinistNotice(player, new TextKey(asked.Options[0].Question), asked.Options.Select(o => o.Label).ToArray()));
    }

    private static void Tell(PlayerId player, Run r, SimContext context)
    {
        foreach (var n in r.Service.Notices) context.Publish(new MachinistNotice(player, n.Text, n.Args ?? []));
        r.Service.Notices.Clear();
    }

    private static void Settle(PlayerId player, Run r, SimContext context)
    {
        if (r.Paid) return;
        r.Paid = true;
        var result = r.Service.Result!;
        var tip = r.Chosen >= 0 && r.Case is { } asked ? asked.Options[r.Chosen].Tip : 0;
        r.Pay = Math.Max(0, r.Service.Pay + (r.Service.Abandoned ? 0 : tip));
        r.Medal = TrainService.ServiceMedal(result.Score, result.Punctual, result.Safe, result.Faults).Medal;
        if (r.Pay > 0)
        {
            context.Publish(new SharedReward([player], r.Pay, JobRules.Lit("geen_medaille"), Trade, result.Made * 4 + result.Medal * 8));
            context.Publish(new StatRecorded(player, "sjRounds"));
        }
        if (r.Medal == 3 && !r.Service.Abandoned) context.Publish(new AchievementEarned(player, "sj_machinist"));
        context.Publish(new ServiceFinished(player, result, r.Pay, r.Medal));
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) _runs.Remove(left.Player);
    }

    public void Tick(SimContext context)
    {
        foreach (var (player, r) in _runs)
        {
            if (r.Service.Finished) continue;
            // whoever left the cab gave the service up
            if (!_trains.TryCab(player, out var leg, out var along, out var speed))
            {
                _ended.Add(player);
                continue;
            }
            r.Time += context.Delta;
            r.Speed = speed;
            r.Service.Step(context.Delta, along, along + leg.HalfLength, speed, r.Time);
            Tell(player, r, context);
            CallConductor(player, r, context);
            if (r.Service.Finished) Settle(player, r, context);
        }
        foreach (var player in _ended)
        {
            var r = _runs[player];
            r.Service.Abandon();
            Settle(player, r, context);
        }
        _ended.Clear();
    }

    // at a halt with the doors open the conductor hears how many still need a ticket
    private void CallConductor(PlayerId driver, Run r, SimContext context)
    {
        if (DriverFor is null || r.Told == r.Service.Index || r.Service.Ticketless <= 0 || !r.Service.DoorsOpen(r.Time)) return;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var id = players[i].Id;
            if (id == driver || !players[i].Connected || DriverFor(id) != driver) continue;
            r.Told = r.Service.Index;
            context.Publish(new MachinistNotice(id, new TextKey("sidejobsui.train.conductor_ticketless"), [r.Service.Ticketless.ToString()]));
        }
    }

    public JsonNode Save() => new JsonObject();
    public void Load(JsonNode data) => _runs.Clear();
}
