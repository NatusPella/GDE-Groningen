using System.Text.Json;
using Gde.Core;
using Gde.Game.Privacy;
using Gde.Game.Ui;
using Gde.Launcher;
using Gde.Net;
using Godot;

namespace Gde.Game.Release;

/// <summary>
/// The update notice and the start count in the running game, with their switches. Only an exported program sends
/// anything; its version comes from the VERSION file that scripts/package.sh writes (<see cref="ReleaseVersion"/>).
/// </summary>
public partial class ReleaseNode : Node
{
    private const double CountAfter = 7, TellAfter = 120;
    private static ReleaseSession? _session;
    private static ReleaseChoices? _choices;
    private static double _played;

    private readonly Texts _texts = null!;
    private readonly Action<string> _say = null!;

    public ReleaseNode() => throw new NotSupportedException();

    public ReleaseNode(Texts texts, Action<string> say) => (_texts, _say) = (texts, say);

    private static string File => ProjectSettings.GlobalizePath("user://release.json");

    private static ReleaseChoices Choices => _choices ??= Read();

    private static ReleaseSession Session
    {
        get
        {
            if (_session is not null) return _session;
            var version = ReleaseVersion.Read(GamePaths.Root);
            var testRun = DisplayServer.GetName() == "headless"
                || OS.GetCmdlineUserArgs().Any(a => a.StartsWith("--shots") || a.StartsWith("--bench") || a.StartsWith("--demo"));
            var platform = OS.GetName() switch { "Windows" => "windows", "macOS" => "mac", "Linux" => "linux", "Android" => "android", _ => "" };
            var active = ReleaseNotice.Active(OS.HasFeature("template") && GamePaths.Packaged, testRun, version) && platform != "";
            return _session = new ReleaseSession(active ? new HttpReleaseSource() : null, version, platform);
        }
    }

    /// <summary>The file was replaced by an import.</summary>
    public static void Reload() => _choices = null;

    /// <summary>The refusals of the JavaScript game, from an imported export.</summary>
    public static void TakeOver(IReadOnlyDictionary<string, string> localStorage) =>
        Store(Gde.Settings.JsSettings.Release(Choices, localStorage));

    public override void _Process(double delta)
    {
        if (!Session.Active) return;
        _played += delta;
        if (_played < CountAfter) return;
        // one anonymous count per start of the downloaded app, on every platform (4c)
        Session.Count(Choices);
        if (Session.Update(Choices) is not { } update || _played < TellAfter || Choices.SeenVersion == update.Version) return;
        Store(Choices with { SeenVersion = update.Version });
        _say(string.Format(_texts[new TextKey("release.available")], update.Version));
    }

    /// <summary>The privacy switches, and the download when there is a newer version.</summary>
    public Control Settings()
    {
        var page = UiTheme.Column(10);
        page.AddChild(UiTheme.Label(_texts[new TextKey("release.privacy")], UiTheme.ButtonSize, true, UiTheme.Green));
        Switch(page, "release.check", Choices.CheckForUpdate, on => Store(Choices with { CheckForUpdate = on }));
<<<<<<< HEAD
        if (!OS.HasFeature("android")) Switch(page, "release.count", Choices.CountStart, on => Store(Choices with { CountStart = on }));
        var consent = GameTelemetry.Client.Consent ?? new();
        Switch(page, "telemetry.crashes", consent.Crashes, on => GameTelemetry.Client.Answer((GameTelemetry.Client.Consent ?? new()) with { Crashes = on }));
        Switch(page, "telemetry.statistics", consent.Statistics, on => GameTelemetry.Client.Answer((GameTelemetry.Client.Consent ?? new()) with { Statistics = on }));
||||||| 9862c6b93
        if (!OS.HasFeature("android")) Switch(page, "release.count", Choices.CountStart, on => Store(Choices with { CountStart = on }));
=======
        Switch(page, "release.count", Choices.CountStart, on => Store(Choices with { CountStart = on }));
>>>>>>> origin/main
        if (Session.Update(Choices) is not { } update) return page;
        page.AddChild(UiTheme.Label(string.Format(_texts[new TextKey("release.newer")], update.Version)));
        if (OS.HasFeature("android") && update.Link.EndsWith(".apk", StringComparison.Ordinal)) InstallButton(page, new Uri(update.Link));
        else page.AddChild(UiTheme.Button(_texts[new TextKey("release.download")], () => OS.ShellOpen(update.Link), true));
        return page;
    }

    /// <summary>What the button for a newer version does; null without one. The title screen asks this often, so
    /// nothing is made until it is pressed.</summary>
    public Action? Download()
    {
        if (Session.Update(Choices) is not { } update) return null;
        if (!OS.HasFeature("android") || !update.Link.EndsWith(".apk", StringComparison.Ordinal)) return () => OS.ShellOpen(update.Link);
        return () =>
        {
            // the unseen button carries the download, and is freed with this node
            var holder = new HBoxContainer { Visible = false };
            AddChild(holder);
            InstallButton(holder, new Uri(update.Link));
            holder.GetChild<Button>(0).EmitSignal(BaseButton.SignalName.Pressed);
        };
    }

    // fetches the APK after the tap and hands it to the installer of Android, which asks the player (ADR 0115)
    private void InstallButton(Container page, Uri apk)
    {
        Button button = null!;
        button = UiTheme.Button(_texts[new TextKey("release.install")], async () =>
        {
            button.Disabled = true;
            button.Text = _texts[new TextKey("release.downloading")];
            var folder = ProjectSettings.GlobalizePath("user://");
            try
            {
                using var downloads = new Downloads(Origin.GitHub);
                var path = await Task.Run(() => ApkUpdate.Fetch(downloads, apk, folder));
                var opened = OS.ShellOpen(path);
                if (opened != Error.Ok) throw new LauncherException("start");
                if (IsInstanceValid(button)) button.Text = _texts[new TextKey("release.install")];
            }
            catch (Exception e) when (e is LauncherException or IOException or UnauthorizedAccessException)
            {
                GD.PushError(e.ToString());
                if (IsInstanceValid(button)) button.Text = _texts[new TextKey("release.install.failed")];
            }
            if (IsInstanceValid(button)) button.Disabled = false;
        }, true);
        page.AddChild(button);
    }

    private void Switch(Container page, string key, bool on, Action<bool> set)
    {
        var box = new CheckButton { Text = _texts[new TextKey(key)], ButtonPressed = on };
        box.Toggled += pressed => set(pressed);
        page.AddChild(box);
    }

    private static ReleaseChoices Read()
    {
        try
        {
            if (System.IO.File.Exists(File) && JsonSerializer.Deserialize<ReleaseChoices>(System.IO.File.ReadAllText(File)) is { } read)
                return read with { SeenVersion = read.SeenVersion ?? "" };
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
        {
        }
        return new ReleaseChoices();
    }

    private static void Store(ReleaseChoices choices)
    {
        _choices = choices;
        choices.Save(File);
    }
}
