using System.Text.Json;
using Gde.Core;
using Godot;

using Gde.Ui;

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

    public string Format(Notice notice)
    {
        var text = this[notice.Text];
        if (notice.Argument is { } argument) text = text.Replace("{0}", this[argument]);
        if (notice.Amount is { } amount)
            text = text.Replace("{1}", notice.Text.Id == "ui.notice.level_up" ? amount.ToString() : UiFormat.Money(amount));
        return notice.From is { } from ? $"{this[from]}: {text}" : text;
    }
}
