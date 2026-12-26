namespace Gde.Core;

/// <summary>Money per player. Implemented by the economy system; others depend on this only.</summary>
public interface IWallet
{
    long Balance(PlayerId player);
    void Earn(PlayerId player, long amount, TextKey reason, SimContext context);
    bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context);
}
