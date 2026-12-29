namespace Gde.Core;

public readonly record struct PlayerId(int Value);

public readonly record struct EntityId(long Value);

/// <summary>World position in metres, double precision: X east, Y south (the .gdt world frame), Height up.</summary>
public readonly record struct WorldPos(double X, double Y, double Height = 0)
{
    public double DistanceTo(WorldPos other) => Math.Sqrt(Math.Pow(X - other.X, 2) + Math.Pow(Y - other.Y, 2));
}

/// <summary>Key into the Dutch text tables. Player-facing text never appears as a string literal in code.</summary>
public readonly record struct TextKey(string Id);

/// <summary>Seeded, serialisable random numbers (xorshift64*).</summary>
public sealed class DeterministicRandom(ulong seed)
{
    public ulong State { get; set; } = seed == 0 ? 0x9E3779B97F4A7C15 : seed;

    public ulong Next()
    {
        var x = State;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        State = x;
        return x * 0x2545F4914F6CDD1D;
    }

    public double NextDouble() => (Next() >> 11) * (1.0 / (1UL << 53));
    public int Below(int exclusive) => (int)(Next() % (ulong)exclusive);
}
