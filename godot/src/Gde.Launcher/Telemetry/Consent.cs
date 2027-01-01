using System.Text.Json;
using System.Text.Json.Nodes;

namespace Gde.Telemetry;

/// <summary>What the player said yes to. Both are off until the player says otherwise (AGENTS.md 4k, ADR 0130).</summary>
public sealed record Consent(bool Crashes = false, bool Statistics = false);

/// <summary>
/// The one file both programs keep the answer in: in the user folder of the game, so the launcher and the game share it.
/// No file means not asked yet; a file that cannot be read means the same, so nothing is sent.
/// </summary>
public static class ConsentFile
{
    public const string Name = "privacy.json";

    /// <summary>Goes up when what is sent changes so much that the player has to be asked again.</summary>
    private const int Format = 1;

    public static Consent? Read(string path)
    {
        try
        {
            if (!File.Exists(path) || JsonNode.Parse(File.ReadAllText(path)) is not JsonObject data
                || data["format"]?.GetValue<int>() != Format) return null;
            return new Consent(data["crashes"]?.GetValue<bool>() == true, data["statistics"]?.GetValue<bool>() == true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException or InvalidOperationException or FormatException)
        {
            return null;
        }
    }

    public static void Write(string path, Consent consent)
    {
        var data = new JsonObject { ["format"] = Format, ["crashes"] = consent.Crashes, ["statistics"] = consent.Statistics };
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            // whole or not at all
            File.WriteAllText(path + ".half", data.ToJsonString());
            File.Move(path + ".half", path, true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }
}
