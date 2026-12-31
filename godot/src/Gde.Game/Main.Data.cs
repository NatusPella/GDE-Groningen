using System.IO.Compression;
using System.Text.Json;
using Gde.Game.Mobile;
using Gde.Launcher;
using Godot;

namespace Gde.Game;

/// <summary>The data that does not come with the program: found, or fetched on the data screen (ADR 0125).</summary>
public partial class Main
{
    private const string BaseZip = "res://apk/base.zip";

    /// <summary>False when the data is not there yet; the screen for that is then up.</summary>
    private bool GameData(IReadOnlyDictionary<string, string> args)
    {
        if (OS.HasFeature("android")) return PhoneData();
        if (args.TryGetValue("--data-screen", out var home) && !OS.HasFeature("template")) return TryDataScreen(home, args);
        var root = GamePaths.Root;
        // the repository, a given world or a run without a window: a missing world is an error there, not a question
        if (!GamePaths.Packaged || args.ContainsKey("--data") || DisplayServer.GetName() == "headless") return true;
        var data = GamePaths.Data();
        if (DataInstall.Missing(Path.GetDirectoryName(data)!, root, audio: false).Count == 0)
        {
            GamePaths.DropOldData();
            return true;
        }
        Show(GamePaths.DataHome, root, audio: false);
        return false;
    }

    private bool PhoneData()
    {
        try
        {
            Directory.CreateDirectory(GamePaths.Root);
            using var zip = GodotFileStream.Open(BaseZip);
            DataInstall.UnpackBase(zip, GamePaths.Root, ProjectSettings.GetSetting("application/config/version").AsString());
        }
        catch (Exception e)
        {
            GD.PushError(e.ToString());
            OS.Alert(PackedText("mobile.data.broken"), "GDE Groningen");
            GetTree().Quit(1);
            return false;
        }
        if (DataInstall.Missing(GamePaths.Root).Count == 0) return true;
        if (OS.HasFeature("quest")) VrMissingData();
        else Show(GamePaths.Root, GamePaths.Root, audio: true);
        return false;
    }

    private void Show(string root, string program, bool audio, Uri? release = null, Origin? origin = null)
    {
        var version = ProjectSettings.GetSetting("application/config/version").AsString();
        AddChild(new DataScreen(Ui.Texts.Load(), root, program, audio, release ?? DataDownload.Release(version), origin ?? Origin.GitHub));
    }

    /// <summary>
    /// For looking at the screen from the repository: "--data-screen=&lt;empty folder&gt;/gde", with "--data-phone" for
    /// what a phone shows and "--data-release=&lt;address of a server on this computer&gt;/" for a test release.
    /// </summary>
    private bool TryDataScreen(string home, IReadOnlyDictionary<string, string> args)
    {
        Directory.CreateDirectory(home);
        Uri? release = null;
        Origin? origin = null;
        if (args.TryGetValue("--data-release", out var local) && new Uri(local) is { IsLoopback: true } server)
            (release, origin) = (server, new Origin(server, url => url.IsLoopback));
        Show(Path.GetFullPath(home), GamePaths.Root, args.ContainsKey("--data-phone"), release, origin);
        return false;
    }

    // the text tables are what failed to unpack: read this one line straight from the APK
    private static string PackedText(string key)
    {
        using var archive = new ZipArchive(GodotFileStream.Open(BaseZip), ZipArchiveMode.Read);
        using var table = archive.GetEntry("gde/text/mobile.nl.json")!.Open();
        return JsonSerializer.Deserialize<Dictionary<string, string>>(table)![key];
    }
}
