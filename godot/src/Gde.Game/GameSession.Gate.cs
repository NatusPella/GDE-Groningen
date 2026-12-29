using Gde.Core;
using Gde.Game.Craft;

namespace Gde.Game;

/// <summary>Why something could not start: the player is already in something else.</summary>
public sealed record GateRefused(PlayerId Player, TextKey Why) : IEvent;

/// <summary>
/// One lock for everything that takes a player over (game/js/playergate.js): a job, an activity, a flight, the balloon,
/// the pigeon and the tower are never two at once. Per player: what somebody else does never holds you back.
/// </summary>
public sealed partial class GameSession
{
    private void AddPlayerGate() => Simulation.Admits = (command, context) =>
    {
        var taking = command switch
        {
            Gde.Economy.StartJobCommand or Gde.Kade.StartKadeDuty or Gde.Kade.StartSailingJob or Gde.Economy.StartFarmTaskCommand or Gde.Transit.StartLineShift or Gde.Transit.StartHaltShift => "job",
            Gde.Activities.StartActivity => "activity",
            PigeonMode { Start: true } => "pigeon",
            BoardBalloon => "balloon",
            BoardGlider => "glider",
            StartFlightDuty or StartLesson => "flight",
            AtcStart { Start: true } => "tower",
            Gde.Aviation.StartHeliRun => "heli",
            Gde.Story.StartMission => "mission",
            _ => null,
        };
        if (taking is null || Holder(command.Player, taking) is not { } held) return true;
        context.Publish(new GateRefused(command.Player, new TextKey("gate." + held)));
        return false;
    };

    /// <summary>What holds this player, seen from something of kind <paramref name="taking"/> that wants to start; null when free.</summary>
    public string? Holder(PlayerId player, string taking)
    {
        // a mission only keeps a player from work, and not on a step that asks for something to be done
        if (taking == "job" && Story.MissionOf(player) is { Current.Kind: not Gde.Story.StageKind.Signal }) return "mission";
        if (Economy.Jobs.CurrentShift(player) is not null) return "job";
        if (Activities.IsBusy(player)) return "activity";
        if (Craft.School.LessonOf(player) is not null || Craft.Duty.Flying(player)) return "flight";
        if (Heli.Flying(player)) return "heli";
        if (Craft.Balloons.Of(player) is not null) return "balloon";
        if (Craft.Gliders.Of(player) is not null) return "glider";
        if (Craft.Pigeons.Of(player) is not null) return "pigeon";
        return Craft.Atc.Of(player) is not null ? "tower" : null;
    }
}
