using Gde.Core;

namespace Gde.Story;

// Commands: what a player does in the story.

/// <summary>Start the player's next mission; the player has to stand at its start. <see cref="Help"/>: the light help.</summary>
public sealed record StartMission(PlayerId Player, string Step, bool Help = false) : ICommand;

/// <summary>Leave the current step behind after it failed or stuck (<see cref="StorySystem.CanSkip"/>).</summary>
public sealed record SkipStoryStep(PlayerId Player) : ICommand;

/// <summary>Play as the other one of Tammo and Tessa; the story keeps who.</summary>
public sealed record SwitchCharacter(PlayerId Player) : ICommand;

/// <summary>Answer to <see cref="MissionInvited"/>. No answer means no.</summary>
public sealed record JoinMission(PlayerId Player, int Mission, bool Accept) : ICommand;

public sealed record LeaveMission(PlayerId Player) : ICommand;

/// <summary>The action button at a story spot (<see cref="StoryGuide.PressToAct"/>).</summary>
public sealed record StoryAct(PlayerId Player) : ICommand;

/// <summary>The same from a guest, with the host tick its meter showed (<see cref="StoryWorld.PressFor"/>).</summary>
public sealed record StoryActAt(PlayerId Player, long Tick) : ICommand;

/// <summary>The player's presentation played the scene to the end, or the player skipped it (for themselves).</summary>
public sealed record SceneFinished(PlayerId Player, string Scene) : ICommand;

public sealed record ChooseOption(PlayerId Player, int Option) : ICommand;

/// <summary>Whether the player is crouching; a searchlight sees a crouching player slower.</summary>
public sealed record SetCrouching(PlayerId Player, bool Crouching) : ICommand;

/// <summary>Do an optional step now; null goes back to the main line.</summary>
public sealed record PickStoryStep(PlayerId Player, string? Step) : ICommand;

// Events

/// <summary>
/// Something another system saw a player do: "garage:resprayed", "sidejob:bezorger", "landmark" (with a
/// subject and a position), "damage" (amount), "vehicle:wrecked" (fails the mission that names it). Belongs in Gde.Core so other systems can publish it.
/// </summary>
public sealed record StorySignal(PlayerId Player, string Signal, int Amount = 1, string? Subject = null, WorldPos? Where = null) : IEvent;

public sealed record SceneCued(PlayerId Player, string Scene) : IEvent;

public sealed record StoryMessage(PlayerId Player, TextKey From, TextKey Text) : IEvent;

public sealed record StageStarted(PlayerId Player, string Step, int Stage, TextKey? Label, TextKey? Say = null,
    TextKey? Goal = null, TextKey? Pressure = null, TextKey? Outcome = null) : IEvent;

/// <summary>The story put the player somewhere else; whoever drives the player's position has to follow.</summary>
public sealed record StoryCarried(PlayerId Player, WorldPos To) : IEvent;

public sealed record ChoiceMade(PlayerId Player, TextKey Reply) : IEvent;

/// <summary><see cref="Spoiler"/>: the invited player has not reached this mission in their own story.</summary>
public sealed record MissionInvited(PlayerId Player, int Mission, string Step, PlayerId From, bool Spoiler) : IEvent;

/// <summary><see cref="Done"/>: what the story says about the finished step; <see cref="HandBack"/> about the vehicle.</summary>
/// <summary><see cref="Seconds"/> and <see cref="Hurt"/>: the figures of a mission for the result card (0 for other steps).</summary>
public sealed record StepCompleted(PlayerId Player, string Step, long Reward, TextKey? Done = null, TextKey? HandBack = null,
    double Seconds = 0, double Hurt = 0) : IEvent;

public sealed record MissionFailed(PlayerId Player, string Step, TextKey? Reason = null) : IEvent;

/// <summary>A line of the mission itself (not a text message).</summary>
public sealed record StoryNotice(PlayerId Player, TextKey Text) : IEvent;

/// <summary>The story raises the player's wanted level to at least <see cref="Stars"/>; 0 clears it. For the police system.</summary>
public sealed record StoryWanted(PlayerId Player, int Stars) : IEvent;

/// <summary>What a player owns or has, as far as story requirements ask ("owns:bike").</summary>
public interface IStoryFacts
{
    bool Has(PlayerId player, string fact);
}
