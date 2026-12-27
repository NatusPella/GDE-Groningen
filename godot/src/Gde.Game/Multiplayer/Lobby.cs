using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Multiplayer;

/// <summary>Any player of the waiting room starts the game for everybody (ADR 0069).</summary>
public sealed record StartGameCommand(PlayerId Player) : ICommand;

public sealed record GameStarted(PlayerId By) : IEvent;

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

    public void Gather() => Open = true;
    public void Close() => Open = false;

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not StartGameCommand start || !Open || context.Find(start.Player) is not { Connected: true }) return;
        var present = 0;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i].Connected) present++;
        if (present < MinPlayers) return;
        Open = false;
        context.Publish(new GameStarted(start.Player));
    }

    public void Tick(SimContext context) { }

    public void Reset() => Open = false;

    public JsonNode Save() => new JsonObject { ["open"] = Open };

    public void Load(JsonNode data) => Open = data["open"]?.GetValue<bool>() ?? false;
}
