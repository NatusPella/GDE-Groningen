using System.IO.Compression;
using System.Text.Json;
using Gde.Game.Mobile;
using Godot;

namespace Gde.Game;

/// <summary>What only a phone needs: the data in the own storage, the back button, and saving when the app is left.</summary>
public partial class Main
{
    private const string BaseZip = "res://apk/base.zip";

    /// <summary>False when the player still has to add the data; the screen for that is then up.</summary>
    private bool PhoneData()
    {
        if (!OS.HasFeature("android")) return true;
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
        else AddChild(new DataScreen(Ui.Texts.Load()));
        return false;
    }

    // the text tables are what failed to unpack: read this one line straight from the APK
    private static string PackedText(string key)
    {
        using var archive = new ZipArchive(GodotFileStream.Open(BaseZip), ZipArchiveMode.Read);
        using var table = archive.GetEntry("gde/text/mobile.nl.json")!.Open();
        return JsonSerializer.Deserialize<Dictionary<string, string>>(table)![key];
    }

    // the back button does what Escape does: closes what is open, else the pause menu
    private static void GoBack()
    {
        foreach (var down in (ReadOnlySpan<bool>)[true, false])
            // marked as made up: it says nothing about what is in the player's hands
            Input.ParseInputEvent(new InputEventKey { Keycode = Key.Escape, PhysicalKeycode = Key.Escape, Pressed = down, Device = (int)InputEvent.DeviceIdEmulation });
    }
}
