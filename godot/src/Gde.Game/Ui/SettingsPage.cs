using Gde.Game.Controls;
using Gde.Game.Settings;
using Gde.Settings;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The settings, applied and saved at once. Every player has their own.</summary>
public static class SettingsPage
{
    /// <summary>The lines the search of the menu finds, with other words for them.</summary>
    public static readonly (string Key, string Extra)[] Lines =
    [
        ("ui.settings.fullscreen", "volledig scherm venster"),
        ("ui.settings.vsync", "beeld tearing"),
        ("ui.settings.graphics", "kwaliteit schaduw prestaties"),
        ("ui.settings.distance", "ver kijken zicht"),
        ("ui.settings.volume", "geluid"),
        ("ui.settings.music", "radio geluid"),
        ("ui.settings.sfx", "geluid"),
        ("ui.settings.voice", "spraak geluid"),
        ("ui.settings.muted", "stil"),
        ("ui.settings.autosave", "opslaan"),
        ("ui.settings.rage", "ruzie boze bestuurder"),
        ("ui.settings.lessons", "uitleg hints tips"),
        ("ui.settings.live", "trein bus actueel"),
        ("ui.settings.hud", ""),
        ("ui.settings.minimap", "kaartje"),
        ("ui.settings.scale", "tekst groter letters"),
        ("ui.settings.hudmargin", "schermrand overscan tv marge rand"),
        ("ui.settings.hudwide", "ultrabreed breed scherm 21:9 rand"),
        ("ui.settings.mouse", "camera"),
        ("ui.settings.invert", "camera"),
        ("ui.settings.fov", "beeldhoek gezichtsveld camera"),
        ("ui.settings.subtitles_on", "ondertitels"),
        ("ui.settings.subsize", "ondertitels groter"),
        ("ui.settings.subback", "ondertitels achtergrond contrast"),
        ("ui.settings.dialect", "gronings fries vertaling"),
        ("ui.settings.captions", "doof slechthorend geluid"),
        ("ui.settings.colors", "kleurenblind"),
        ("ui.settings.reduce_motion", "misselijk bewegingsziekte flitsen"),
        ("ui.settings.shake", "camera trillen"),
        ("ui.settings.narration", "voorlezen spraak blind"),
        ("ui.settings.notices", "meldingen rust"),
    ];

    public static Control Build(SettingsStore store, Texts texts, Control? extra = null, string? focus = null)
    {
        var scroll = new ScrollContainer { SizeFlagsVertical = Control.SizeFlags.ExpandFill, FollowFocus = true };
        var page = UiTheme.Column(10);
        page.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        scroll.AddChild(page);
        var now = store.Current;
        void Pick<T>(string key, T value, Action<T> changed) where T : struct, Enum
        {
            var name = key[(key.LastIndexOf('.') + 1)..];
            Choice(page, texts, key, [.. Enum.GetNames<T>().Select(n => $"ui.option.{name}.{n.ToLowerInvariant()}")],
                Array.IndexOf(Enum.GetValues<T>(), value), i => changed(Enum.GetValues<T>()[i]));
        }

        Heading(page, texts, "ui.settings.video");
        Toggle(page, texts, "ui.settings.fullscreen", now.Fullscreen, on => store.Set(s => s with { Fullscreen = on }));
        Toggle(page, texts, "ui.settings.vsync", now.VSync, on => store.Set(s => s with { VSync = on }));
        Pick("ui.settings.graphics", now.Graphics, v => store.Set(s => s with { Graphics = v }));
        Pick("ui.settings.distance", now.ViewDistance, v => store.Set(s => s with { ViewDistance = v }));
        Heading(page, texts, "ui.settings.sound");
        Slider(page, texts, "ui.settings.volume", 0, 1, now.Volume, v => store.Set(s => s with { Volume = v }));
        Slider(page, texts, "ui.settings.music", 0, 1, now.Music, v => store.Set(s => s with { Music = v }));
        Slider(page, texts, "ui.settings.sfx", 0, 1, now.Sfx, v => store.Set(s => s with { Sfx = v }));
        Slider(page, texts, "ui.settings.voice", 0, 1, now.Voice, v => store.Set(s => s with { Voice = v }));
        Toggle(page, texts, "ui.settings.muted", now.Muted, on => store.Set(s => s with { Muted = on }));
        Heading(page, texts, "ui.settings.game");
        Toggle(page, texts, "ui.settings.autosave", now.Autosave, on => store.Set(s => s with { Autosave = on }));
        Pick("ui.settings.rage", now.Rage, v => store.Set(s => s with { Rage = v }));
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
        Pick("ui.settings.hudmargin", now.HudMargin, v => store.Set(s => s with { HudMargin = v }));
        Toggle(page, texts, "ui.settings.hudwide", now.HudAutoWide, on => store.Set(s => s with { HudAutoWide = on }));
        Heading(page, texts, "ui.settings.camera");
        // mouse and inversion belong to the input of this computer, next to the key bindings
        if (GameInput.Shared is { } input)
        {
            var look = input.Profile.Options;
            Slider(page, texts, "ui.settings.mouse", 0.3, 2.5, look.MouseSensitivity, v => { look.MouseSensitivity = v; input.Apply(); });
            Toggle(page, texts, "ui.settings.invert", look.InvertY, on => { look.InvertY = on; input.Apply(); });
        }
        Slider(page, texts, "ui.settings.fov", GameSettings.MinFov, GameSettings.MaxFov, now.Fov, v => store.Set(s => s with { Fov = v }), step: 1);
        Heading(page, texts, "ui.settings.subtitles");
        Toggle(page, texts, "ui.settings.subtitles_on", now.Subtitles, on => store.Set(s => s with { Subtitles = on }));
        Pick("ui.settings.subsize", now.SubtitleSize, v => store.Set(s => s with { SubtitleSize = v }));
        Pick("ui.settings.subback", now.SubtitleBack, v => store.Set(s => s with { SubtitleBack = v }));
        Toggle(page, texts, "ui.settings.dialect", now.DialectHelp, on => store.Set(s => s with { DialectHelp = on }));
        Toggle(page, texts, "ui.settings.captions", now.Captions, on => store.Set(s => s with { Captions = on }));
        Heading(page, texts, "ui.settings.access");
        Pick("ui.settings.colors", now.Colors, v => store.Set(s => s with { Colors = v }));
        Toggle(page, texts, "ui.settings.reduce_motion", now.ReduceMotion, on => store.Set(s => s with { ReduceMotion = on }));
        Pick("ui.settings.shake", now.Shake, v => store.Set(s => s with { Shake = v }));
        Toggle(page, texts, "ui.settings.narration", now.Narration, on => store.Set(s => s with { Narration = on }));
        Pick("ui.settings.notices", now.Notices, v => store.Set(s => s with { Notices = v }));
        if (extra is not null) page.AddChild(extra);
        // found with the search: put the focus on that line
        if (focus is not null && page.FindChild(focus.Replace('.', '_'), true, false) is Control found)
            (found.GetChildCount() > 1 ? found.GetChild<Control>(1) : found).CallDeferred(Control.MethodName.GrabFocus);
        return scroll;
    }

    private static void Heading(Container page, Texts texts, string key) =>
        page.AddChild(UiTheme.Label(texts[new(key)], UiTheme.ButtonSize, true, UiTheme.Green));

    private static HBoxContainer Line(Container page, Texts texts, string key)
    {
        var line = UiTheme.Row(16);
        line.Name = key.Replace('.', '_');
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

    // never a percentage: degrees as they are, a factor with its sign, the rest on a scale of ten
    private static string Shown(double value, double min, double max, double step) =>
        step >= 1 ? $"{value:0}°"
        : max > 1 ? value.ToString("0.##", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")) + "×"
        : $"{Math.Round((value - min) / (max - min) * 10):0}";

    private static void Slider(Container page, Texts texts, string key, double min, double max, double value,
        Action<double> changed, bool onRelease = false, double step = 0.05)
    {
        var slider = new HSlider
        {
            MinValue = min, MaxValue = max, Step = step, Value = value,
            CustomMinimumSize = new Vector2(280, 24), SizeFlagsVertical = Control.SizeFlags.ShrinkCenter,
        };
        var dragging = false;
        if (onRelease)
        {
            slider.DragStarted += () => dragging = true;
            slider.DragEnded += _ => { dragging = false; changed(slider.Value); };
        }
        var shown = UiTheme.Label(Shown(slider.Value, min, max, step));
        shown.CustomMinimumSize = new Vector2(64, 0);
        slider.ValueChanged += v =>
        {
            shown.Text = Shown(v, min, max, step);
            if (!dragging) changed(v);
        };
        var line = Line(page, texts, key);
        line.AddChild(slider);
        line.AddChild(shown);
    }
}
