using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Story;

namespace Gde.Town;

/// <summary>A visit's scene has played (or been skipped); counted once per visit.</summary>
public sealed record BeppeVisitCommand(PlayerId Player, BeppeScene Scene) : ICommand;

/// <summary>Eat from the pan: once a day and per player.</summary>
public sealed record BeppeSoupCommand(PlayerId Player) : ICommand;

public sealed record BeppeSoupEaten(PlayerId Player, bool Cookie) : IEvent;

/// <summary>
/// The Beppe arc per player (game/js/beppe_boog.js, beppe_binnen.js): the invitation, nudges, visits, the soup, and the
/// quiet echoes afterwards. The phase follows the player's own story and is never stored.
/// </summary>
public sealed class BeppeSystem(TownData data, Func<PlayerId, string, bool> done, IWallet wallet) : ISystem, IPlayerState
{
    private const int CheckTicks = 150, Heal = 30;
    private const long Cookie = 10;
    public const double DoorReach = 12;

    private sealed class Marks
    {
        public readonly HashSet<string> Set = new(StringComparer.Ordinal);
        public int Visits, SoupDay = -1;
    }

    private readonly Dictionary<PlayerId, Marks> _marks = [];

    /// <summary>Where the house stands (from the baked places); null when this world has no bake.</summary>
    public WorldPos? House { get; set; }

    public string Key => "town.beppe";

    public BeppeDef Texts => data.Beppe;

    public BeppePhase Phase(PlayerId player) => BeppeRules.Phase(s => done(player, s));
    public int Visits(PlayerId player) => _marks.TryGetValue(player, out var m) ? m.Visits : 0;
    private bool Has(PlayerId player, string mark) => _marks.TryGetValue(player, out var m) && m.Set.Contains(mark);
    public bool Ate(PlayerId player, int night) => _marks.TryGetValue(player, out var m) && m.SoupDay == night;
    public bool Near(WorldPos at) => House is { } house && house.DistanceTo(at) <= DoorReach;

    /// <summary>What plays when this player goes in now.</summary>
    public BeppeScene SceneFor(PlayerId player) => Phase(player) switch
    {
        BeppePhase.Alive when !Has(player, "first") => BeppeScene.First,
        BeppePhase.Memory when !Has(player, "farewell") => BeppeScene.Farewell,
        _ => BeppeScene.Visit,
    };

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not (BeppeVisitCommand or BeppeSoupCommand)) return;
        if (context.Find(command.Player) is not { } player || !Near(player.Position) || Phase(command.Player) == BeppePhase.Closed) return;
        var marks = Get(command.Player);
        if (command is BeppeVisitCommand visit)
        {
            if (visit.Scene != SceneFor(command.Player)) return;
            if (visit.Scene == BeppeScene.First) marks.Set.Add("first");
            if (visit.Scene == BeppeScene.Farewell) marks.Set.Add("farewell");
            if (marks.Visits < 1000) marks.Visits++;
            return;
        }
        var night = Gde.Economy.EconomyMath.PlayedDay(context.Tick);
        if (marks.SoupDay == night) return;
        marks.SoupDay = night;
        context.Publish(new HealPlayer(command.Player, Heal));
        wallet.Earn(command.Player, Cookie, new TextKey("beppe.soup.cookie"), context);
        context.Publish(new BeppeSoupEaten(command.Player, true));
    }

    public void Tick(SimContext context)
    {
        if (context.Tick % CheckTicks != 0) return;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i].Connected) Tell(context.Players[i].Id, context);
    }

    // one message at a time: the invitation, the nudges, the echoes
    private void Tell(PlayerId player, SimContext context)
    {
        var phase = Phase(player);
        if (phase == BeppePhase.Closed) return;
        var beppe = data.Beppe;
        if (phase == BeppePhase.Alive)
        {
            var visits = Visits(player);
            if (Once(player, "invite")) Send(player, beppe.Invite.From, beppe.Invite.Text, context);
            else if (visits == 0 && done(player, BeppeRules.Nudge1) && Once(player, "nudge1")) Send(player, beppe.Nudges[0].From, beppe.Nudges[0].Text, context);
            else if (visits < 2 && done(player, BeppeRules.Nudge2) && Once(player, "nudge2")) Send(player, beppe.Nudges[1].From, beppe.Nudges[1].Text, context);
        }
        else if (Has(player, "farewell"))
            foreach (var echo in beppe.Echoes)
                if (done(player, echo.Step) && Once(player, "echo:" + echo.Id))
                {
                    Send(player, echo.From, echo.Text, context);
                    return;
                }
    }

    private bool Once(PlayerId player, string mark) => Get(player).Set.Add(mark);

    private static void Send(PlayerId player, string from, string text, SimContext context) =>
        context.Publish(new StoryMessage(player, new TextKey(from), new TextKey(text)));

    private Marks Get(PlayerId player)
    {
        if (!_marks.TryGetValue(player, out var m)) _marks[player] = m = new Marks();
        return m;
    }

    public JsonNode Save() => SaveJson.Players(_marks, Write);

    public void Load(JsonNode saved) => SaveJson.Players(SaveJson.Reparse(saved), _marks, Read);

    public void Reset() => _marks.Clear();

    private static JsonObject Write(Marks m) => new() { ["marks"] = SaveJson.Strings(m.Set), ["visits"] = m.Visits, ["soup"] = m.SoupDay };

    private static Marks Read(JsonObject o)
    {
        var m = new Marks { Visits = Math.Max(0, SaveJson.Int(o["visits"])), SoupDay = SaveJson.Int(o["soup"], -1) };
        m.Set.UnionWith(SaveJson.Strings(o["marks"]));
        return m;
    }

    public JsonNode? Describe(PlayerId player) => _marks.TryGetValue(player, out var m) ? Write(m) : null;

    public void Mirror(PlayerId player, JsonNode? state)
    {
        if (state is JsonObject o) _marks[player] = Read(o);
        else _marks.Remove(player);
    }
}
