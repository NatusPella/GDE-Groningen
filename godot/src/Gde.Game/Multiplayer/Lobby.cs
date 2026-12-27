using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Multiplayer;

/// <summary>Any player of the waiting room starts the game for everybody (ADR 0069).</summary>
public sealed record StartGameCommand(PlayerId Player) : ICommand;

public sealed record GameStarted(PlayerId By) : IEvent;

/// <summary>Tammo or Tessa in the waiting room; each of them belongs to at most one player (multiplayerfigure.js).</summary>
public sealed record ChooseFigureCommand(PlayerId Player, bool Tessa) : ICommand;

public sealed record FigureRefused(PlayerId Player, PlayerId Holder, bool Tessa) : IEvent;

/// <summary>
/// The waiting room (game/js/playerstatus.js): while it is open nobody walks and the opening waits, so everybody sees
/// it together. Opening it is part of hosting, done by who opens the session; starting is for every player, with at
/// least <see cref="MinPlayers"/> present.
/// </summary>
public sealed class LobbySystem : ISystem
{
    public const int MinPlayers = 2;

    public string Key => "multiplayer.lobby";
    public bool Open { get; private set; }

    private readonly Dictionary<PlayerId, bool> _figures = [];

    /// <summary>Makes the story treat this player as Tessa or as Tammo.</summary>
    public Action<PlayerId, bool>? Figure { get; set; }

    /// <summary>What this player picked: true is Tessa, null nothing yet (their own look).</summary>
    public bool? FigureOf(PlayerId player) => _figures.TryGetValue(player, out var tessa) ? tessa : null;

    public void Gather() => Open = true;
    public void Close() => Open = false;

    public void Handle(ICommand command, SimContext context)
    {
        if (command is ChooseFigureCommand choose && Open && context.Find(choose.Player) is { Connected: true })
        {
            foreach (var (other, tessa) in _figures)
                if (other != choose.Player && tessa == choose.Tessa && context.Find(other) is { Connected: true })
                {
                    context.Publish(new FigureRefused(choose.Player, other, tessa));
                    return;
                }
            _figures[choose.Player] = choose.Tessa;
            Figure?.Invoke(choose.Player, choose.Tessa);
            return;
        }
        if (command is not StartGameCommand start || !Open || context.Find(start.Player) is not { Connected: true }) return;
        var present = 0;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i].Connected) present++;
        if (present < MinPlayers) return;
        Open = false;
        context.Publish(new GameStarted(start.Player));
    }

    public void Tick(SimContext context) { }

    public void Reset()
    {
        Open = false;
        _figures.Clear();
    }

    public JsonNode Save()
    {
        var figures = new JsonArray();
        foreach (var (player, tessa) in _figures) figures.Add(new JsonArray(player.Value, tessa));
        return new JsonObject { ["open"] = Open, ["figures"] = figures };
    }

    public void Load(JsonNode data)
    {
        Open = data["open"]?.GetValue<bool>() ?? false;
        _figures.Clear();
        if (data["figures"] is JsonArray figures)
            foreach (var row in figures)
                _figures[new PlayerId(row![0]!.GetValue<int>())] = row[1]!.GetValue<bool>();
    }
}
