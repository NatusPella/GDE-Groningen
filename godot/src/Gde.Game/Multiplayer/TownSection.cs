using System.Text;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Multiplayer;

/// <summary>Per player what the town remembers: changes of the city, Beppe, news of the land and the market of the day.</summary>
internal sealed class TownSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.town";

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected) continue;
            var all = new JsonObject();
            foreach (var state in session.TownStates)
                if (state.Describe(players[i].Id) is { } described) all[state.Key] = described;
            if (all.Count > 0) records.Begin(players[i].Id.Value).String(all.ToJsonString());
        }
    }

    public static void Apply(GameSession session, PlayerId me, JsonObject all)
    {
        foreach (var state in session.TownStates) state.Mirror(me, all[state.Key]?.DeepClone());
    }
}
