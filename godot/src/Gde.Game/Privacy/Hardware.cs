using Gde.Telemetry;
using Godot;
using Microsoft.Win32;

namespace Gde.Game.Privacy;

/// <summary>
/// The coarse facts about the computer or phone that go with the performance report (docs/TELEMETRIE.md): what it is
/// made of, never its name, a serial number or anything of the player.
/// </summary>
internal static class Hardware
{
    private static Task<(string Driver, long? VideoMemory)>? _slow;

    /// <summary>Starts reading what takes long to ask, off the main thread.</summary>
    public static void Start()
    {
        var adapter = RenderingServer.GetVideoAdapterName();
        _slow = Task.Run(() =>
        {
            var info = OS.GetVideoAdapterDriverInfo();
            return (info.Length > 1 ? $"{info[0]} {info[1]}" : "", VideoMemory(adapter));
        });
    }

    public static List<(string Key, object? Value)> Facts()
    {
        var window = DisplayServer.WindowGetSize();
        var screen = DisplayServer.ScreenGetSize();
        var refresh = DisplayServer.ScreenGetRefreshRate();
        var slow = _slow is { IsCompletedSuccessfully: true } read ? read.Result : default;
        var facts = new List<(string, object?)>
        {
            ("gpu", new DeviceText(RenderingServer.GetVideoAdapterName())),
            ("gpu_vendor", new DeviceText(RenderingServer.GetVideoAdapterVendor())),
            ("gpu_driver", new DeviceText(slow.Driver ?? "")),
            ("vram_gb", slow.VideoMemory is { } bytes ? Gigabytes(bytes) : null),
            ("renderer", RenderingServer.GetCurrentRenderingMethod()),
            ("graphics_api", RenderingServer.GetCurrentRenderingDriverName()),
            ("api_version", new DeviceText(RenderingServer.GetVideoAdapterApiVersion())),
            ("cpu", new DeviceText(OS.GetProcessorName())),
            ("cpu_cores", OS.GetProcessorCount()),
            ("ram_gb", Gigabytes(OS.GetMemoryInfo()["physical"].AsInt64())),
            ("os", new DeviceText(OS.GetDistributionName() == OS.GetName() ? OS.GetName() : $"{OS.GetName()} {OS.GetDistributionName()}")),
            ("os_version", new DeviceText(OS.GetVersion())),
            ("window", $"{window.X}x{window.Y}"),
            ("screen", $"{screen.X}x{screen.Y}"),
            ("refresh_hz", refresh > 0 ? (int)Math.Round(refresh) : null),
            ("disk_free", DiskBucket()),
        };
        // the type of phone only ("SM-A536B"), never the name somebody gave it
        if (OS.HasFeature("android") || OS.HasFeature("ios")) facts.Add(("device_model", new DeviceText(OS.GetModelName())));
        return facts;
    }

    private static int? Gigabytes(long bytes) => bytes > 0 ? (int)Math.Round(bytes / (double)(1 << 30)) : null;

    private static string? DiskBucket()
    {
        using var folder = DirAccess.Open("user://");
        if (folder is null) return null;
        return (folder.GetSpaceLeft() / (double)(1 << 30)) switch { < 5 => "under_5gb", < 20 => "5-20gb", < 50 => "20-50gb", < 200 => "50-200gb", _ => "200gb_plus" };
    }

    /// <summary>Godot does not say how much memory a video card has; Windows does, and Linux for some cards.</summary>
    private static long? VideoMemory(string adapter)
    {
        try
        {
            if (OperatingSystem.IsWindows())
            {
                using var cards = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}");
                foreach (var name in cards?.GetSubKeyNames().Where(n => n.All(char.IsAsciiDigit)) ?? [])
                {
                    using var card = cards!.OpenSubKey(name);
                    if (card?.GetValue("DriverDesc") as string == adapter && card.GetValue("HardwareInformation.qwMemorySize") is long size) return size;
                }
            }
            else if (OperatingSystem.IsLinux())
                foreach (var file in Directory.GetDirectories("/sys/class/drm").Select(card => Path.Combine(card, "device", "mem_info_vram_total")))
                    if (File.Exists(file) && long.TryParse(File.ReadAllText(file).Trim(), out var size)) return size;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Security.SecurityException)
        {
        }
        return null;
    }
}
