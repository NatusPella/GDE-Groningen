using Godot;

namespace Gde.Game;

/// <summary>What kind of machine this is, asked in one place so that a phone's choices can be tried on a desktop.</summary>
public static class Device
{
    private static bool? _phone;

    /// <summary>Android (not a headset), or --phone on the command line to measure and check those choices on a desktop.</summary>
    public static bool Phone => _phone ??= OS.HasFeature("mobile") && !OS.HasFeature("quest") || OS.GetCmdlineUserArgs().Contains("--phone");
}
