using System.Text.Json.Nodes;
using Gde.Atlas;
using Gde.Combat;
using Gde.Core;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>Cheat ids: the two actions and the two switches the port has.</summary>
public static class Cheats
{
    public const string Vehicle = "voertuig", Teleport = "teleport", NoPolice = "geenpolitie", Unbreakable = "eeuwig";
}

/// <summary>Argument: the vehicle model for <see cref="Cheats.Vehicle"/>.</summary>
public sealed record CheatCommand(PlayerId Player, string Cheat, string? Argument = null) : ICommand;

public sealed record CheatDone(PlayerId Player, TextKey Text) : IEvent;

/// <summary>
/// Streken (game/js/cheats.js). Each player's own, for themselves only: nothing here changes the world of others.
/// Closed until the story hands them over (step M04), or with --cheats on the command line.
/// </summary>
public sealed class CheatSystem(Func<PlayerId, bool> storyOpen, MapSystem map, VehicleSystem vehicles, VehicleDelivery delivery) : ISystem
{
    public const string UnlockStep = "M04";
    private readonly HashSet<(int Player, string Cheat)> _on = [];
    private readonly List<PlayerId> _wanted = [];

    /// <summary>Open for everyone, for testing.</summary>
    public bool AllOpen { get; set; }

    public string Key => "game.cheats";

    public bool Open(PlayerId player) => AllOpen || storyOpen(player);

    public bool IsOn(PlayerId player, string cheat) => _on.Contains((player.Value, cheat));

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not CheatCommand c || context.Find(c.Player) is not { } player || !Open(c.Player)) return;
        switch (c.Cheat)
        {
            case Cheats.NoPolice or Cheats.Unbreakable:
                var on = !_on.Remove((c.Player.Value, c.Cheat));
                if (on) _on.Add((c.Player.Value, c.Cheat));
                if (on && c.Cheat == Cheats.NoPolice) context.Publish(new StoryWanted(c.Player, 0));
                context.Publish(new CheatDone(c.Player, new TextKey(on ? "cheats.on" : "cheats.off")));
                break;
            case Cheats.Vehicle when c.Argument is { } model:
                context.Publish(new CheatDone(c.Player, new TextKey(delivery.Place(c.Player, model, context) ? "cheats.vehicle" : "cheats.vehicle.none")));
                break;
            case Cheats.Teleport:
                if (map.Waypoint(c.Player) is not { } to) context.Publish(new CheatDone(c.Player, new TextKey("cheats.teleport.none")));
                else
                {
                    vehicles.Eject(c.Player, context);
                    player.Position = to;
                    context.Publish(new Travelled(c.Player, to));
                }
                break;
        }
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case WantedChanged { Stars: > 0 } wanted when IsOn(wanted.Player, Cheats.NoPolice):
                context.Publish(new StoryWanted(wanted.Player, 0));
                break;
            case PlayerHurt hurt when IsOn(hurt.Player, Cheats.Unbreakable):
                context.Publish(new HealPlayer(hurt.Player, hurt.Amount));
                break;
        }
    }

    public JsonNode Save() => new JsonArray([.. _on.Select(o => (JsonNode)new JsonArray(o.Player, o.Cheat))]);

    public void Load(JsonNode data)
    {
        _on.Clear();
        foreach (var row in JsonNode.Parse(data.ToJsonString())!.AsArray()) _on.Add((row![0]!.GetValue<int>(), row[1]!.GetValue<string>()));
    }
}
