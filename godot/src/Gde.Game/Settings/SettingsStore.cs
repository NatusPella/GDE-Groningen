using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using Gde.Core;

namespace Gde.Settings;

/// <summary>Settings in one JSON file. A missing or broken file gives the defaults and never stops the game.</summary>
public sealed class SettingsStore(string path)
{
    private static readonly JsonSerializerOptions Options = new()
    {
        WriteIndented = true,
        Converters = { new JsonStringEnumConverter() },
    };

    // marks a file written since a phone starts at full resolution: before it, it held 0.75 without being asked
    private const string FullResolution = "FullResolutionPhone";
    private GameSettings? _current;
    // what this version cannot read, and the value that stood in for it: written back as it was (#578, #781)
    private readonly Dictionary<string, (JsonNode? Value, string Stand)> _unread = [];

    public GameSettings Current => _current ??= Read();

    public event Action<GameSettings>? Changed;

    /// <summary>The file was replaced from outside: read it again and apply it.</summary>
    public void Reload()
    {
        _current = null;
        _unread.Clear();
        Changed?.Invoke(Current);
    }

    /// <summary>A change could not be kept (#1612): told once, not at every notch of a slider.</summary>
    public event Action? Failed;

    private bool _failed;

    /// <summary>Applies the change at once; false when it could not be written.</summary>
    public bool Set(Func<GameSettings, GameSettings> change)
    {
        _current = change(Current).Clamped();
        Changed?.Invoke(_current);
        try
        {
            if (Path.GetDirectoryName(path) is { Length: > 0 } directory) Directory.CreateDirectory(directory);
            AtomicFile.Write(path, System.Text.Encoding.UTF8.GetBytes(Written(_current)));
            _failed = false;
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            if (!_failed) Failed?.Invoke();
            _failed = true;
            return false;
        }
    }

    private string Written(GameSettings settings)
    {
        var file = JsonSerializer.SerializeToNode(settings, Options)!.AsObject();
        foreach (var (name, (value, stand)) in _unread)
            // the player's own change wins; a key of a newer version has no stand-in
            if ((file[name]?.ToJsonString() ?? "") == stand) file[name] = value?.DeepClone();
        if (GameSettings.Phone) file[FullResolution] = true;
        return file.ToJsonString(Options);
    }

    private GameSettings Read()
    {
        try
        {
            if (File.Exists(path) && JsonNode.Parse(File.ReadAllText(path)) is JsonObject file) return Read(file).Clamped();
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException or ArgumentException)
        {
        }
        return new GameSettings();
    }

    // value by value: one that this version does not understand costs only itself
    private GameSettings Read(JsonObject file)
    {
        var known = JsonSerializer.SerializeToNode(new GameSettings(), Options)!.AsObject();
        var readable = new JsonObject();
        foreach (var (name, value) in file)
        {
            if (known.ContainsKey(name))
            {
                try
                {
                    new JsonObject { [name] = value?.DeepClone() }.Deserialize<GameSettings>(Options);
                    readable[name] = value?.DeepClone();
                    continue;
                }
                catch (JsonException)
                {
                }
            }
            _unread[name] = (value?.DeepClone(), known[name]?.ToJsonString() ?? "");
        }
        var read = readable.Deserialize<GameSettings>(Options) ?? new GameSettings();
        // the old default of a phone, not a choice: it was multiplied with that of the low level (0.56 of the screen)
        if (GameSettings.Phone && !file.ContainsKey(FullResolution) && read.Resolution == 0.75)
            read = read with { Resolution = 1 };
        return read;
    }
}
