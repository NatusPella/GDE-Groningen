using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

/// <summary>
/// Side jobs in multiplayer. Any player can start one; the others are asked to join (yes or no, no answer is no),
/// at the start and again after every round, so nobody steps in half way through a round. Everyone who takes part gets
/// the full pay with their own job level and career factor. Who leaves keeps what was paid; the shift goes on with the rest.
/// Running shifts are not saved: everything earned is already in the wallets and careers. Who was in one hears after
/// loading that it was broken off.
/// </summary>
public sealed class JobSystem(EconomyCatalog catalog, WalletSystem wallet, CareerSystem career) : ISystem
{
    private sealed class Invite
    {
        public PlayerId Player;
        public long Until;
    }

    private sealed class Shift
    {
        public int Id;
        public required JobDef Job;
        public int Streak;
        public readonly List<PlayerId> Members = [];
        public readonly List<Invite> Invites = [];
        public readonly HashSet<PlayerId> Declined = [];
    }

    private readonly List<Shift> _shifts = [];
    private int _lastId;
    /// <summary>Were in a shift when the game was saved and have not been told yet.</summary>
    private readonly List<PlayerId> _aborted = [];

    /// <summary>What a player's name adds to or takes from the pay; set by the game.</summary>
    public Func<PlayerId, double> Reputation { get; set; } = static _ => 1;

    /// <summary>Furniture and council policy of a player; set by the module.</summary>
    public Func<PlayerId, double> Bonus { get; set; } = static _ => 1;

    /// <summary>The story gate: why the job is not open to this player yet, or null.</summary>
    public Func<PlayerId, string, TextKey?>? Locked { get; set; }

    public string Key => "economy.jobs";

    private Shift? ShiftOf(PlayerId player)
    {
        foreach (var s in _shifts)
            if (s.Members.Contains(player)) return s;
        return null;
    }

    private Shift? Find(int id)
    {
        foreach (var s in _shifts)
            if (s.Id == id) return s;
        return null;
    }

    public int? CurrentShift(PlayerId player) => ShiftOf(player)?.Id;
    public IReadOnlyList<PlayerId> Members(int shift) => Find(shift)?.Members ?? [];
    public string? JobOf(PlayerId player) => ShiftOf(player)?.Job.Id;

    /// <summary>A guest of a session knows the shift the host has for this player.</summary>
    public void Mirror(PlayerId player, int? shift, string? job)
    {
        _shifts.RemoveAll(s => s.Members.Contains(player));
        if (shift is not { } id || job is null || !catalog.Jobs.TryGetValue(job, out var def)) return;
        var mirrored = new Shift { Id = id, Job = def };
        mirrored.Members.Add(player);
        _shifts.Add(mirrored);
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StartJobCommand c: Start(c, context); break;
            case AnswerJobCommand c: Answer(c, context); break;
            case StopJobCommand c:
                // stopping ends your own part; the others carry on
                if (ShiftOf(c.Player) is { } s) Remove(s, c.Player, Texts.ShiftStopped, context);
                break;
        }
    }

    private void Start(StartJobCommand c, SimContext context)
    {
        if (!catalog.Jobs.TryGetValue(c.Job, out var job)) context.Publish(new Refused(c.Player, Texts.NoJob));
        else if (Locked?.Invoke(c.Player, c.Job) is { } why) context.Publish(new Refused(c.Player, why));
        else if (ShiftOf(c.Player) is not null) context.Publish(new Refused(c.Player, Texts.Busy));
        else if (wallet.Stars(c.Player) > 0) context.Publish(new Refused(c.Player, Texts.Wanted));
        else
        {
            var shift = new Shift { Id = ++_lastId, Job = job };
            shift.Members.Add(c.Player);
            _shifts.Add(shift);
            context.Publish(new JobStarted(shift.Id, c.Player, job.Id));
            InviteOthers(shift, context);
        }
    }

    private void InviteOthers(Shift shift, SimContext context)
    {
        var until = context.Tick + (long)Math.Round(catalog.Rules.Jobs.InviteSeconds / Simulation.TickSeconds);
        foreach (var p in context.Players)
        {
            if (!p.Connected || ShiftOf(p.Id) is not null || shift.Declined.Contains(p.Id)) continue;
            shift.Invites.RemoveAll(i => i.Player == p.Id);
            shift.Invites.Add(new Invite { Player = p.Id, Until = until });
            context.Publish(new JobInvited(p.Id, shift.Id, shift.Members[0], shift.Job.Id));
        }
    }

    private void Answer(AnswerJobCommand c, SimContext context)
    {
        if (Find(c.Shift) is not { } shift || shift.Invites.RemoveAll(i => i.Player == c.Player && i.Until >= context.Tick) == 0)
            context.Publish(new Refused(c.Player, Texts.NoInvite));
        else if (!c.Join) shift.Declined.Add(c.Player);
        else if (ShiftOf(c.Player) is not null) context.Publish(new Refused(c.Player, Texts.Busy));
        else if (wallet.Stars(c.Player) > 0) context.Publish(new Refused(c.Player, Texts.Wanted));
        else
        {
            shift.Members.Add(c.Player);
            context.Publish(new JobJoined(c.Player, shift.Id));
        }
    }

    public void Tick(SimContext context)
    {
        for (var i = _aborted.Count - 1; i >= 0; i--)
        {
            if (context.Find(_aborted[i]) is not { Connected: true }) continue;
            context.Publish(new JobAborted(_aborted[i]));
            _aborted.RemoveAt(i);
        }
        for (var s = 0; s < _shifts.Count; s++)
        {
            var invites = _shifts[s].Invites;
            for (var i = invites.Count - 1; i >= 0; i--)
                if (invites[i].Until < context.Tick) invites.RemoveAt(i);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case JobRoundCompleted round when Find(round.Shift) is { } shift: Pay(shift, round, context); break;
            case JobAccident hit when Find(hit.Shift) is { } shift:
                shift.Streak /= 2;
                var fine = Math.Min(hit.Fine, wallet.Balance(hit.Player));
                if (fine > 0) wallet.Charge(hit.Player, fine, Texts.Fine, context);
                break;
            case JobFailed failed when Find(failed.Shift) is { } shift: End(shift, Texts.ShiftFailed, context); break;
            case PlayerLeft left: Leave(left.Player, context); break;
            // someone who joins the session later is asked after the current round
        }
    }

    private void Leave(PlayerId player, SimContext context)
    {
        for (var i = _shifts.Count - 1; i >= 0; i--)
        {
            var shift = _shifts[i];
            shift.Invites.RemoveAll(x => x.Player == player);
            if (shift.Members.Contains(player)) Remove(shift, player, Texts.ShiftAbandoned, context);
        }
    }

    private void Remove(Shift shift, PlayerId player, TextKey reason, SimContext context)
    {
        shift.Members.Remove(player);
        shift.Declined.Add(player);
        if (shift.Members.Count > 0) return;
        _shifts.Remove(shift);
        context.Publish(new JobEnded(shift.Id, [player], reason));
    }

    private void End(Shift shift, TextKey reason, SimContext context)
    {
        _shifts.Remove(shift);
        context.Publish(new JobEnded(shift.Id, shift.Members.ToArray(), reason));
    }

    private void Pay(Shift shift, JobRoundCompleted round, SimContext context)
    {
        var rules = catalog.Rules.Jobs;
        var paid = new List<PlayerId>(shift.Members.Count);
        foreach (var player in shift.Members)
        {
            if (context.Find(player) is not { Connected: true }) continue;
            if (shift.Job.PaysAboardOnly && (round.Aboard is null || !round.Aboard.Contains(player))) continue;
            // the farmer earns on the land, only the helpers get wages for the round
            if (round.HelpersOnly && player == shift.Members[0]) continue;
            paid.Add(player);
        }
        var basis = Math.Max(0, round.Base);
        // a quick round: a share of what the leader's round pays, the same for everybody like the tip
        long tempo = 0;
        if (round.TempoShare > 0 && paid.Count > 0 && RoundPay(paid[0], shift, basis, round.Factor) is > 0 and var leads)
            tempo = Math.Max(1, EconomyMath.Round(leads * round.TempoShare));
        foreach (var player in paid)
        {
            var total = EconomyMath.Round((RoundPay(player, shift, basis, round.Factor) + Math.Max(0, round.Tip) + tempo) * EconomyMath.GroupBonus(rules, paid.Count));
            wallet.Earn(player, total, Texts.Job, context);
            career.Add(player, shift.Job.Trade, context, rules.RoundXp + (round.Flawless ? rules.FlawlessXp : 0) + Math.Clamp(round.Xp, 0, 500), 1, shift.Job.Id);
            career.RecordRound(player, shift.Job.Id, total, shift.Streak + 1);
            context.Publish(new JobPaid(player, shift.Id, total));
        }
        shift.Streak = round.KeepsStreak ? shift.Streak + 1 : 0;
        InviteOthers(shift, context);
    }

    // the stack of bonuses on one round is capped at StackMax times the raw job
    private long RoundPay(PlayerId player, Shift shift, int basis, double factor)
    {
        if (basis == 0) return 0;
        var rules = catalog.Rules.Jobs;
        var raw = basis * rules.PayMultiplier;
        var level = 1 + rules.LevelBonus * (career.JobLevel(player, shift.Job.Id) - 1);
        var streak = 1 + rules.StreakBonus * Math.Min(shift.Streak, rules.StreakMax);
        var extra = factor * Bonus(player) * Reputation(player);
        var stacked = career.Pay(player, shift.Job.Trade, Math.Max(1, EconomyMath.Round(raw * level * streak * extra)));
        return Math.Max(1, Math.Min(stacked, EconomyMath.Round(raw * rules.StackMax)));
    }

    public JsonNode Save()
    {
        var running = new JsonArray();
        foreach (var player in _shifts.SelectMany(s => s.Members).Concat(_aborted).Distinct()) running.Add(player.Value);
        return new JsonObject { ["lastShift"] = _lastId, ["running"] = running };
    }

    public void Load(JsonNode data)
    {
        _shifts.Clear();
        _aborted.Clear();
        var saved = SaveJson.Reparse(data);
        _lastId = SaveJson.Int(saved["lastShift"]);
        foreach (var player in saved["running"] as JsonArray ?? []) _aborted.Add(new PlayerId(SaveJson.Int(player)));
    }
}
