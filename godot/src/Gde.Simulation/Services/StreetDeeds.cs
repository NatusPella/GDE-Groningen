using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Services;

/// <summary>Help the figure of a street scene (issue 1681).</summary>
public sealed record StreetHelp(PlayerId Player) : ICommand;

public sealed record StreetHelped(PlayerId Player, int Scene, int Figure, TextKey Answer) : IEvent;

/// <summary>Days later somebody calls after the player about it.</summary>
public sealed record StreetEcho(PlayerId Player, TextKey Text) : IEvent;

/// <summary>The scenes with something to do (game/js/streetaction.js); the figure to help is the first role of the scene.</summary>
public static class StreetDeeds
{
    public const double Reach = 2.6;
    public const int MaxOpen = 6, FirstDay = 1, LastDay = 3, Lines = 2;

    private static readonly Dictionary<string, string?> Deeds = new()
    {
        ["lekkeband"] = null, ["portemonnee"] = "vismarktkat", ["toeristen"] = "trouwfoto", ["hond"] = "picknickgans",
        ["muzikant"] = null, ["parkeerruzie"] = "snackbaroverlast",
    };

    public static IEnumerable<string> Kinds => Deeds.Keys;

    /// <summary>The side story a follow-up of this kind may point to.</summary>
    public static string? SideStory(string kind) => Deeds.GetValueOrDefault(kind);

    public static TextKey Label(string kind) => new($"services.deed.{kind}.label");

    /// <summary>The scene whose figure can be helped from here, or 0. Works for a guest, who has the mirrored scenes.</summary>
    public static (int Scene, string Kind) Near(StreetSceneSystem streets, WorldPos at, Func<int, bool> helped)
    {
        var best = Reach;
        var found = (Scene: 0, Kind: "");
        foreach (var scene in streets.Scenes)
        {
            if (!Deeds.ContainsKey(scene.Kind.Id) || helped(scene.Scene)) continue;
            var figures = streets.Figures(scene.Scene);
            if (figures.Length == 0 || figures[0].Where.DistanceTo(at) is var d && d > best) continue;
            (best, found) = (d, (scene.Scene, scene.Kind.Id));
        }
        return found;
    }
}

public sealed partial class StreetSceneSystem
{
    private struct Echo
    {
        public string Kind;
        public int From, Until;
    }

    private sealed class Deeds
    {
        public List<Echo> Open = [];
        public Dictionary<string, int> Done = [];
    }

    private readonly Dictionary<int, Deeds> _deeds = [];
    private readonly HashSet<int> _helped = [];

    /// <summary>Whether a player already finished a side story, so no tip for it is shouted.</summary>
    public Func<PlayerId, string, bool>? SideDone { get; set; }

    public bool Helped(int scene) => _helped.Contains(scene);

    /// <summary>
    /// What the street still had to say in an old game (straatVervolg). Its days are of another calendar: it comes
    /// from tomorrow on.
    /// </summary>
    public void ImportEchoes(PlayerId player, IEnumerable<string?> kinds)
    {
        if (_deeds.TryGetValue(player.Value, out var old) && old.Open.Count > 0) return;
        foreach (var kind in kinds)
        {
            if (kind is null || !StreetDeeds.Kinds.Contains(kind)) continue;
            if (!_deeds.TryGetValue(player.Value, out var deeds)) _deeds[player.Value] = deeds = new();
            if (deeds.Open.Count < StreetDeeds.MaxOpen && deeds.Open.All(e => e.Kind != kind))
                deeds.Open.Add(new Echo { Kind = kind, From = surroundings.Day + StreetDeeds.FirstDay, Until = surroundings.Day + StreetDeeds.LastDay });
        }
    }

    public void Handle(ICommand command, SimContext context)
    {
        // apart: the closure below would otherwise be made for every command of the game
        if (command is StreetHelp help) Help(help, context);
    }

    private void Help(StreetHelp help, SimContext context)
    {
        if (context.Find(help.Player) is not { } player) return;
        var (scene, kind) = StreetDeeds.Near(this, player.Position, _helped.Contains);
        if (scene == 0) return;
        _helped.Add(scene);
        context.Publish(new StreetHelped(player.Id, scene, 0, new TextKey($"services.deed.{kind}.answer.{1 + context.Random.Below(StreetDeeds.Lines)}")));
        if (!_deeds.TryGetValue(player.Id.Value, out var deeds)) _deeds[player.Id.Value] = deeds = new();
        var day = surroundings.Day;
        // your name grows once a day for each kind of help
        if (deeds.Done.GetValueOrDefault(kind) != day) context.Publish(new ReputationDeed(player.Id, 1));
        deeds.Done[kind] = day;
        var from = day + StreetDeeds.FirstDay + context.Random.Below(StreetDeeds.LastDay - StreetDeeds.FirstDay + 1);
        deeds.Open.RemoveAll(e => e.Kind == kind);
        deeds.Open.Add(new Echo { Kind = kind, From = from, Until = from + 2 });
        if (deeds.Open.Count > StreetDeeds.MaxOpen) deeds.Open.RemoveAt(0);
    }

    // one call at a time, out in the street
    private void CallBack(Player player, SimContext context)
    {
        if (!_deeds.TryGetValue(player.Id.Value, out var deeds) || deeds.Open.Count == 0) return;
        var day = surroundings.Day;
        deeds.Open.RemoveAll(e => day > e.Until);
        if (surroundings.Busy(player.Id) || surroundings.Indoors(player.Id) || surroundings.Speed(player.Id) > MaxPlayerSpeed) return;
        for (var i = 0; i < deeds.Open.Count; i++)
        {
            var echo = deeds.Open[i];
            if (day < echo.From) continue;
            var side = StreetDeeds.SideStory(echo.Kind);
            var tip = side is not null && SideDone?.Invoke(player.Id, side) != true;
            var line = context.Random.Below(StreetDeeds.Lines + (tip ? 1 : 0));
            context.Publish(new StreetEcho(player.Id, new TextKey(line == StreetDeeds.Lines
                ? $"services.deed.{echo.Kind}.tip" : $"services.deed.{echo.Kind}.echo.{line + 1}")));
            deeds.Open.RemoveAt(i);
            return;
        }
    }

    public JsonNode? Save()
    {
        var all = new JsonObject();
        foreach (var (player, deeds) in _deeds)
            all[player.ToString()] = new JsonObject
            {
                ["open"] = new JsonArray([.. deeds.Open.Select(e => (JsonNode)new JsonArray(e.Kind, e.From, e.Until))]),
                ["done"] = new JsonObject(deeds.Done.Select(d => KeyValuePair.Create(d.Key, (JsonNode?)d.Value))),
            };
        return all.Count == 0 ? null : all;
    }

    public void Load(JsonNode data)
    {
        _deeds.Clear();
        foreach (var (player, node) in data as JsonObject ?? [])
        {
            if (!int.TryParse(player, out var id) || node is null) continue;
            var deeds = _deeds[id] = new();
            foreach (var row in node["open"].Items())
                if (StreetDeeds.Kinds.Contains(row.At(0).Text()))
                    deeds.Open.Add(new Echo { Kind = row.At(0).Text(), From = row.At(1).Int(), Until = row.At(2).Int() });
            foreach (var (kind, day) in node["done"] as JsonObject ?? []) deeds.Done[kind] = day.Int();
        }
    }
}
