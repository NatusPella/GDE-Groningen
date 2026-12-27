using Gde.Game.Settings;
using Gde.Settings;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The settings, applied and saved at once. Every player has their own.</summary>
public static class SettingsPage
{
    public static Control Build(SettingsStore store, Texts texts, Control? extra = null)
    {
        var scroll = new ScrollContainer { SizeFlagsVertical = Control.SizeFlags.ExpandFill, FollowFocus = true };
        var page = UiTheme.Column(10);
        page.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        scroll.AddChild(page);
        var now = store.Current;

        Heading(page, texts, "ui.settings.video");
        Toggle(page, texts, "ui.settings.fullscreen", now.Fullscreen, on => store.Set(s => s with { Fullscreen = on }));
        Toggle(page, texts, "ui.settings.vsync", now.VSync, on => store.Set(s => s with { VSync = on }));
        Heading(page, texts, "ui.settings.sound");
        Slider(page, texts, "ui.settings.volume", 0, 1, now.Volume, v => store.Set(s => s with { Volume = v }));
        Slider(page, texts, "ui.settings.music", 0, 1, now.Music, v => store.Set(s => s with { Music = v }));
        Slider(page, texts, "ui.settings.sfx", 0, 1, now.Sfx, v => store.Set(s => s with { Sfx = v }));
        Slider(page, texts, "ui.settings.voice", 0, 1, now.Voice, v => store.Set(s => s with { Voice = v }));
        Toggle(page, texts, "ui.settings.muted", now.Muted, on => store.Set(s => s with { Muted = on }));
        Heading(page, texts, "ui.settings.game");
        Toggle(page, texts, "ui.settings.autosave", now.Autosave, on => store.Set(s => s with { Autosave = on }));
        Toggle(page, texts, "ui.settings.lessons", now.Lessons, on => store.Set(s => s with { Lessons = on }));
        Toggle(page, texts, "ui.settings.live", now.LiveTransit, on => store.Set(s => s with { LiveTransit = on }));
        var again = UiTheme.Button(texts[new("ui.settings.lessons_again")], () => { });
        again.Pressed += () => { store.Set(s => s with { SeenLessons = "" }); again.Disabled = true; };
        page.AddChild(again);
        Heading(page, texts, "ui.settings.interface");
        Choice(page, texts, "ui.settings.hud", ["ui.settings.hud.slim", "ui.settings.hud.all", "ui.settings.hud.minimal"],
            (int)now.Hud, i => store.Set(s => s with { Hud = (HudMode)i }));
        Toggle(page, texts, "ui.settings.minimap", now.Minimap, on => store.Set(s => s with { Minimap = on }));
        // applied on release: scaling while dragging moves the slider under the mouse
        Slider(page, texts, "ui.settings.scale", GameSettings.MinScale, GameSettings.MaxScale, now.UiScale,
            v => store.Set(s => s with { UiScale = v }), onRelease: true);
        Heading(page, texts, "ui.settings.camera");
        Slider(page, texts, "ui.settings.mouse", 0.25, 3, now.MouseSensitivity, v => store.Set(s => s with { MouseSensitivity = v }));
        Toggle(page, texts, "ui.settings.invert", now.InvertLook, on => store.Set(s => s with { InvertLook = on }));
        if (extra is not null) page.AddChild(extra);
        return scroll;
    }

    private static void Heading(Container page, Texts texts, string key) =>
        page.AddChild(UiTheme.Label(texts[new(key)], UiTheme.ButtonSize, true, UiTheme.Green));

    private static HBoxContainer Line(Container page, Texts texts, string key)
    {
        var line = UiTheme.Row(16);
        var label = UiTheme.Label(texts[new(key)]);
        label.CustomMinimumSize = new Vector2(360, 0);
        line.AddChild(label);
        page.AddChild(line);
        return line;
    }

    private static void Toggle(Container page, Texts texts, string key, bool on, Action<bool> changed)
    {
        var button = new Button { Text = texts[new(on ? "ui.on" : "ui.off")], ToggleMode = true, ButtonPressed = on, CustomMinimumSize = new Vector2(120, 0) };
        button.Toggled += value =>
        {
            button.Text = texts[new(value ? "ui.on" : "ui.off")];
            changed(value);
        };
        Line(page, texts, key).AddChild(button);
    }

    private static void Choice(Container page, Texts texts, string key, string[] options, int chosen, Action<int> changed)
    {
        var button = new Button { Text = texts[new(options[chosen])], CustomMinimumSize = new Vector2(220, 0) };
        button.Pressed += () =>
        {
            chosen = (chosen + 1) % options.Length;
            button.Text = texts[new(options[chosen])];
            changed(chosen);
        };
        Line(page, texts, key).AddChild(button);
    }

    private static void Slider(Container page, Texts texts, string key, double min, double max, double value,
        Action<double> changed, bool onRelease = false)
    {
        var slider = new HSlider
        {
            MinValue = min, MaxValue = max, Step = 0.05, Value = value,
            CustomMinimumSize = new Vector2(280, 24), SizeFlagsVertical = Control.SizeFlags.ShrinkCenter,
        };
        var dragging = false;
        if (onRelease)
        {
            slider.DragStarted += () => dragging = true;
            slider.DragEnded += _ => { dragging = false; changed(slider.Value); };
        }
        slider.ValueChanged += v => { if (!dragging) changed(v); };
        Line(page, texts, key).AddChild(slider);
    }
}
