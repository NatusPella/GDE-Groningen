namespace Gde.Core;

/// <summary>What a player wants. The only way input changes the game, alone or together.</summary>
public interface ICommand
{
    PlayerId Player { get; }
}

/// <summary>What happened in a tick. Systems react to each other through these, not through references.</summary>
public interface IEvent;

public sealed record PlayerJoined(PlayerId Player) : IEvent;

public sealed record PlayerLeft(PlayerId Player) : IEvent;

public enum CrimeKind { Speeding, Collision, Theft, Assault, Burglary }

public sealed record CrimeCommitted(PlayerId Player, CrimeKind Kind, WorldPos Where) : IEvent;

public sealed record MoneyChanged(PlayerId Player, long Delta, TextKey Reason) : IEvent;

public sealed record MoveCommand(PlayerId Player, WorldPos Position, double Heading) : ICommand;
