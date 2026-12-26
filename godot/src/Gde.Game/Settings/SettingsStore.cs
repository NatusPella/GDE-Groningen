using System.Text.Json;
using System.Text.Json.Serialization;

namespace Gde.Settings;

/// <summary>Settings in one JSON file. A missing or broken file gives the defaults and never stops the game.</summary>
public sealed class SettingsStore(string path)
{
    private static readonly JsonSerializerOptions Options = new()
    {
        WriteIndented = true,
        Converters = { new JsonStringEnumConverter() },
    };

    private GameSettings? _current;

    public GameSettings Current => _current ??= Read();

    public event Action<GameSettings>? Changed;

    /// <summary>Applies the change at once; false when it could not be written.</summary>
    public bool Set(Func<GameSettings, GameSettings> change)
    {
        _current = change(Current).Clamped();
        Changed?.Invoke(_current);
        try
        {
            if (Path.GetDirectoryName(path) is { Length: > 0 } directory) Directory.CreateDirectory(directory);
            File.WriteAllText(path + ".tmp", JsonSerializer.Serialize(_current, Options));
            File.Move(path + ".tmp", path, true);
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return false;
        }
    }

    private GameSettings Read()
    {
        try
        {
            if (File.Exists(path) && JsonSerializer.Deserialize<GameSettings>(File.ReadAllText(path), Options) is { } read)
                return read.Clamped();
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
        {
        }
        return new GameSettings();
    }
}
