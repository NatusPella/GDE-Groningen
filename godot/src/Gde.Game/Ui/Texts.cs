using System.Text.Json;
using Gde.Core;
using Godot;

namespace Gde.Game.Ui;

/// <summary>The Dutch text tables (text/*.nl.json). The UI takes keys, never literals.</summary>
public sealed class Texts
{
    private readonly Dictionary<string, string> _texts = [];

    public static Texts Load()
    {
        var texts = new Texts();
        var directory = ProjectSettings.GlobalizePath("res://../../text");
        foreach (var file in Directory.EnumerateFiles(directory, "*.nl.json"))
        foreach (var (key, value) in JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(file))!)
            texts._texts.Add(key, value);
        return texts;
    }

    public string this[TextKey key] => _texts.GetValueOrDefault(key.Id, key.Id);
}
