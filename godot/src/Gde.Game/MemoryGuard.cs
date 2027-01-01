using System.Globalization;
using System.Runtime.InteropServices;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Asks once, at the start, how much memory there is. Running out of it ends the game without a word (an access
/// violation, #2047), so with little room less is loaded. --memory-mb=n says what is free, to try that on a big computer.
/// A phone has choices of its own (Device.Phone).
/// </summary>
internal static class MemoryGuard
{
    private static readonly Lazy<(long FreeMb, MemoryRoom Room)> Found = new(() =>
    {
        var given = OS.GetCmdlineUserArgs().FirstOrDefault(a => a.StartsWith("--memory-mb=", StringComparison.Ordinal));
        var free = given is not null && long.TryParse(given.AsSpan(12), CultureInfo.InvariantCulture, out var mb) ? mb : CommitFreeMb();
        return (free, Device.Phone ? MemoryRoom.Ample : MemoryRooms.Of(free, OS.GetMemoryInfo()["physical"].AsInt64() >> 20));
    });

    /// <summary>What the game could still take when it started, in MB; 0 when the system does not say.</summary>
    public static long FreeMb => Found.Value.FreeMb;

    public static MemoryRoom Room => Found.Value.Room;

    public static bool Less => Room != MemoryRoom.Ample;

    // what may still be committed: the memory and the page file together, which is what runs out
    private static long CommitFreeMb()
    {
        if (OS.HasFeature("windows"))
        {
            var status = new MemoryStatus { Length = (uint)Marshal.SizeOf<MemoryStatus>() };
            return GlobalMemoryStatusEx(ref status) ? (long)(status.AvailablePageFile >> 20) : 0;
        }
        try
        {
            return OS.HasFeature("linux") ? MemoryRooms.FreeOfMemInfo(File.ReadLines("/proc/meminfo")) : 0;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return 0;
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MemoryStatus
    {
        public uint Length, Load;
        public ulong TotalPhysical, AvailablePhysical, TotalPageFile, AvailablePageFile, TotalVirtual, AvailableVirtual, AvailableExtendedVirtual;
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);
}
