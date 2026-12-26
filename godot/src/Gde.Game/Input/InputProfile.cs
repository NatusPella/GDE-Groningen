using System.Text.Json;
using System.Text.Json.Serialization;

namespace Gde.Game.Controls;

/// <summary>Bindings and options together, as one file on this device.</summary>
public sealed class InputProfile(ActionCatalog catalog)
{
    private sealed record Stored(int Version, Dictionary<string, string[]>? Keys, Dictionary<string, string[]>? Pad, InputOptions? Options);

    private static readonly JsonSerializerOptions Format = new() { WriteIndented = true, Converters = { new JsonStringEnumConverter() } };

    public Bindings Bindings { get; } = new(catalog);
    public InputOptions Options { get; private set; } = new();

    public string Write()
    {
        Dictionary<string, string[]> Table(InputDevice device) =>
            Bindings.Chosen(device).ToDictionary(e => e.Key, e => e.Value.Select(c => c.ToString()).ToArray());
        return JsonSerializer.Serialize(new Stored(1, Table(InputDevice.Keyboard), Table(InputDevice.Pad), Options), Format);
    }

    /// <summary>False when the text is no profile; the current settings then stay.</summary>
    public bool Read(string json)
    {
        Stored? stored;
        try { stored = JsonSerializer.Deserialize<Stored>(json, Format); }
        catch (JsonException) { return false; }
        if (stored is not { Version: 1 }) return false;
        Bindings.Load(InputDevice.Keyboard, stored.Keys ?? []);
        Bindings.Load(InputDevice.Pad, stored.Pad ?? []);
        Options = (stored.Options ?? new()).Clean();
        return true;
    }

    public bool Load(string path) => File.Exists(path) && Read(File.ReadAllText(path));

    public void Save(string path)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path))!);
        File.WriteAllText(path + ".tmp", Write());
        File.Move(path + ".tmp", path, true);
    }
}
