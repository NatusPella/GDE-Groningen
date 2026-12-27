using Gde.Core;

namespace Gde.Transit;

/// <summary>Get on a train standing near. Destination is a station index of the timetable, -1 to stay until the end.</summary>
public sealed record BoardTrainCommand(PlayerId Player, TrainId Train, int Destination = -1) : ICommand;

/// <summary>Get off: now at a platform, otherwise at the next one.</summary>
public sealed record LeaveTrainCommand(PlayerId Player) : ICommand;

/// <summary>Ready to skip to the next station; the train jumps when everyone aboard is.</summary>
public sealed record SkipRideCommand(PlayerId Player) : ICommand;

/// <summary>Take over a standing train from a cab end and drive it yourself (game/js/traindrive.js).</summary>
public sealed record DriveTrainCommand(PlayerId Player, TrainId Train) : ICommand;

/// <summary>The lever of the driver: 1 power, 0 coast, -1 brake. Holds until the next command.</summary>
public sealed record ThrottleCommand(PlayerId Player, int Lever) : ICommand;

public sealed record BoardBusCommand(PlayerId Player, BusId Bus) : ICommand;

/// <summary>Get off the bus: now at a stop, otherwise at the next one.</summary>
public sealed record LeaveBusCommand(PlayerId Player) : ICommand;

public sealed record TrainTaken(PlayerId Player, TrainId Train) : IEvent;
public sealed record TrainBoarded(PlayerId Player, TrainId Train) : IEvent;
public sealed record TrainAlighted(PlayerId Player, int Station) : IEvent;
/// <summary>The conductor's round through a train another player drives.</summary>
public sealed record CheckTicketsCommand(PlayerId Player) : ICommand;

/// <summary>What a player is on the train of another: conductor or passenger.</summary>
public sealed record TrainRole(PlayerId Player, bool Conductor) : IEvent;

/// <summary>A train driven by hand is held for a red signal: the block ahead is taken.</summary>
public sealed record SignalHeld(PlayerId Player) : IEvent;

public sealed record TrainArrived(TrainId Train, int Station) : IEvent;
public sealed record TrainDeparted(TrainId Train, int Station) : IEvent;
public sealed record BusBoarded(PlayerId Player, BusId Bus) : IEvent;
public sealed record BusAlighted(PlayerId Player, BusId Bus) : IEvent;
public sealed record TransitRefused(PlayerId Player, TextKey Reason) : IEvent;
public sealed record CrossingChanged(int Crossing, bool Warning) : IEvent;
