using System.Text.Json;
using Gde.Core;
using Gde.Game.Controls;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The Dutch text tables (text/*.nl.json). The UI takes keys, never literals.</summary>
public sealed class Texts
{
    private readonly Dictionary<string, string> _texts = [];
    // texts with key tokens, filled in for the device and bindings of the moment
    private readonly Dictionary<string, string> _expanded = [];
    private GameInput? _input;

    public static Texts Load()
    {
        var texts = new Texts();
        var directory = Path.Combine(GamePaths.Root, "text");
        foreach (var file in Directory.EnumerateFiles(directory, "*.nl.json"))
        foreach (var (key, value) in JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(file))!)
            texts._texts.Add(key, value);
        return texts;
    }

    /// <summary>The text of a key, with {action:id} and {E} filled in with what the player's own device shows.</summary>
    public string this[TextKey key]
    {
        get
        {
            var text = Raw(key);
            if (GameInput.Shared is not { } input || !text.Contains('{')) return text;
            if (_input != input)
            {
                _input = input;
                _expanded.Clear();
                input.Changed += _expanded.Clear;
            }
            if (_expanded.TryGetValue(key.Id, out var ready)) return ready;
            return _expanded[key.Id] = input.Glyphs.Expand(text, Word);
        }
    }

    /// <summary>The text with its {TOKEN}s still in it, for a line that draws its keys as caps.</summary>
    public string Raw(TextKey key) => GameInput.Shared is { Touching: true } ? TouchText.Of(_texts, key.Id) : _texts.GetValueOrDefault(key.Id, key.Id);

    public string Word(string key) => _texts.GetValueOrDefault(key, key);

    public string Format(Notice notice)
    {
        var text = this[notice.Text];
        if (notice.Argument is { } argument) text = text.Replace("{0}", this[argument]);
        if (notice.Amount is { } amount)
            text = text.Replace("{1}", notice.Text.Id == "ui.notice.level_up" || notice.Text.Id.StartsWith("police.flits.", StringComparison.Ordinal) ? amount.ToString() : UiFormat.Money(amount));
        return notice.From is { } from ? $"{this[from]}: {text}" : text;
    }
}
