namespace Gde.Core;

/// <summary>Money per player. Implemented by the economy system; others depend on this only.</summary>
public interface IWallet
{
    long Balance(PlayerId player);
    void Earn(PlayerId player, long amount, TextKey reason, SimContext context);
    bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context);
}

/// <summary>Read-only time, for systems and presentation. Implemented by the clock system.</summary>
public interface IClock
{
    /// <summary>Calendar day; the story may hold it.</summary>
    int Day { get; }
    double Hour { get; }
    /// <summary>Real seconds since midnight, 0 to 1440: what moving traffic runs on.</summary>
    double DaySeconds { get; }
    /// <summary>Nights gone by since the game began; unlike <see cref="Day"/> never held.</summary>
    int Nights => Day - 1;
}
