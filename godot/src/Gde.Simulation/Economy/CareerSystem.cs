using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Core;

namespace Gde.Economy;

/// <summary>
/// Careers per player: experience per trade, pay factor per level, and the rounds per side job.
/// Every player keeps their own; a reward shared with others is multiplied by each one's own factor.
/// </summary>
public sealed class CareerSystem(EconomyCatalog catalog, WalletSystem wallet) : ISystem
{
    private sealed class Trade
    {
        public int Xp;
        public double Count;
        public readonly HashSet<string> Unique = new(StringComparer.Ordinal);
    }

    private sealed class JobRecord
    {
        public int Rounds, Weighted, BestStreak;
        public long Earned;
    }

    private sealed class Profile
    {
        public readonly Dictionary<string, Trade> Trades = new(StringComparer.Ordinal);
        public readonly Dictionary<string, JobRecord> Jobs = new(StringComparer.Ordinal);
        public bool AllStartedPaid;
    }

    private readonly Dictionary<PlayerId, Profile> _profiles = [];
    private readonly CareerDef _def = catalog.Career;

    public string Key => "economy.career";

    private Profile Get(PlayerId player)
    {
        if (!_profiles.TryGetValue(player, out var p)) _profiles[player] = p = new Profile();
        return p;
    }

    private Trade? Find(PlayerId player, string trade) =>
        _profiles.TryGetValue(player, out var p) && p.Trades.TryGetValue(trade, out var t) ? t : null;

    public int Xp(PlayerId player, string trade) => Find(player, trade)?.Xp ?? 0;
    public double Count(PlayerId player, string trade) => Find(player, trade)?.Count ?? 0;

    private int LevelFor(int xp)
    {
        var level = 1;
        for (var i = 1; i < _def.XpThresholds.Length; i++)
            if (xp >= _def.XpThresholds[i]) level = i + 1;
        return level;
    }

    public int Level(PlayerId player, string trade) => LevelFor(Xp(player, trade));
    /// <summary>Less pay for a trade taken up before the story opened it.</summary>
    public Func<PlayerId, string, double>? EarlyScale { get; set; }

    public double PayFactor(PlayerId player, string trade) => _def.PayFactors[Level(player, trade) - 1];

    /// <summary>Work that belongs to today's summer event pays more (loopbaanlive.js); set by the game.</summary>
    public Func<string, double> EventFactor { get; set; } = static _ => 1;

    /// <summary>A base wage in this trade with this player's factor, at least 1 when there was anything.</summary>
    public long Pay(PlayerId player, string trade, long basis)
    {
        if (basis <= 0) return 0;
        var paid = Math.Max(1, EconomyMath.Round(basis * PayFactor(player, trade) * (EarlyScale?.Invoke(player, trade) ?? 1)));
        var today = EventFactor(trade);
        return today > 1 ? Math.Max(1, EconomyMath.Round(paid * today)) : paid;
    }

    /// <summary>Pays a wage and counts the work. Returns what was paid.</summary>
    public long Earn(PlayerId player, string trade, long basis, TextKey reason, SimContext context, int xp = 0, double count = 0, string? unique = null)
    {
        if (!catalog.Trades.ContainsKey(trade)) return 0;
        var paid = Pay(player, trade, basis);
        wallet.Earn(player, paid, reason, context);
        Add(player, trade, context, xp, count, unique);
        return paid;
    }

    /// <summary>Counts work in a trade. A place never seen before gives extra experience once.</summary>
    public void Add(PlayerId player, string trade, SimContext context, int xp = 0, double count = 0, string? unique = null)
    {
        if (!catalog.Trades.TryGetValue(trade, out var def)) return;
        var profile = Get(player);
        if (!profile.Trades.TryGetValue(trade, out var t)) profile.Trades[trade] = t = new Trade();
        var before = LevelFor(t.Xp);
        var points = Math.Max(0, xp);
        if (unique is { Length: > 0 and <= 60 } && t.Unique.Count < _def.MaxUnique && t.Unique.Add(unique)) points += _def.UniqueXp;
        if (count > 0 && double.IsFinite(count)) t.Count = Math.Min(1e7, t.Count + count);
        t.Xp = (int)Math.Min(_def.MaxXp, (long)t.Xp + points);
        var after = LevelFor(t.Xp);
        if (after > before) context.Publish(new CareerLevelUp(player, trade, after, new TextKey(def.Titles[after - 1])));
        else if (points > 0 || count > 0) context.Publish(new CareerWork(player, trade, Math.Max(1, after)));
        PayAllStarted(player, profile, context);
    }

    public int StartedTrades(PlayerId player) =>
        _profiles.TryGetValue(player, out var p) ? p.Trades.Values.Count(t => t.Xp > 0 || t.Count > 0) : 0;

    private void PayAllStarted(PlayerId player, Profile profile, SimContext context)
    {
        if (profile.AllStartedPaid || profile.Trades.Count < _def.Trades.Length || StartedTrades(player) < _def.Trades.Length) return;
        profile.AllStartedPaid = true;
        wallet.Earn(player, _def.AllStartedBonus, Texts.Career, context);
    }

    /// <summary>The top level in any trade of a group gives that group's perk (e.g. a cheaper repair for "vervoer").</summary>
    public bool Mastered(PlayerId player, string group)
    {
        foreach (var t in _def.Trades)
            if (t.Group == group && Level(player, t.Id) >= _def.XpThresholds.Length) return true;
        return false;
    }

    public int JobRounds(PlayerId player, string job) =>
        _profiles.TryGetValue(player, out var p) && p.Jobs.TryGetValue(job, out var r) ? r.Rounds : 0;

    public int JobLevel(PlayerId player, string job)
    {
        var weighted = _profiles.TryGetValue(player, out var p) && p.Jobs.TryGetValue(job, out var r) ? r.Weighted : 0;
        var level = 1;
        for (var i = 0; i < _def.JobLevelRounds.Length; i++)
            if (weighted >= _def.JobLevelRounds[i]) level = i + 1;
        return level;
    }

    /// <summary>Books a paid round. The first round of a job counts double for its level.</summary>
    public void RecordRound(PlayerId player, string job, long earned, int streak)
    {
        var profile = Get(player);
        if (!profile.Jobs.TryGetValue(job, out var r)) profile.Jobs[job] = r = new JobRecord();
        r.Weighted += r.Weighted == 0 ? 2 : 1;
        r.Rounds++;
        r.Earned += Math.Max(0, earned);
        r.BestStreak = Math.Max(r.BestStreak, streak);
    }

    /// <summary>A trade of an old game: what was earned there or since, whichever is more. Pays and announces nothing.</summary>
    public void Import(PlayerId player, string trade, long xp, double count, IEnumerable<string> unique)
    {
        if (!catalog.Trades.ContainsKey(trade)) return;
        var profile = Get(player);
        if (!profile.Trades.TryGetValue(trade, out var t)) profile.Trades[trade] = t = new Trade();
        t.Xp = (int)Math.Clamp(xp, t.Xp, _def.MaxXp);
        if (double.IsFinite(count)) t.Count = Math.Clamp(count, t.Count, 1e7);
        foreach (var place in unique)
            if (place is { Length: > 0 and <= 60 } && t.Unique.Count < _def.MaxUnique) t.Unique.Add(place);
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case StatRecorded { Count: > 0 } s:
                foreach (var stat in _def.Stats)
                {
                    if (stat.Id != s.Stat) continue;
                    var basis = stat.OnMedalOnly ? 0 : (long)stat.Premium * s.Count;
                    Earn(s.Player, stat.Trade, basis, Texts.Premium, context, stat.Xp * s.Count, stat.Count * s.Count);
                }
                break;
            case ActivityXp a: Add(a.Player, a.Trade, context, a.Xp); break;
            case DistanceTravelled { Metres: > 0 } d when _def.KmXp.TryGetValue(d.Trade, out var perKm):
                AddDistance(d.Player, d.Trade, d.Metres / 1000, perKm, context);
                break;
            case SharedReward reward:
                foreach (var player in reward.Participants.Distinct())
                {
                    if (context.Find(player) is not { Connected: true }) continue;
                    if (reward.Trade is { } trade && catalog.Trades.ContainsKey(trade))
                        Earn(player, trade, reward.Amount, reward.Reason, context, Math.Clamp(reward.Xp, 0, 500));
                    else wallet.Earn(player, reward.Amount, reward.Reason, context);
                }
                break;
        }
    }

    // experience is whole points: the remainder of short rides is kept in the distance counter
    private void AddDistance(PlayerId player, string trade, double km, double perKm, SimContext context)
    {
        var before = Count(player, trade);
        // the small margin keeps summed fractions (ten times 100 m) from falling just short of a point
        var xp = (int)(Math.Floor((before + km) * perKm + 1e-6) - Math.Floor(before * perKm + 1e-6));
        Add(player, trade, context, xp, km);
    }

    public JsonNode Save() => SaveJson.Players(_profiles, p =>
    {
        var trades = new JsonObject();
        foreach (var (id, t) in p.Trades.OrderBy(x => x.Key, StringComparer.Ordinal))
            trades[id] = new JsonObject { ["xp"] = t.Xp, ["n"] = t.Count, ["unique"] = SaveJson.Strings(t.Unique) };
        var jobs = new JsonObject();
        foreach (var (id, r) in p.Jobs.OrderBy(x => x.Key, StringComparer.Ordinal))
            jobs[id] = new JsonObject { ["rounds"] = r.Rounds, ["weighted"] = r.Weighted, ["streak"] = r.BestStreak, ["earned"] = r.Earned };
        return new JsonObject { ["trades"] = trades, ["jobs"] = jobs, ["allStartedPaid"] = p.AllStartedPaid };
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _profiles, o =>
    {
        var profile = new Profile { AllStartedPaid = SaveJson.Bool(o["allStartedPaid"]) };
        foreach (var (id, node) in o["trades"] as JsonObject ?? [])
        {
            if (!catalog.Trades.ContainsKey(id) || node is null) continue;
            var t = new Trade
            {
                Xp = Math.Clamp(SaveJson.Int(node["xp"]), 0, _def.MaxXp),
                Count = Math.Clamp(SaveJson.Double(node["n"]), 0, 1e7),
            };
            t.Unique.UnionWith(SaveJson.Strings(node["unique"]).Take(_def.MaxUnique));
            profile.Trades[id] = t;
        }
        foreach (var (id, node) in o["jobs"] as JsonObject ?? [])
            if (node is not null)
                profile.Jobs[id] = new JobRecord
                {
                    Rounds = Math.Max(0, SaveJson.Int(node["rounds"])), Weighted = Math.Max(0, SaveJson.Int(node["weighted"])),
                    BestStreak = Math.Max(0, SaveJson.Int(node["streak"])), Earned = Math.Max(0, SaveJson.Long(node["earned"])),
                };
        return profile;
    });
}
