using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

// The films of the career ladder (game/js/careerdebut.js, careerbeats.js, farmrankscenes.js): the first work in a trade
// and every level up. Multiplayer: per player; each sees their own on their own screen, nothing is shared, no host rights.

public sealed record SeenMomentCommand(PlayerId Player, string Moment) : ICommand;

public sealed class CareerMomentSystem(CareerSystem career) : ISystem
{
    public const string Debut = "debut", Rank = "rank";

    /// <summary>The trades that have a film or talk of their own.</summary>
    public static readonly string[] Staged = ["landbouw", "race", "taxi", "vracht", "horeca", "water", "lucht", "bus", "trein", "bezorg", "klus", "kantoor",
        "padel", "buiten", "hengelen", "handhaving", "kermis", "podium", "golf"];

    private sealed class Seen
    {
        public readonly HashSet<string> Done = new(StringComparer.Ordinal);
        public readonly List<string> Waiting = [];
    }

    private static readonly string[] Debuts = [.. Staged.Select(t => Debut + ":" + t)];

    private readonly Dictionary<PlayerId, Seen> _players = [];

    public string Key => "economy.moments";

    /// <summary>"debut:trade" or "rank:trade:level".</summary>
    public string? Next(PlayerId player) => _players.TryGetValue(player, out var s) && s.Waiting.Count > 0 ? s.Waiting[0] : null;

    private Seen Get(PlayerId player)
    {
        if (_players.TryGetValue(player, out var s)) return s;
        _players[player] = s = new Seen();
        // what was done before this system knew the player is not news: an older save shows no row of films
        for (var i = 0; i < Staged.Length; i++)
            if (Worked(player, Staged[i])) s.Done.Add(Debuts[i]);
        return s;
    }

    private bool Worked(PlayerId player, string trade) => career.Xp(player, trade) > 0 || career.Count(player, trade) > 0;

    private void Offer(PlayerId player, string moment)
    {
        var s = Get(player);
        if (s.Done.Add(moment)) s.Waiting.Add(moment);
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is SeenMomentCommand c && _players.TryGetValue(c.Player, out var s)) s.Waiting.Remove(c.Moment);
    }

    public void Tick(SimContext context)
    {
        // once a second: the first counted work in a trade is its debut
        if (context.Tick % 30 != 0) return;
        for (var i = 0; i < context.Players.Count; i++)
        {
            var player = context.Players[i];
            if (!player.Connected) continue;
            var seen = Get(player.Id);
            for (var t = 0; t < Staged.Length; t++)
                if (Worked(player.Id, Staged[t]) && !seen.Done.Contains(Debuts[t])) Offer(player.Id, Debuts[t]);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        // looking back together is for the first step up only (careerbeats.js)
        if (happened is CareerLevelUp { Level: 2 } up && Staged.Contains(up.Trade)) Offer(up.Player, $"{Rank}:{up.Trade}:{up.Level}");
    }

    public JsonNode Save() => SaveJson.Players(_players, s => new JsonObject
    {
        ["done"] = SaveJson.Strings(s.Done),
        ["waiting"] = new JsonArray(s.Waiting.Select(w => (JsonNode)JsonValue.Create(w)!).ToArray()),
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _players, o =>
    {
        var s = new Seen();
        s.Done.UnionWith(SaveJson.Strings(o["done"]));
        s.Waiting.AddRange(SaveJson.Strings(o["waiting"]));
        return s;
    });
}
