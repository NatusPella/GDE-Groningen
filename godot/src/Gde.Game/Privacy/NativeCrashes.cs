using Gde.Telemetry;
using Godot;

namespace Gde.Privacy;

/// <summary>
/// Crashes of the engine and other native code, which our own sender cannot see, through the official Sentry SDK for
/// Godot (ADR 0130). Shared by game and launcher. The SDK is only there in a desktop export made after
/// scripts/fetch_sentry.mjs; without it this does nothing. It starts only after a yes and stops when that is taken back.
/// It sends the stack of a crash and no memory dump; errors in our own code go through <see cref="TelemetryClient"/>.
/// </summary>
public static class NativeCrashes
{
    private static bool _running;

    /// <param name="wanted">The player said yes to crash reports, and this program may send.</param>
    /// <param name="session">The random number of this start.</param>
    public static void Set(bool wanted, TelemetryApp app, Guid session)
    {
        if (!Engine.HasSingleton("SentrySDK")) return;
        var sdk = Engine.GetSingleton("SentrySDK");
        if (wanted == _running)
        {
            // what an earlier yes left behind goes with the no
            if (!wanted) Forget();
            return;
        }
        _running = wanted;
        if (!wanted)
        {
            sdk.Call("close");
            Forget();
            return;
        }
        sdk.Call("init", Callable.From<GodotObject>(options =>
        {
            options.Set("dsn", app.Dsn);
            options.Set("release", app.Release);
            options.Set("environment", app.Environment);
            options.Set("send_default_pii", false);
            options.Set("max_breadcrumbs", 0);
            options.Set("auto_session_tracking", false);
            options.Set("attach_log", false);
            options.Set("attach_screenshot", false);
            options.Set("attach_scene_tree", false);
        }));
        // instead of the number the SDK would keep for this computer, and no address to place on a map
        var user = ClassDB.Instantiate("SentryUser").AsGodotObject();
        user.Set("id", session.ToString("N"));
        user.Set("ip_address", "0.0.0.0");
        sdk.Call("set_user", user);
        // the SDK's own description of the device holds an id of this computer, its model and the free space; this
        // takes its place, and the language and time zone go too
        sdk.Call("set_context", "device", new Godot.Collections.Dictionary
        {
            ["arch"] = Engine.GetArchitectureName(),
            ["processor_count"] = OS.GetProcessorCount(),
            ["memory_size"] = OS.GetMemoryInfo()["physical"],
        });
        sdk.Call("set_context", "culture", new Godot.Collections.Dictionary { ["type"] = "default" });
    }

    /// <summary>
    /// Whatever the SDK keeps on disk: a report not yet sent, and the number for this computer in sentry.dat, which it
    /// writes as soon as it is loaded, also without a yes.
    /// </summary>
    private static void Forget()
    {
        var kept = Path.Combine(OS.GetUserDataDir(), "sentry");
        try
        {
            if (Directory.Exists(kept)) Directory.Delete(kept, true);
            File.Delete(kept + ".dat");
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
        }
    }
}
