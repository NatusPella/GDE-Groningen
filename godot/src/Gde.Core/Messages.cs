namespace Gde.Core;

/// <summary>What a player wants. The only way input changes the game, alone or together.</summary>
public interface ICommand
{
    PlayerId Player { get; }
}

/// <summary>What happened in a tick. Systems react to each other through these, not through references.</summary>
public interface IEvent;

public sealed record PlayerJoined(PlayerId Player) : IEvent;

/// <summary>A line in plain words for one player, shown with the other notices.</summary>
public sealed record Told(PlayerId Player, string Line) : IEvent;

public sealed record PlayerLeft(PlayerId Player) : IEvent;

public enum CrimeKind { Speeding, Collision, Theft, Assault, Burglary }

public sealed record CrimeCommitted(PlayerId Player, CrimeKind Kind, WorldPos Where) : IEvent;

public sealed record MoneyChanged(PlayerId Player, long Delta, TextKey Reason) : IEvent;

public sealed record MoveCommand(PlayerId Player, WorldPos Position, double Heading) : ICommand;

/// <summary>Published by the police; 0 stars means nobody is looking any more.</summary>
public sealed record WantedChanged(PlayerId Player, int Stars, int Previous = 0) : IEvent;

/// <summary>Arrest done and the fine already paid; whoever handles respawning takes the player to a station.</summary>
public sealed record PlayerArrested(PlayerId Player, int Stars, long Fine = 0, WorldPos Where = default) : IEvent;

/// <summary>Knocked out. By a fellow player it costs nothing and the police keep looking (constitution 6a).</summary>
public sealed record PlayerDowned(PlayerId Player, int Stars, bool ByPlayer) : IEvent;

/// <summary>A night went by: the shared game day of the books, the rents and the daily limits.</summary>
public sealed record NightPassed(int Night) : IEvent;

/// <summary>Something that moves a player's name: help given or harm done.</summary>
public sealed record ReputationDeed(PlayerId Player, double Delta) : IEvent;
