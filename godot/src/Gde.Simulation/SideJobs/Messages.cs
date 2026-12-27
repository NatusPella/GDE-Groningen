using Gde.Core;

namespace Gde.SideJobs;

// Commands. Starting, joining and stopping a job stay the economy's (StartJobCommand, AnswerJobCommand, StopJobCommand).

/// <summary>The action button inside a shift: throw, answer (Choice), pull, confirm, fry (Choice 1..5), open the bridge.</summary>
public sealed record SideJobAct(PlayerId Player, int Choice = 0) : ICommand;

/// <summary>One step up or down: weight on the scales, volume at the party.</summary>
public sealed record SideJobAdjust(PlayerId Player, int Direction) : ICommand;

/// <summary>A second player lends a hand.</summary>
public sealed record SideJobHelp(PlayerId Player) : ICommand;

// Events.

/// <summary>A spoken or shown line for everyone in the shift.</summary>
public sealed record SideJobNotice(int Shift, TextKey Text, double Value = 0, TextKey? Of = null) : IEvent;
public sealed record SideJobRefused(PlayerId Player, string Job, TextKey Why) : IEvent;
public sealed record SideJobRoundStarted(int Shift, string Job, int Round) : IEvent;
/// <summary>The game places the job vehicle; Release follows at the end of the shift.</summary>
public sealed record SideJobVehicleRequested(int Shift, PlayerId Driver, string Model, WorldPos Where) : IEvent;
public sealed record SideJobVehicleReleased(int Shift, string Model) : IEvent;
/// <summary>The shift time is up after a round; the system already queued the stop commands.</summary>
public sealed record SideJobShiftDone(int Shift, string Job, int Rounds) : IEvent;
