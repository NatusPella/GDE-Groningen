namespace Gde.World;

/// <summary>How much memory there is for the game on this computer (#2035, #2047).</summary>
public enum MemoryRoom
{
    /// <summary>Everything as the graphics level says.</summary>
    Ample,
    /// <summary>Less is loaded ahead and less is made behind the loading screen.</summary>
    Tight,
    /// <summary>As Tight, and the player is told: even that may not fit.</summary>
    Scarce,
}

public static class MemoryRooms
{
    // measured on a computer with 16 GB (Windows, Hoog, 1080p): the game commits some 5 GB, with less room some 4 GB
    public const long TightBelowMb = 6500, ScarceBelowMb = 4500, SmallComputerMb = 7000;

    /// <summary>
    /// From what the game can still commit as it starts (0 when the system does not say) and the memory of the computer.
    /// </summary>
    public static MemoryRoom Of(long commitFreeMb, long physicalMb)
    {
        if (commitFreeMb > 0 && commitFreeMb < ScarceBelowMb) return MemoryRoom.Scarce;
        var small = physicalMb > 0 && physicalMb < SmallComputerMb;
        return small || commitFreeMb > 0 && commitFreeMb < TightBelowMb ? MemoryRoom.Tight : MemoryRoom.Ample;
    }

    /// <summary>MemAvailable and SwapFree of /proc/meminfo together, in MB; 0 without them.</summary>
    public static long FreeOfMemInfo(IEnumerable<string> lines)
    {
        long available = 0, swap = 0;
        foreach (var line in lines)
        {
            var parts = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length < 2 || !long.TryParse(parts[1], out var kb)) continue;
            if (parts[0] == "MemAvailable:") available = kb;
            else if (parts[0] == "SwapFree:") swap = kb;
        }
        return available == 0 ? 0 : (available + swap) / 1024;
    }
}
