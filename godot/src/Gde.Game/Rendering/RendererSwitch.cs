using Gde.Game.Controls;
using Gde.Launcher;
using Gde.Settings;
using Godot;

namespace Gde.Game.Rendering;

/// <summary>
/// Falls back to OpenGL on a video driver that cannot make the shaders (#2047), see <see cref="RendererFallback"/>.
/// This run starts a second one on OpenGL, waits without drawing until that one has drawn a picture, and stops. Only a
/// computer: a phone has the fall back of the engine. "--renderer-test=1.0.24" plays an old driver.
/// </summary>
public static partial class RendererSwitch
{
    private const int ConfirmFrames = 30;
    // a slow computer loads for a long time before the first frames
    private const ulong PatienceMs = 600_000;

    private static string File_ => ProjectSettings.GlobalizePath("user://" + RendererFallback.FileName);

    private static bool Applies => OS.GetName() is "Windows" or "Linux" && !OS.HasFeature("mobile") && DisplayServer.GetName() != "headless";

    private static bool OpenGl => RenderingServer.GetCurrentRenderingMethod() == "gl_compatibility";

    private static string Driver => string.Join(' ', OS.GetVideoAdapterDriverInfo());

    /// <summary>True when this run is over: another one draws the game. Call before anything heavy is set up.</summary>
    public static bool HandOver(Node main, IReadOnlyDictionary<string, string> args)
    {
        if (!Applies) return false;
        var settings = new SettingsStore(ProjectSettings.GlobalizePath("user://settings.json"));
        var choice = settings.Current.Renderer;
        var state = RendererFallback.Load(File_);
        if (args.ContainsKey(RendererFallback.Trial))
        {
            // never another hand over from here, whatever it draws with: no loop
            if (OpenGl) main.AddChild(new Confirm());
            return false;
        }
        if (OpenGl)
        {
            if (state.OpenGl && choice == RendererChoice.Auto && RendererFallback.DriverChanged(choice, state, Driver)) RendererFallback.Forget(File_);
            return false;
        }
        var test = args.GetValueOrDefault("--renderer-test");
        // measured and scripted runs stay with what they were given
        if (test is null && MouseGrab.Automated) return false;
        var vulkan = RenderingServer.GetCurrentRenderingDriverName() == "vulkan";
        var log = RendererFallback.ReadShared(ProjectSettings.GlobalizePath(ProjectSettings.GetSetting("debug/file_logging/log_path").AsString()));
        var reason = RendererFallback.Decide(choice, test ?? (vulkan ? RenderingServer.GetVideoAdapterApiVersion() : ""),
            RendererFallback.PipelinesFailed(log), state);
        if (reason == RendererSwitchReason.None) return false;
        GD.Print($"renderer: switching to OpenGL ({reason}, Vulkan {RenderingServer.GetVideoAdapterApiVersion()})");
        return Start(settings, reason);
    }

    /// <summary>A pipeline failed while playing: the next start switches, also when this one crashes.</summary>
    public static void NoteFailure()
    {
        if (Applies && !OpenGl) RendererFallback.Save(File_, new RendererState(Driver: Driver, Failed: true));
    }

    /// <summary>The player chose another renderer. OpenGL is written by the run that proves it works.</summary>
    public static void Chosen(RendererChoice choice)
    {
        if (choice != RendererChoice.OpenGl) RendererFallback.Forget(File_);
    }

    private static bool Start(SettingsStore settings, RendererSwitchReason reason)
    {
        // a message box of the system: it needs no working renderer
        if (reason == RendererSwitchReason.Broken && !MouseGrab.Automated) Tell("ui.renderer.switch");
        var arguments = new List<string>();
        if (!OS.HasFeature("template")) arguments.AddRange(["--path", ProjectSettings.GlobalizePath("res://")]);
        arguments.AddRange(RendererFallback.OpenGlArguments);
        // a silent run stays silent
        if (AudioServer.GetDriverName() == "Dummy") arguments.AddRange(["--audio-driver", "Dummy"]);
        arguments.Add("--");
        arguments.AddRange(OS.GetCmdlineUserArgs());
        arguments.Add(RendererFallback.Trial);
        RendererFallback.Forget(File_);
        var child = OS.CreateProcess(OS.GetExecutablePath(), [.. arguments]);
        // without a second run this one goes on as it is
        if (child <= 0) return false;
        DisplayServer.WindowSetMode(DisplayServer.WindowMode.Minimized);
        var started = Time.GetTicksMsec();
        while (OS.IsProcessRunning(child) && !RendererFallback.Load(File_).OpenGl && Time.GetTicksMsec() - started < PatienceMs) OS.DelayMsec(200);
        if (!RendererFallback.Load(File_).OpenGl && !OS.IsProcessRunning(child) && OS.GetProcessExitCode(child) != 0)
        {
            // a chosen OpenGL that does not work is not asked for again
            if (reason == RendererSwitchReason.Chosen) settings.Set(s => s with { Renderer = RendererChoice.Auto });
            GD.PushError($"renderer: OpenGL stopped with code {OS.GetProcessExitCode(child)}");
            if (!MouseGrab.Automated) Tell("ui.renderer.both");
        }
        // stop at once and with code 0: drawing one more frame, or unloading a broken driver, can crash
        OS.Kill(OS.GetProcessId());
        return true;
    }

    private static void Tell(string key) => OS.Alert(Ui.Texts.Load()[new Gde.Core.TextKey(key)], "GDE Groningen");

    // OpenGL has drawn: from now on the engine starts with it by itself
    private sealed partial class Confirm : Node
    {
        private int _frames;

        public override void _Process(double delta)
        {
            if (++_frames < ConfirmFrames) return;
            RendererFallback.Save(File_, new RendererState(OpenGl: true, Driver: Driver));
            GD.Print("renderer: OpenGL works, kept for the next start");
            QueueFree();
        }
    }
}
