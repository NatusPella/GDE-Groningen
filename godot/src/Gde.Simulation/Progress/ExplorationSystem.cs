using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Places;

namespace Gde.Progress;

public enum AreaTaskKind { Find, Secret, Game, Landmark }

/// <summary>Something to do at a spot, counting for the areas it lies in. Key: "set/item" or "game/activity".</summary>
public sealed record AreaTask(string Key, AreaTaskKind Kind, TextKey Name, double X, double Y);

/// <summary>The kiss key next to your companion or another player: who is close enough is known where it is pressed.</summary>
public sealed record CompanionGesture(PlayerId Player) : ICommand;

/// <summary>A kiss once the story has made the two a couple, a high five before that.</summary>
public sealed record GestureMade(PlayerId Player, bool Kiss) : IEvent;

/// <summary>A player has done everything there is to do in an area; AreaConquered comes with it.</summary>
public sealed record AreaCompleted(PlayerId Player, string Area, long Reward) : IEvent;

/// <summary>
/// Exploring per player: which areas are conquered (game/js/gebieden.js, from what this game has: finds, secrets,
/// activities and, where there is little else, recognisable places), the city eggs put on open ground, and the kiss.
/// Playing along counts for your own progress; a player who leaves keeps it, one who joins later starts empty.
/// </summary>
public sealed class ExplorationSystem(IReadOnlyList<AreaTask> tasks, PlaceCatalog places, IWallet wallet,
    Func<PlayerId, bool>? kissOpen = null, ActivitySystem? activities = null, Func<double, double, bool>? canStand = null) : ISystem, Gde.Saving.IAdoptsPlayer
{
    /// <summary>Fewer things to do than this and an area cannot be conquered.</summary>
    public const int Fewest = 2;
    public const double GestureReach = 1.8, GestureCooldown = 3;
    private const int PlaceEvery = 30;
    private const double PlaceWithin = 120;

    private sealed class State
    {
        public readonly HashSet<string> Done = new(StringComparer.Ordinal), Conquered = new(StringComparer.Ordinal);
        public long GestureAt = long.MinValue / 2;
    }

    private readonly Dictionary<PlayerId, State> _players = [];
    private Dictionary<string, List<AreaTask>>? _byArea;
    private Dictionary<string, List<string>>? _byKey;
    private List<CollectionItem>? _eggs;

    public string Key => "exploration";

    // worked out on first use: a few hundred points against a few hundred outlines
    private void Index()
    {
        if (_byArea is not null) return;
        _byArea = new(StringComparer.Ordinal);
        _byKey = new(StringComparer.Ordinal);
        var landmarks = new Dictionary<string, List<AreaTask>>(StringComparer.Ordinal);
        foreach (var task in tasks)
            for (var level = AreaLevel.Province; level <= AreaLevel.Neighbourhood; level++)
                if (places.AreaAt(level, task.X, task.Y) is { } area)
                {
                    var map = task.Kind == AreaTaskKind.Landmark ? landmarks : _byArea;
                    if (!map.TryGetValue(area.Id, out var list)) map[area.Id] = list = [];
                    list.Add(task);
                }
        // places only fill up an area that has too little else
        foreach (var (area, list) in landmarks)
        {
            var own = _byArea.GetValueOrDefault(area);
            if (own is null) _byArea[area] = own = [];
            if (own.Count < Fewest) own.AddRange(list);
        }
        foreach (var (area, list) in _byArea)
        {
            if (list.Count < Fewest) continue;
            foreach (var task in list)
            {
                if (!_byKey.TryGetValue(task.Key, out var areas)) _byKey[task.Key] = areas = [];
                areas.Add(area);
            }
        }
    }

    /// <summary>What there is to do in an area; empty when it cannot be conquered.</summary>
    public IReadOnlyList<AreaTask> TasksOf(string area)
    {
        Index();
        return _byArea!.TryGetValue(area, out var list) && list.Count >= Fewest ? list : [];
    }

    /// <summary>How many areas can be conquered in this world.</summary>
    public int AreaCount
    {
        get
        {
            TasksOf("");   // builds the list
            return _byArea!.Values.Count(list => list.Count >= Fewest);
        }
    }

    public bool Done(PlayerId player, string task) => _players.TryGetValue(player, out var s) && s.Done.Contains(task);
    public bool Conquered(PlayerId player, string area) => _players.TryGetValue(player, out var s) && s.Conquered.Contains(area);
    public IReadOnlyCollection<string> ConqueredBy(PlayerId player) => _players.TryGetValue(player, out var s) ? s.Conquered : [];

    public int DoneIn(PlayerId player, string area)
    {
        var done = 0;
        if (_players.TryGetValue(player, out var s))
            foreach (var task in TasksOf(area))
                if (s.Done.Contains(task.Key)) done++;
        return done;
    }

    /// <summary>Money for conquering an area of this level.</summary>
    /// <summary>The player's own reward option.</summary>
    public Func<PlayerId, double>? IncomeScale { get; set; }

    public static long Reward(AreaLevel level) => level switch
    {
        AreaLevel.Province => 10000,
        AreaLevel.Municipality => 1500,
        AreaLevel.Town => 400,
        AreaLevel.District => 150,
        _ => 80,
    };

    private State Get(PlayerId player)
    {
        if (!_players.TryGetValue(player, out var state)) _players[player] = state = new State();
        return state;
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not CompanionGesture gesture || context.Find(gesture.Player) is not { Connected: true }) return;
        var state = Get(gesture.Player);
        if ((context.Tick - state.GestureAt) * context.Delta < GestureCooldown) return;
        state.GestureAt = context.Tick;
        var kiss = kissOpen?.Invoke(gesture.Player) ?? false;
        if (kiss) context.Publish(new StatRecorded(gesture.Player, "kisses"));
        context.Publish(new GestureMade(gesture.Player, kiss));
    }

    public void Tick(SimContext context)
    {
        if (context.Tick % PlaceEvery == 0) PlaceEggs(context);
    }

    // an egg is stored beside its landmark, which may be inside a wall: move it to open ground once a player is near
    /// <summary>Public for a guest of a session, which does not tick but must see the eggs where the host has them.</summary>
    public void PlaceEggs(SimContext context)
    {
        if (activities is null || canStand is null) return;
        _eggs ??= activities.Data.Collections.TryGetValue("eierballen", out var eggs)
            ? eggs.Items.Where(e => e is { Anchor: not null, X: not null, Y: not null }).ToList() : [];
        for (var i = _eggs.Count - 1; i >= 0; i--)
        {
            var egg = _eggs[i];
            for (var p = 0; p < context.Players.Count; p++)
            {
                var player = context.Players[p];
                if (!player.Connected || Math.Abs(player.Position.X - egg.X!.Value) > PlaceWithin || Math.Abs(player.Position.Y - egg.Y!.Value) > PlaceWithin) continue;
                var (x, y) = Open(egg.X.Value, egg.Y!.Value, canStand);
                activities.PlaceAnchor(egg.Anchor!, x, y);
                _eggs.RemoveAt(i);
                break;
            }
        }
    }

    /// <summary>The spot itself when somebody can stand there, else the nearest one around it. Same answer everywhere.</summary>
    public static (double X, double Y) Open(double x, double y, Func<double, double, bool> canStand)
    {
        if (canStand(x, y)) return (x, y);
        for (var radius = 2.0; radius <= 60; radius += 2)
        for (var k = 0; k < 16; k++)
        {
            var (px, py) = (x + Math.Cos(k * Math.PI / 8) * radius, y + Math.Sin(k * Math.PI / 8) * radius);
            if (canStand(px, py)) return (px, py);
        }
        return (x, y);
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case ItemDiscovered e: Complete(e.Player, e.Set + "/" + e.Item, context); break;
            case ActivityFinished e when e.NewRecord || e.Medal > 0 || e.Place > 0 || e.Score > 0: Complete(e.Player, "game/" + e.Activity, context); break;
        }
    }

    private void Complete(PlayerId player, string key, SimContext context)
    {
        var state = Get(player);
        if (!state.Done.Add(key)) return;
        Index();
        if (!_byKey!.TryGetValue(key, out var areas)) return;
        foreach (var id in areas)
        {
            if (state.Conquered.Contains(id) || places.Area(id) is not { } area) continue;
            var list = _byArea![id];
            var done = 0;
            foreach (var task in list)
                if (state.Done.Contains(task.Key)) done++;
            context.Publish(new AreaProgressed(player, id, (double)done / list.Count));
            if (done < list.Count) continue;
            state.Conquered.Add(id);
            var reward = (long)Math.Round(Reward(area.Level) * (IncomeScale?.Invoke(player) ?? 1));
            wallet.Earn(player, reward, new TextKey("progressui.areas.money"), context);
            context.Publish(new AreaConquered(player, id));
            context.Publish(new AreaCompleted(player, id, reward));
        }
    }

    /// <summary>Areas already conquered in the old game: they count, without paying the reward again.</summary>
    public void ImportConquered(PlayerId player, IEnumerable<string> areas)
    {
        foreach (var id in areas)
            if (places.Area(id) is not null) Get(player).Conquered.Add(id);
    }

    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (player, s) in _players.OrderBy(p => p.Key.Value))
            players[player.Value.ToString(System.Globalization.CultureInfo.InvariantCulture)] = new JsonObject
            {
                ["done"] = Strings(s.Done), ["conquered"] = Strings(s.Conquered),
            };
        return new JsonObject { ["players"] = players };

        static JsonArray Strings(IEnumerable<string> values) =>
            new(values.Order(StringComparer.Ordinal).Select(v => (JsonNode)JsonValue.Create(v)!).ToArray());
    }

    public void Adopt(PlayerId player, JsonObject share)
    {
        _players.Remove(player);
        Read(player, JsonNode.Parse(share.ToJsonString())!.AsObject());
    }

    private void Read(PlayerId player, JsonObject o)
    {
        var s = Get(player);
        foreach (var v in o["done"].Items()) s.Done.Add(v.Text());
        foreach (var v in o["conquered"].Items()) s.Conquered.Add(v.Text());
    }

    public void Load(JsonNode data)
    {
        _players.Clear();
        foreach (var (key, node) in JsonNode.Parse(data.ToJsonString())!["players"] as JsonObject ?? [])
        {
            if (!int.TryParse(key, System.Globalization.CultureInfo.InvariantCulture, out var id) || node is not JsonObject o) continue;
            Read(new PlayerId(id), o);
        }
    }

    public void Reset() => _players.Clear();
}
