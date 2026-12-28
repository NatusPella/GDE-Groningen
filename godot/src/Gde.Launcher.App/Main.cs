using System.Diagnostics;
using Gde.Launcher;
using Godot;

namespace Gde.LauncherApp;

/// <summary>One screen: pick a version, play it, remove it (ADR 0115). The colours are those of UiTheme (ADR 0040).</summary>
public partial class Main : Control
{
    private static readonly Color Paper = new("f3ead3"), Ink = new("1d1b17"), Green = new("0e6b3c"), Yellow = new("f9c80e"), SoftInk = new("4d483c");

    private LauncherCore? _core;
    private OptionButton _versions = null!;
    private Button _play = null!, _other = null!, _remove = null!, _cancel = null!, _refresh = null!;
    private Label _status = null!, _note = null!, _removeQuestion = null!;
    private ProgressBar _bar = null!;
    private Control _confirm = null!;
    private VBoxContainer _main = null!, _warning = null!, _restoring = null!, _footer = null!;
    private Label _warningText = null!;
    private OptionButton _backups = null!;
    private Button _restore = null!;
    private Action? _afterWarning;
    private readonly List<string> _backupNames = [];
    private CancellationTokenSource? _work;
    private Process? _game;
    private Version? _played;
    private bool _offline, _searching;
    private InstallProgress _progress;
    // index 0 of the list is "Nieuwste"
    private readonly List<Version?> _items = [];

    private static string T(string key, params object[] values) => LauncherTexts.Get("launcher." + key, values);

    public override void _Ready()
    {
        var platform = OS.GetName() switch { "Windows" => Platform.Windows, "macOS" => Platform.MacOS, _ => Platform.Linux };
        DisplayServer.WindowSetTitle(T("title"));
        Build();
        try
        {
            _core = new LauncherCore(LauncherCore.DefaultHome(platform), SaveGuard.UserData(platform), platform, Origin.GitHub);
        }
        catch (Exception e)
        {
            Report(e);
            _play.Visible = _refresh.Visible = _versions.Visible = false;
            return;
        }
        Redraw();
        if (_core.State.CheckOnOpen) Search();
    }

    public override void _Process(double delta)
    {
        if (_work is not null && _progress.Total > 0) ShowProgress();
        // an empty line would leave a gap
        _status.Visible = _status.Text.Length > 0;
        if (_game is not { HasExited: true } game) return;
        var failed = game.ExitCode != 0;
        _game = null;
        if (failed)
        {
            DisplayServer.WindowSetMode(DisplayServer.WindowMode.Windowed);
            _status.Text = T("failed", game.ExitCode);
            Redraw();
        }
        else GetTree().Quit();
    }

    public override void _ExitTree()
    {
        _work?.Cancel();
        _core?.Dispose();
    }

    private async void Search()
    {
        if (_searching) return;
        _searching = true;
        _status.Text = T("searching");
        _refresh.Disabled = true;
        try
        {
            await _core!.Refresh();
            _offline = false;
            _status.Text = "";
        }
        catch (LauncherException)
        {
            _offline = true;
            _status.Text = T("offline");
        }
        _searching = false;
        _refresh.Disabled = false;
        Redraw();
    }

    /// <summary>Puts the list and the buttons in line with what is installed and known.</summary>
    private void Redraw()
    {
        if (_core is null) return;
        var installed = _core.Installer.Installed();
        var all = _core.Releases.Select(r => r.Version).Concat(installed.Select(i => i.Version)).Distinct().OrderDescending().ToList();
        var chosen = ReleaseList.Parse(_core.State.Choice);
        if (chosen is not null && !all.Contains(chosen)) all.Insert(0, chosen);

        _versions.Clear();
        _items.Clear();
        _items.Add(null);
        var latest = all.FirstOrDefault(v => !ReleaseList.IsOld(v));
        _versions.AddItem(latest is not null ? T("latest.of", latest.ToString(3)) : T("latest"));
        foreach (var version in all)
        {
            _items.Add(version);
            var here = installed.Any(i => i.Version == version);
            var name = version.ToString(3);
            _versions.AddItem(ReleaseList.IsOld(version) ? T(here ? "item.old.installed" : "item.old", name) : here ? T("item.installed", name) : name);
        }
        _versions.Select(Math.Max(0, _items.IndexOf(chosen)));

        var plan = _core.Plan();
        var busy = _work is not null || _game is not null;
        var target = plan.Target?.ToString(3) ?? "";
        _play.Visible = plan.Installed || plan.Release is not null;
        _play.Disabled = busy;
        _play.Text = plan.Installed ? T("play") : T(plan.Fallback is not null && chosen is null ? "update" : "install", Readable(plan.Release?.Bytes ?? 0));
        _other.Visible = !plan.Installed && plan.Fallback is not null && !busy;
        _other.Text = plan.Fallback is null ? "" : T("play.other", plan.Fallback.ToString(3));
        _remove.Visible = plan.Installed && !busy;
        _remove.Text = T("remove", target);
        _versions.Disabled = busy;
        _cancel.Visible = _work is not null;
        _bar.Visible = _work is not null;
        _confirm.Visible = false;
        _warning.Visible = _restoring.Visible = false;
        _main.Visible = _footer.Visible = true;
        _restore.Visible = !busy && _core.OldProfile.List().Count > 0;

        var record = installed.FirstOrDefault(i => i.Version == plan.Target).Record;
        var old = plan.Target is not null && ReleaseList.IsOld(plan.Target);
        var note = old ? T("old.note") : record?.Protocol is { } p ? T("protocol", p) : T("protocol.unknown");
        if (!old && plan.Target is not null && all.Count > 0 && plan.Target < all.Max()) note += "\n\n" + T("older");
        _note.Text = plan.Target is null ? "" : note;
        if (!_play.Visible && !busy && !_offline && _status.Text == "") _status.Text = T("none");
    }

    private void Play()
    {
        var plan = _core!.Plan();
        if (plan.Target is null) return;
        if (plan.Installed) AfterWarning(plan.Target, () => Start(plan.Target));
        else if (plan.Release is { } release) AfterWarning(plan.Target, () => Install(release));
    }

    /// <summary>An old version shows its warning once, before anything happens.</summary>
    private void AfterWarning(Version version, Action then)
    {
        if (!_core!.NeedsWarning(version))
        {
            then();
            return;
        }
        _warningText.Text = T("old.warning", version.ToString(3));
        _afterWarning = () =>
        {
            Try(() => _core.Acknowledge(version));
            Redraw();
            if (!_core.NeedsWarning(version)) then();
        };
        _main.Visible = _footer.Visible = false;
        _warning.Visible = true;
    }

    private void ShowBackups()
    {
        _backups.Clear();
        _backupNames.Clear();
        foreach (var name in _core!.OldProfile.List())
        {
            _backupNames.Add(name);
            var at = OldProfile.MadeAt(name);
            _backups.AddItem(T("old.restore.item", at?.ToString("d MMMM yyyy, HH:mm:ss", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")) ?? name));
        }
        _main.Visible = _footer.Visible = false;
        _restoring.Visible = true;
    }

    private void Restore()
    {
        var index = _backups.Selected;
        if (index < 0 || index >= _backupNames.Count) return;
        try
        {
            _core!.OldProfile.Restore(_backupNames[index]);
            _status.Text = T("old.restored");
        }
        catch (LauncherException e)
        {
            Report(e);
        }
        Redraw();
    }

    private async void Install(Release release)
    {
        _work = new CancellationTokenSource();
        _progress = default;
        _status.Text = "";
        Redraw();
        try
        {
            var token = _work.Token;
            await Task.Run(() => _core!.Installer.Install(release, p => _progress = p, token), token);
            _work = null;
            Redraw();
            Start(release.Version);
            return;
        }
        catch (OperationCanceledException)
        {
            _status.Text = T("stopped");
        }
        catch (Exception e)
        {
            Report(e);
        }
        _work = null;
        Redraw();
    }

    private void Start(Version version)
    {
        try
        {
            _game = _core!.Start(version);
            _played = version;
            _status.Text = T("started");
            // stays around, out of the way, to tell when the game stops at once
            DisplayServer.WindowSetMode(DisplayServer.WindowMode.Minimized);
        }
        catch (Exception e)
        {
            Report(e);
        }
        Redraw();
    }

    private void Report(Exception e)
    {
        GD.PrintErr(e.ToString());
        _status.Text = T("error." + (e is LauncherException l ? l.Reason : e is IOException or UnauthorizedAccessException ? "disk" : "start"));
    }

    private void ShowProgress()
    {
        var p = _progress;
        _bar.Value = 100.0 * p.Done / p.Total;
        _status.Text = p.Step switch { "download" => T("download", Readable(p.Done), Readable(p.Total)), "check" => T("check.step"), _ => T("unpack") };
    }

    private static string Readable(long bytes) => bytes >= 1_000_000_000
        ? (bytes / 1e9).ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")) + " GB"
        : (bytes / 1_000_000) + " MB";

    private void Build()
    {
        var condensed = LoadFont("res://fonts/BarlowCondensed-ExtraBold.ttf");
        Theme = new Theme { DefaultFontSize = 22 };
        if (LoadFont("res://fonts/AtkinsonHyperlegible-Regular.ttf") is { } body) Theme.DefaultFont = body;
        foreach (var type in new[] { "Label", "Button", "OptionButton", "CheckBox" })
            foreach (var name in new[] { "font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color" })
                Theme.SetColor(name, type, Ink);
        Theme.SetColor("font_disabled_color", "Button", SoftInk);
        Theme.SetColor("font_disabled_color", "OptionButton", SoftInk);
        foreach (var type in new[] { "Button", "OptionButton" })
        {
            Theme.SetStylebox("normal", type, Box(Paper, 4));
            Theme.SetStylebox("hover", type, Box(Yellow, 4));
            Theme.SetStylebox("pressed", type, Box(Yellow, 1));
            Theme.SetStylebox("disabled", type, Box(Paper, 0));
            Theme.SetStylebox("focus", type, new StyleBoxFlat { DrawCenter = false, BorderColor = Green, BorderWidthBottom = 6, BorderWidthTop = 6, BorderWidthLeft = 6, BorderWidthRight = 6 });
        }
        // the arrow in the ink of the text, and the list of versions on paper too
        Theme.SetConstant("modulate_arrow", "OptionButton", 1);
        Theme.SetStylebox("panel", "PopupMenu", Box(Paper, 4));
        Theme.SetStylebox("hover", "PopupMenu", new StyleBoxFlat { BgColor = Yellow });
        foreach (var name in new[] { "font_color", "font_hover_color" }) Theme.SetColor(name, "PopupMenu", Ink);
        // a checkbox is a line of text with the box of the game, not a button
        foreach (var name in new[] { "normal", "hover", "pressed", "hover_pressed", "disabled" })
            Theme.SetStylebox(name, "CheckBox", new StyleBoxEmpty());
        var ring = new StyleBoxFlat { DrawCenter = false, BorderColor = Green };
        ring.SetBorderWidthAll(3);
        ring.SetCornerRadiusAll(6);
        ring.SetExpandMarginAll(4);
        Theme.SetStylebox("focus", "CheckBox", ring);
        if (ResourceLoader.Exists("res://branding/check_on.svg"))
        {
            Theme.SetIcon("checked", "CheckBox", GD.Load<Texture2D>("res://branding/check_on.svg"));
            Theme.SetIcon("unchecked", "CheckBox", GD.Load<Texture2D>("res://branding/check_off.svg"));
            Theme.SetConstant("h_separation", "CheckBox", 10);
        }

        var back = new ColorRect { Color = Paper };
        back.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(back);
        var margin = new MarginContainer();
        margin.SetAnchorsPreset(LayoutPreset.FullRect);
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) margin.AddThemeConstantOverride(side, 28);
        AddChild(margin);
        // scrolls where the screen is too low for everything
        var scroll = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true };
        margin.AddChild(scroll);
        var inner = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill, SizeFlagsVertical = SizeFlags.ExpandFill };
        // room for the shadows
        inner.AddThemeConstantOverride("margin_right", 8);
        inner.AddThemeConstantOverride("margin_bottom", 6);
        scroll.AddChild(inner);
        var column = new VBoxContainer();
        column.AddThemeConstantOverride("separation", 12);
        inner.AddChild(column);

        column.AddChild(Heading(T("title"), 56, condensed, Green));
        column.AddChild(Heading(T("subtitle"), 28, condensed, Ink));
        _main = Section(column);
        _main.AddChild(new Label { Text = T("version") });
        _versions = new OptionButton { CustomMinimumSize = new Vector2(0, 52) };
        _versions.ItemSelected += index =>
        {
            Try(() => _core!.Choose(_items[(int)index]));
            _status.Text = _offline ? T("offline") : "";
            Redraw();
        };
        _main.AddChild(_versions);
        _play = Button(_main, "", Play);
        _play.CustomMinimumSize = new Vector2(0, 72);
        _play.AddThemeStyleboxOverride("normal", Box(Yellow, 6));
        if (condensed is not null) _play.AddThemeFontOverride("font", condensed);
        _play.AddThemeFontSizeOverride("font_size", 34);
        _other = Button(_main, "", () => { if (_core!.Plan().Fallback is { } v) AfterWarning(v, () => Start(v)); });
        _bar = new ProgressBar { Visible = false, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 24) };
        _bar.AddThemeStyleboxOverride("background", Box(Paper, 0));
        _bar.AddThemeStyleboxOverride("fill", Box(Green, 0));
        _main.AddChild(_bar);
        _cancel = Button(_main, T("cancel"), () => _work?.Cancel());
        _status = Wrapped(_main);
        _note = Wrapped(_main);
        _remove = Button(_main, "", () =>
        {
            _removeQuestion.Text = T("remove.confirm", _core!.Plan().Target?.ToString(3) ?? "");
            _confirm.Visible = true;
            _remove.Visible = false;
        });
        var confirm = new VBoxContainer { Visible = false };
        _removeQuestion = Wrapped(confirm);
        Button(confirm, T("yes"), () =>
        {
            if (_core!.Plan().Target is { } v) Try(() => _core.Installer.Remove(v));
            Redraw();
        });
        Button(confirm, T("no"), () => Redraw());
        _main.AddChild(_confirm = confirm);

        _restore = Button(_main, T("old.restore"), ShowBackups);

        _warning = Section(column);
        _warning.Visible = false;
        _warning.AddChild(Heading(T("old.title"), 30, condensed, Ink));
        _warningText = Wrapped(_warning);
        Button(_warning, T("old.accept"), () => _afterWarning?.Invoke());
        Button(_warning, T("no"), () => Redraw());

        _restoring = Section(column);
        _restoring.Visible = false;
        Wrapped(_restoring).Text = T("old.restore.text");
        _backups = new OptionButton { CustomMinimumSize = new Vector2(0, 52) };
        _restoring.AddChild(_backups);
        Button(_restoring, T("old.restore.yes"), Restore);
        Button(_restoring, T("no"), () => Redraw());

        column.AddChild(new Control { SizeFlagsVertical = SizeFlags.ExpandFill });
        _footer = Section(column);
        var check = new CheckBox { Text = T("check"), ButtonPressed = true };
        check.Toggled += on => Try(() => _core?.CheckOnOpen(on));
        _footer.AddChild(check);
        _refresh = Button(_footer, T("refresh"), Search);
        var privacy = Wrapped(_footer);
        privacy.Text = T("privacy");
        privacy.AddThemeFontSizeOverride("font_size", 18);
        privacy.AddThemeColorOverride("font_color", SoftInk);
        Ready += () => check.SetPressedNoSignal(_core?.State.CheckOnOpen ?? true);
    }

    private static VBoxContainer Section(Container into)
    {
        var section = new VBoxContainer();
        section.AddThemeConstantOverride("separation", 12);
        into.AddChild(section);
        return section;
    }

    private void Try(Action action)
    {
        try
        {
            action();
        }
        catch (Exception e) when (e is LauncherException or IOException or UnauthorizedAccessException)
        {
            Report(e);
        }
    }

    private static Font? LoadFont(string path) => ResourceLoader.Exists(path) ? GD.Load<Font>(path) : null;

    private static StyleBoxFlat Box(Color fill, int shadow)
    {
        var box = new StyleBoxFlat
        {
            BgColor = fill,
            BorderColor = Ink,
            ShadowColor = Ink,
            ShadowSize = shadow > 0 ? 1 : 0,
            ShadowOffset = new Vector2(shadow, shadow),
        };
        box.SetBorderWidthAll(3);
        box.SetCornerRadiusAll(10);
        box.SetContentMarginAll(10);
        return box;
    }

    private static Label Heading(string text, int size, Font? font, Color color)
    {
        var label = new Label { Text = text };
        if (font is not null) label.AddThemeFontOverride("font", font);
        label.AddThemeFontSizeOverride("font_size", size);
        label.AddThemeColorOverride("font_color", color);
        return label;
    }

    private static Label Wrapped(Container into)
    {
        var label = new Label { AutowrapMode = TextServer.AutowrapMode.WordSmart };
        into.AddChild(label);
        return label;
    }

    private static Button Button(Container into, string text, Action pressed)
    {
        var button = new Button { Text = text, CustomMinimumSize = new Vector2(0, 48) };
        button.Pressed += pressed;
        into.AddChild(button);
        return button;
    }
}
