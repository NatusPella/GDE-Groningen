#if TOOLS
using Gde.Launcher;
using Godot;

namespace Gde.LauncherApp;

/// <summary>
/// For screenshots from the editor build only (the exported launcher does not contain this): a local release server
/// and a screen to open. GDE_LAUNCHER_ORIGIN is the address of the list; GDE_LAUNCHER_DEMO the texts to press (with a
/// plus: to focus); GDE_LAUNCHER_SHOT where the picture goes, after which the launcher closes.
/// </summary>
internal static class Demo
{
    public static (Origin, string, string?) Places(string home, Origin origin, string userData)
    {
        if (System.Environment.GetEnvironmentVariable("GDE_LAUNCHER_ORIGIN") is not { Length: > 0 } address
            || System.Environment.GetEnvironmentVariable("GDE_LAUNCHER_HOME") is not { Length: > 0 }) return (origin, userData, null);
        var list = new Uri(address);
        if (!list.IsLoopback) return (origin, userData, null);
        var local = new Origin(list, url => url.IsLoopback && url.Port == list.Port);
        return (local, Path.Combine(home, "demo-saves"), Path.Combine(home, "demo-profile"));
    }

    /// <summary>Where the launcher thinks it is installed (GDE_LAUNCHER_PROGRAM), to show the button that updates it.</summary>
    public static string Program(string program) =>
        System.Environment.GetEnvironmentVariable("GDE_LAUNCHER_PROGRAM") is { Length: > 0 } set ? set : program;

    public static async void Act(Main screen)
    {
        var shot = System.Environment.GetEnvironmentVariable("GDE_LAUNCHER_SHOT");
        if (shot is not { Length: > 0 }) return;
        async Task Wait(double seconds) => await screen.ToSignal(screen.GetTree().CreateTimer(seconds), SceneTreeTimer.SignalName.Timeout);
        // after the list has come in
        await Wait(2.5);
        // the screen after a crash, of a made-up run: "driver" or "unknown"
        if (System.Environment.GetEnvironmentVariable("GDE_LAUNCHER_CRASH") is { Length: > 0 } crash)
            screen.ShowCrash(new Version(0, 76, 0), new CrashFacts(unchecked((int)0xC0000005), crash == "driver"
                ? "Couldn't create Vulkan compute pipelines (VkResult error -1000012000)."
                : "Godot Engine v4.8\nVulkan 1.4.0 - Forward+ - Using Device #0: Videokaart\nERROR: Proefmelding.\n   at: proef (main.cpp:1)"));
        await Wait(0.5);
        foreach (var step in (System.Environment.GetEnvironmentVariable("GDE_LAUNCHER_DEMO") ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries))
        {
            var focus = step.StartsWith('+');
            var button = Find(screen, LauncherTexts.Get("launcher." + step.TrimStart('+'), "\u0001", "\u0001").Split('\u0001')[0]);
            if (button is null) GD.PrintErr("demo: no button for " + step);
            else if (focus) button.GrabFocus();
            else
            {
                if (button.ToggleMode) button.ButtonPressed = true;
                button.EmitSignal(BaseButton.SignalName.Pressed);
            }
            await Wait(1.5);
        }
        screen.GetViewport().GetTexture().GetImage().SavePng(shot);
        screen.GetTree().Quit();
    }

    private static Button? Find(Node node, string text)
    {
        if (node is Button button && button.IsVisibleInTree() && button.Text.StartsWith(text, StringComparison.Ordinal)) return button;
        // from the back: the bar and a dialog lie over the tabs, and "Spelen" is both a tab and the button
        foreach (var child in Enumerable.Reverse(node.GetChildren()))
            if (Find(child, text) is { } found) return found;
        return null;
    }
}
#endif
