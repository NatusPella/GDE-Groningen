using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>A chance encounter on the way; only this player reads it.</summary>
public sealed record EncounterMet(PlayerId Player, string Encounter, TextKey Region, TextKey Who, TextKey Line, int Reward) : IEvent;

public sealed record RegionFound(PlayerId Player, string Find, bool Secret, TextKey Name, TextKey Text) : IEvent;

/// <summary>
/// Life per region (regioleven.js): now and then an encounter for a player who is under way, and the things and secrets
/// lying about. All of it is per player: each finds their own and is told their own.
/// </summary>
public sealed class RegionLifeSystem(LifeContent content, Func<double, double, string?> regionAt, IWallet wallet, Func<PlayerId, bool>? busy = null) : ISystem, Gde.Saving.IAdoptsPlayer
{
    public const double GapMin = 150, GapMax = 300, FirstGap = 60;
    private const int Recent = 4, ScanTicks = 15, MaxReward = 10;
    private static readonly TextKey Gift = new("living.reason.gift"), Onderweg = new("living.region.onderweg");

    private sealed class Mine
    {
        public readonly HashSet<string> Found = [];
        public readonly List<string> Met = [];
        public double Wait = FirstGap, X, Y;
        public bool Seen;
    }

    private readonly Dictionary<int, Mine> _players = [];

    public string Key => "regionlife";

    public IEnumerable<string> Found(PlayerId player) => _players.TryGetValue(player.Value, out var mine) ? mine.Found : [];

    public void Tick(SimContext context)
    {
        if (context.Tick % ScanTicks != 0) return;
        var seconds = ScanTicks * Simulation.TickSeconds;
        var players = context.Players;
        for (var n = 0; n < players.Count; n++)
        {
            var player = players[n];
            if (!player.Connected) continue;
            if (!_players.TryGetValue(player.Id.Value, out var mine)) _players[player.Id.Value] = mine = new Mine();
            var at = player.Position;
            var moved = mine.Seen ? Math.Sqrt((at.X - mine.X) * (at.X - mine.X) + (at.Y - mine.Y) * (at.Y - mine.Y)) : 0;
            (mine.X, mine.Y, mine.Seen) = (at.X, at.Y, true);
            if (busy?.Invoke(player.Id) == true) continue;
            foreach (var find in content.Finds)
            {
                if (Math.Abs(find.X - at.X) > find.R || Math.Abs(find.Y - at.Y) > find.R) continue;
                if ((find.X - at.X) * (find.X - at.X) + (find.Y - at.Y) * (find.Y - at.Y) > find.R * find.R || !mine.Found.Add(find.Id)) continue;
                context.Publish(new RegionFound(player.Id, find.Id, find.Secret, find.Name, find.Text));
            }
            // encounters come to someone under way, not to someone standing still or jumping across the map
            if (moved < 0.15 || moved > 100 || (mine.Wait -= seconds) > 0) continue;
            mine.Wait = GapMin + context.Random.NextDouble() * (GapMax - GapMin);
            Meet(player.Id, mine, regionAt(at.X, at.Y), context);
        }
    }

    private void Meet(PlayerId player, Mine mine, string? region, SimContext context)
    {
        var hour = Rhythm.Normalise(context.Clock?.Hour ?? 12);
        bool Fits(Encounter e) => (e.Region is null || e.Region == region) && (e.From == e.To || (e.From < e.To ? hour >= e.From && hour < e.To : hour >= e.From || hour < e.To));
        var pool = content.Encounters.Where(e => Fits(e) && !mine.Met.Contains(e.Id)).ToArray();
        if (pool.Length == 0) pool = [.. content.Encounters.Where(Fits)];
        if (pool.Length == 0) return;
        var roll = context.Random.NextDouble() * pool.Sum(e => e.Weight);
        var met = pool[^1];
        foreach (var e in pool)
            if ((roll -= e.Weight) < 0)
            {
                met = e;
                break;
            }
        mine.Met.Add(met.Id);
        if (mine.Met.Count > Recent) mine.Met.RemoveAt(0);
        var reward = Math.Min(MaxReward, met.Reward);
        if (reward > 0) wallet.Earn(player, reward, Gift, context);
        var name = region is not null && content.Regions.TryGetValue(region, out var known) ? known : Onderweg;
        context.Publish(new EncounterMet(player, met.Id, name, met.Who, met.Lines[context.Random.Below(met.Lines.Length)], reward));
    }

    public void Reset() => _players.Clear();

    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (id, mine) in _players.OrderBy(p => p.Key))
            if (mine.Found.Count > 0)
                players[id.ToString()] = new JsonArray([.. mine.Found.Order(StringComparer.Ordinal).Select(f => (JsonNode)f)]);
        return new JsonObject { ["found"] = players };
    }

    public void Adopt(PlayerId player, JsonObject share)
    {
        if (share["found"] is not JsonArray found) return;
        if (!_players.TryGetValue(player.Value, out var mine)) _players[player.Value] = mine = new Mine();
        foreach (var f in found) mine.Found.Add(f!.GetValue<string>());
    }

    public void Load(JsonNode data)
    {
        _players.Clear();
        foreach (var (id, found) in data["found"]?.AsObject() ?? [])
        {
            var mine = _players[int.Parse(id)] = new Mine();
            foreach (var f in found!.AsArray()) mine.Found.Add(f!.GetValue<string>());
        }
    }
}
