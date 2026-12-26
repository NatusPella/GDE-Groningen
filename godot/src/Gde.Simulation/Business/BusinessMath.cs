using Gde.Core;

namespace Gde.Business;

public static class BusinessMath
{
    /// <summary>A fixed number in [0, 1) from a salt and two values: the same day gives the same luck, without allocations.</summary>
    public static double Unit(string salt, long a, long b = 0)
    {
        var h = 14695981039346656037UL;
        foreach (var c in salt) h = (h ^ c) * 1099511628211UL;
        h = (h ^ (ulong)a) * 1099511628211UL;
        h = (h ^ (ulong)b) * 1099511628211UL;
        h ^= h >> 33;
        h *= 0xFF51AFD7ED558CCDUL;
        h ^= h >> 33;
        return (h >> 11) * (1.0 / (1UL << 53));
    }

    public static long Text(string value) => (long)(Unit(value, 0) * (1UL << 53));

    /// <summary>The soft cap on a day's takings: nearly the full amount when small, never above the cap.</summary>
    public static long Compress(long perDay, int cap) =>
        perDay <= 0 ? perDay : (long)Math.Floor(cap * (1 - Math.Exp(-(double)perDay / cap)) + 0.5);

    /// <summary>Takes what there is, never below zero. Returns what was taken.</summary>
    public static long Charge(this IWallet wallet, PlayerId player, long amount, TextKey reason, SimContext context)
    {
        var taken = Math.Min(Math.Max(0, amount), wallet.Balance(player));
        return wallet.TrySpend(player, taken, reason, context) ? taken : 0;
    }
}
