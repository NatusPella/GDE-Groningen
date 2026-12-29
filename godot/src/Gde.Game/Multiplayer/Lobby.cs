using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Multiplayer;

/// <summary>Any player of the waiting room starts the game for everybody (ADR 0069).</summary>
public sealed record StartGameCommand(PlayerId Player) : ICommand;

public sealed record GameStarted(PlayerId By) : IEvent;

/// <summary>Tammo or Tessa in the waiting room; each of them belongs to at most one player (multiplayerfigure.js).</summary>
public sealed record ChooseFigureCommand(PlayerId Player, bool Tessa) : ICommand;

public sealed record FigureRefused(PlayerId Player, PlayerId Holder, bool Tessa) : IEvent;

/// <summary>"I am ready", or not after all (multiplayerprelobby.js).</summary>
public sealed record ReadyCommand(PlayerId Player, bool Ready) : ICommand;

/// <summary>The world of this player stands, so the shared opening need not wait for them (multiplayerloadsync.js).</summary>
public sealed record LoadedCommand(PlayerId Player) : ICommand;

/// <summary>
/// The waiting room (game/js/playerstatus.js): while it is open nobody walks and the opening waits, so everybody sees
/// it together. Opening it is part of hosting, done by who opens the session; starting is for every player, with at
/// least <see cref="MinPlayers"/> present.
/// </summary>
public sealed class LobbySystem : ISystem
{
    public const int MinPlayers = 2;

    /// <summary>The longest the shared start waits for somebody who is still loading.</summary>
    public const double LoadWaitSeconds = 25;

    private readonly HashSet<PlayerId> _ready = [], _loaded = [];
    private PlayerId? _starter;
    private long _deadline;

    /// <summary>Everybody is ready and somebody pressed start; we are waiting for the last worlds.</summary>
    public bool Starting => _starter is not null;

    public bool IsReady(PlayerId player) => _ready.Contains(player);
    public bool IsLoaded(PlayerId player) => _loaded.Contains(player);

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
        switch (command)
        {
            case LoadedCommand done:
                _loaded.Add(done.Player);
                return;
            case ReadyCommand ready when Open && _starter is null && context.Find(ready.Player) is { Connected: true }:
                if (ready.Ready) _ready.Add(ready.Player);
                else _ready.Remove(ready.Player);
                return;
            case StartGameCommand start when Open && _starter is null && context.Find(start.Player) is { Connected: true }:
                var present = 0;
                for (var i = 0; i < context.Players.Count; i++)
                    if (context.Players[i].Connected) present++;
                // alone there is nothing to start, and pressing it then says nothing about being ready
                if (present < MinPlayers) return;
                // pressing start is being ready; the others have to say so themselves
                _ready.Add(start.Player);
                for (var i = 0; i < context.Players.Count; i++)
                    if (context.Players[i].Connected && !_ready.Contains(context.Players[i].Id)) return;
                _starter = start.Player;
                _deadline = context.Tick + (long)(LoadWaitSeconds / Simulation.TickSeconds);
                return;
        }
    }

    public void Tick(SimContext context)
    {
        if (!Open || _starter is not { } starter) return;
        if (context.Tick < _deadline)
            for (var i = 0; i < context.Players.Count; i++)
                if (context.Players[i].Connected && !_loaded.Contains(context.Players[i].Id)) return;
        (Open, _starter) = (false, null);
        context.Publish(new GameStarted(starter));
    }

    public void Reset()
    {
        Open = false;
        _starter = null;
        _figures.Clear();
        _ready.Clear();
        _loaded.Clear();
    }

    public JsonNode Save()
    {
        var figures = new JsonArray();
        foreach (var (player, tessa) in _figures) figures.Add(new JsonArray(player.Value, tessa));
        return new JsonObject
        {
            ["open"] = Open, ["figures"] = figures, ["starter"] = _starter?.Value ?? 0, ["deadline"] = _deadline,
            ["ready"] = new JsonArray([.. _ready.Select(p => (JsonNode)p.Value)]), ["loaded"] = new JsonArray([.. _loaded.Select(p => (JsonNode)p.Value)]),
        };
    }

    public void Load(JsonNode data)
    {
        Open = data["open"]?.GetValue<bool>() ?? false;
        _figures.Clear();
        _starter = data["starter"]?.GetValue<int>() is > 0 and var starter ? new PlayerId(starter) : null;
        _deadline = data["deadline"]?.GetValue<long>() ?? 0;
        foreach (var (set, name) in ((HashSet<PlayerId>, string)[])[(_ready, "ready"), (_loaded, "loaded")])
        {
            set.Clear();
            if (data[name] is JsonArray ids)
                foreach (var id in ids) set.Add(new PlayerId(id!.GetValue<int>()));
        }
        if (data["figures"] is JsonArray figures)
            foreach (var row in figures)
                _figures[new PlayerId(row![0]!.GetValue<int>())] = row[1]!.GetValue<bool>();
    }
}
