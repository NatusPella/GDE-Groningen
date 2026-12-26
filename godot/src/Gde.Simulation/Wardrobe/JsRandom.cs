namespace Gde.Wardrobe;

/// <summary>
/// The hash and generator of the JavaScript game (mulberry32 over an FNV-like hash). Shop stock and NPC clothes are derived from
/// text seeds, not from the simulation's random state, so every client and the old game agree.
/// </summary>
public struct JsRandom
{
    private uint _a;

    public JsRandom(string seed) => _a = Hash(seed);

    public static uint Hash(string text)
    {
        var h = 2166136261u;
        foreach (var c in text) h = unchecked((h ^ c) * 16777619u);
        h ^= h >> 15;
        h = unchecked(h * 2246822507u);
        h ^= h >> 13;
        h = unchecked(h * 3266489909u);
        h ^= h >> 16;
        return h;
    }

    public double Next()
    {
        unchecked
        {
            _a += 0x6d2b79f5u;
            var t = _a;
            t = (t ^ (t >> 15)) * (t | 1u);
            t ^= t + (t ^ (t >> 7)) * (t | 61u);
            return (t ^ (t >> 14)) / 4294967296.0;
        }
    }

    public int Below(int count) => (int)Math.Floor(Next() * count);

    public T Weighted<T>(IReadOnlyList<T> list, Func<T, double> weight)
    {
        double total = 0;
        foreach (var e in list) total += weight(e);
        var x = Next() * total;
        foreach (var e in list)
        {
            x -= weight(e);
            if (x < 0) return e;
        }
        return list[^1];
    }

    public string Weighted((string Id, double Weight)[] list) => Weighted<(string Id, double Weight)>(list, e => e.Weight).Id;
}
