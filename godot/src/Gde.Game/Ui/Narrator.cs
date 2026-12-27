using Godot;

namespace Gde.Game.Ui;

/// <summary>Reads short lines aloud with the Dutch voice of the computer itself; nothing leaves the machine.</summary>
public sealed partial class Narrator : Node
{
    private string? _voice;
    private bool _enabled;

    public bool Enabled
    {
        get => _enabled;
        set
        {
            if (_enabled && !value && _voice is not null) DisplayServer.TtsStop();
            _enabled = value;
        }
    }

    public void Say(string text)
    {
        if (!_enabled || string.IsNullOrWhiteSpace(text) || !DisplayServer.HasFeature(DisplayServer.Feature.TextToSpeech)) return;
        _voice ??= DisplayServer.TtsGetVoicesForLanguage("nl").FirstOrDefault() ?? "";
        // without a Dutch voice it stays silent rather than read Dutch in another language
        if (_voice.Length == 0) return;
        DisplayServer.TtsStop();
        DisplayServer.TtsSpeak(text, _voice);
    }
}
