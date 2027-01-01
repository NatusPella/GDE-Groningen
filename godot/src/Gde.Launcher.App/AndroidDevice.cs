using Gde.Launcher;
using Godot;

namespace Gde.LauncherApp;

/// <summary>
/// What the launcher asks of Android (ADR 0131). Installing and removing only open the screen of Android, on which
/// the player decides.
/// </summary>
internal static class AndroidDevice
{
    private static GodotObject Activity => (GodotObject)Engine.GetSingleton("AndroidRuntime").Call("getActivity");

    private static GodotObject Launcher(GodotObject activity) =>
        (GodotObject)((GodotObject)activity.Call("getPackageManager")).Call("getLaunchIntentForPackage", Phone.Game);

    /// <summary>The installed game, or null. Without a launch intent it is not there.</summary>
    public static Version? Installed()
    {
        var activity = Activity;
        if (Launcher(activity) is null) return null;
        var info = (GodotObject)((GodotObject)activity.Call("getPackageManager")).Call("getPackageInfo", Phone.Game, 0);
        // an unknown number is older than everything, so that it is replaced, not updated
        return ReleaseList.Parse(info.Get("versionName").AsString()) ?? new Version(0, 0, 0);
    }

    public static bool Install(string apk) => OS.ShellOpen(apk) == Error.Ok;

    public static void Uninstall()
    {
        var uri = JavaClassWrapper.Wrap("android.net.Uri").Call("parse", "package:" + Phone.Game);
        var intent = (GodotObject)JavaClassWrapper.Wrap("android.content.Intent").Call("Intent", "android.intent.action.DELETE");
        intent.Call("setData", uri);
        Activity.Call("startActivity", intent);
    }

    public static void Open()
    {
        var activity = Activity;
        if (Launcher(activity) is { } intent) activity.Call("startActivity", intent);
    }
}
