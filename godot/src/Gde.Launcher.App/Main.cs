using System.Diagnostics;
using System.Globalization;
using Gde.Launcher;
using Godot;

namespace Gde.LauncherApp;

/// <summary>
/// The launcher (ADR 0115): a picture of the game, three tabs, and a bar with the version and the one yellow button.
/// What needs an answer takes the place of all of it.
/// </summary>
public partial class Main : Control
{
    private static readonly CultureInfo Dutch = CultureInfo.GetCultureInfo("nl-NL");

    private LauncherCore? _core;
    private CancellationTokenSource? _work;
    private Process? _game;
    private bool _offline, _searching;
    private InstallProgress _progress;
    private string _message = "", _messageIcon = "info";
    private bool _bad;

    private Control _header = null!, _pages = null!, _bar = null!, _dialog = null!;
    private Control _playPage = null!, _newsPage = null!, _settingsPage = null!, _noteCard = null!;
    private readonly List<Button> _tabs = [];
    private int _tab;
    private OptionButton _versions = null!;
    private Button _play = null!, _other = null!, _remove = null!, _cancel = null!, _refresh = null!, _restore = null!, _logs = null!;
    // the game of this version stopped with an error: offer where it wrote what happened
    private bool _crashed, _logged, _openGl;
    private Version? _running;
    private DateTime _startedAt;
    private CheckBox _check = null!, _old = null!;
    // a newer launcher: a card on the first tab with one button
    private Control _updateCard = null!;
    private Label _updateNote = null!;
    private Button _update = null!, _byHand = null!;
    private bool _updateFailed;
    private string _program = OS.GetExecutablePath();
    private Label _status = null!, _note = null!, _newsTitle = null!;
    private TextureRect _statusIcon = null!;
    private VBoxContainer _news = null!;
    private ProgressBar _progressBar = null!;
    // index 0 of the list is "Nieuwste"
    private readonly List<Version?> _items = [];

    private static string T(string key, params object[] values) => LauncherTexts.Get("launcher." + key, values);

    private static Version? Own => ReleaseList.Parse(ProjectSettings.GetSetting("application/config/version").AsString());

    public override void _Ready()
    {
        var platform = OS.GetName() switch { "Windows" => Platform.Windows, "macOS" => Platform.MacOS, _ => Platform.Linux };
        DisplayServer.WindowSetTitle(T("window"));
        // an ordinary window of the system; the content scales along with it
        GetWindow().MinSize = new Vector2I(900, 560);
        Build();
        try
        {
            var home = LauncherCore.DefaultHome(platform);
            var origin = Origin.GitHub;
            var userData = SaveGuard.UserData(platform);
            string? oldProfile = null;
#if TOOLS
            (origin, userData, oldProfile) = Demo.Places(home, origin, userData);
            _program = Demo.Program(_program);
#endif
            _core = new LauncherCore(home, userData, platform, origin, oldProfile);
            SetupPrivacy(userData);
        }
        catch (Exception e)
        {
            Report(e);
            _play.Visible = _versions.Disabled = false;
            ShowMessage();
            return;
        }
        _check.SetPressedNoSignal(_core.State.CheckOnOpen);
        _old.SetPressedNoSignal(_core.State.ShowOld);
        Try(() => _updateFailed = Own is { } own && _core.UpdateFailed(own, _program));
        if (_updateFailed) Say(T("error.update"), "x-circle", true);
        Redraw();
        AskPrivacy();
        if (_core.State.CheckOnOpen) Search();
#if TOOLS
        Demo.Act(this);
#endif
    }

    public override void _Process(double delta)
    {
        if (_work is not null && _progress.Total > 0) ShowProgress();
        if (_game is not { HasExited: true } game) return;
        var code = game.ExitCode;
        var failed = code != 0;
        _game = null;
        if (failed)
        {
            DisplayServer.WindowSetMode(DisplayServer.WindowMode.Windowed);
            _crashed = _logged;
            Say(T("failed", code), "x-circle", true);
            Redraw();
            // the JavaScript game keeps no log to tell from
            if (_logged && _running is { } version) ShowCrash(version, code);
        }
        else GetTree().Quit();
    }

    public override void _UnhandledKeyInput(InputEvent @event)
    {
        if (!_dialog.Visible || !@event.IsActionPressed("ui_cancel")) return;
        GetViewport().SetInputAsHandled();
        Redraw();
    }

    public override void _ExitTree()
    {
        _work?.Cancel();
        _core?.Dispose();
        _telemetry?.Flush(TimeSpan.FromSeconds(1.5));
    }

    private void Say(string message, string icon = "info", bool bad = false)
    {
        (_message, _messageIcon, _bad) = (message, icon, bad);
        ShowMessage();
    }

    private void ShowMessage()
    {
        _status.Text = _message;
        _status.Visible = _message.Length > 0;
        _status.AddThemeColorOverride("font_color", _bad ? Look.Red : Look.Ink);
        _statusIcon.Texture = Gde.Game.Ui.Icons.Get(_messageIcon, 22, _bad ? Look.Red : Look.Ink);
        _statusIcon.Visible = _status.Visible;
    }

    private async void Search()
    {
        if (_searching || _core is null) return;
        _searching = true;
        Say(T("searching"), "magnifying-glass");
        _refresh.Disabled = true;
        try
        {
            await _core.Refresh();
            _offline = false;
            Say(_updateFailed ? T("error.update") : "", _updateFailed ? "x-circle" : "info", _updateFailed);
        }
        catch (LauncherException e)
        {
            _offline = true;
            Say(e.Reason == "limit" ? T("error.limit") : Offline());
        }
        _searching = false;
        _refresh.Disabled = false;
        if (!_dialog.Visible) Redraw();
    }

    private string Offline() => T(_core!.Installer.Installed().Count > 0 ? "offline" : "offline.none");

    /// <summary>Puts everything in line with what is installed and known, and closes a dialog.</summary>
    private void Redraw()
    {
        CloseDialog();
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
        // the old game stays out of the list unless asked for; what is installed or chosen is always there
        foreach (var version in all.Where(v => !ReleaseList.IsOld(v) || _core.State.ShowOld || v == chosen || installed.Any(i => i.Version == v)))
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
        var playable = plan.Installed || plan.Release is not null;
        // with nothing to play and no connection the one thing left is to look again
        _play.Visible = playable || _offline && !busy;
        _play.Disabled = busy || _searching;
        _play.Text = !playable ? T("refresh")
            : plan.Installed ? T("play") : T(plan.Fallback is not null && chosen is null ? "update" : "install", Readable(plan.Release?.Bytes ?? 0));
        Look.Icon(_play, playable ? "play" : "magnifying-glass", 28);
        _play.AddThemeFontSizeOverride("font_size", plan.Installed ? 36 : 22);
        _other.Visible = !plan.Installed && plan.Fallback is not null && !busy;
        _other.Text = plan.Fallback is null ? "" : T("play.other", plan.Fallback.ToString(3));
        _remove.Visible = plan.Installed && !busy;
        _remove.Text = T("remove", target);
        _restore.Visible = !busy && _core.OldProfile.List().Count > 0;
        _logs.Visible = _crashed && !busy;
        _versions.Disabled = busy;
        _cancel.Visible = _work is not null;
        _progressBar.Visible = _work is not null;

        // one line about the chosen version, unless something else is going on
        var record = installed.FirstOrDefault(i => i.Version == plan.Target).Record;
        var old = plan.Target is not null && ReleaseList.IsOld(plan.Target);
        var note = old ? T(plan.Target < ReleaseList.FirstWithOwnProfile ? "old.note.empty" : "old.note") : record?.Protocol is { } p ? T("protocol", p) : T("protocol.unknown");
        if (!old && plan.Target is not null && latest is not null && plan.Target < latest) note += " " + T("older");
        _note.Text = plan.Target is null ? "" : note;
        _noteCard.Visible = plan.Target is not null;
        var offer = _core.Update(Own);
        var byHand = SelfUpdate.Kind(_core.Platform, _program) == UpdateKind.Manual;
        _updateCard.Visible = offer is not null || _updateFailed;
        _updateNote.Text = offer is null ? T("update.failed") : T("update.available", offer.Version.ToString(3));
        _update.Visible = offer is not null && !byHand && !busy;
        _byHand.Visible = byHand || _updateFailed;
        if (!_play.Visible && !busy && !_offline && !_searching && _message.Length == 0) Say(T("none"));
        else if (_message.Length == 0 && !busy && plan.Target is not null)
            Say(plan.Installed ? T("installed.yes", target) : T("installed.none"), plan.Installed ? "check" : "info");
        ShowNews(plan.Target);
        ShowMessage();
        if (GetViewport().GuiGetFocusOwner() is not { } focus || !focus.IsVisibleInTree() || focus is BaseButton { Disabled: true })
            if (_cancel.Visible) _cancel.GrabFocus();
            else if (_play.Visible && !_play.Disabled) _play.GrabFocus();
            else _tabs[_tab].GrabFocus();
    }

    private void ShowNews(Version? target)
    {
        var release = _core!.Releases.FirstOrDefault(r => r.Version == target) ?? _core.Releases.FirstOrDefault(r => !r.Old);
        foreach (var child in _news.GetChildren()) child.QueueFree();
        _newsTitle.Text = release is { News.Count: > 0 } ? T("news.title", release.Version.ToString(3)) : T("tab.news");
        if (release is not { News.Count: > 0 })
        {
            Look.Text(_news, T("news.none"));
            return;
        }
        foreach (var point in release.News)
        {
            var row = Look.Row(_news);
            var mark = Look.Picture("caret-right", 16, Look.Green);
            mark.SizeFlagsVertical = SizeFlags.ShrinkBegin;
            row.AddChild(mark);
            Look.Text(row, point).SizeFlagsHorizontal = SizeFlags.ExpandFill;
        }
    }

    private void ShowTab(int index)
    {
        _tab = index;
        for (var i = 0; i < _tabs.Count; i++) _tabs[i].SetPressedNoSignal(i == index);
        _playPage.Visible = index == 0;
        _newsPage.Visible = index == 1;
        _settingsPage.Visible = index == 2;
    }

    private void Play()
    {
        var plan = _core!.Plan();
        if (!plan.Installed && plan.Release is null) Search();
        else if (plan.Target is null) return;
        else if (plan.Installed) AfterWarning(plan.Target, () => Start(plan.Target));
        else if (plan.Release is { } release) AfterWarning(plan.Target, () => AfterUnsigned(() => Install(release)));
    }

    /// <summary>Before the first install: what the system may ask, since nothing is signed with a paid certificate.</summary>
    private void AfterUnsigned(Action then)
    {
        if (_core!.State.UnsignedRead)
        {
            then();
            return;
        }
        var (body, buttons) = OpenDialog(T("unsigned.title"), "info");
        Look.Text(body, T("unsigned.text"));
        Look.Text(body, T("unsigned." + _core.Platform switch { Platform.Windows => "windows", Platform.MacOS => "mac", _ => "linux" }));
        Look.Button(buttons, T("no"), Redraw);
        var accept = Look.Button(buttons, T("unsigned.accept"), () =>
        {
            Try(_core.AcknowledgeUnsigned);
            Redraw();
            if (_core.State.UnsignedRead) then();
        });
        Look.Primary(accept);
        accept.GrabFocus();
    }

    /// <summary>An old version shows its warning once, before anything happens.</summary>
    private void AfterWarning(Version version, Action then)
    {
        if (!_core!.NeedsWarning(version))
        {
            then();
            return;
        }
        var (body, buttons) = OpenDialog(T("old.title"), "info");
        Look.Text(body, T(version < ReleaseList.FirstWithOwnProfile ? "old.warning.empty" : "old.warning", version.ToString(3)));
        Look.Button(buttons, T("no"), Redraw);
        var accept = Look.Button(buttons, T("old.accept"), () =>
        {
            Try(() => _core.Acknowledge(version));
            Redraw();
            if (!_core.NeedsWarning(version)) then();
        });
        Look.Primary(accept);
        accept.GrabFocus();
    }

    private void AskRemove()
    {
        if (_core?.Plan().Target is not { } version) return;
        var (body, buttons) = OpenDialog(T("remove", version.ToString(3)), "x-circle");
        Look.Text(body, T("remove.confirm", version.ToString(3)));
        Look.Button(buttons, T("no"), Redraw).CallDeferred(Control.MethodName.GrabFocus);
        Look.Danger(Look.Button(buttons, T("yes"), () =>
        {
            Say("");
            Try(() => _core.Remove(version));
            Redraw();
        }));
    }

    private void ShowBackups()
    {
        var (body, buttons) = OpenDialog(T("old.restore"), "floppy-disk");
        Look.Text(body, T("old.restore.text"));
        var names = _core!.OldProfile.List();
        var list = new OptionButton { CustomMinimumSize = new Vector2(0, 46), AccessibilityName = T("old.restore") };
        foreach (var name in names)
            list.AddItem(T("old.restore.item", OldProfile.MadeAt(name)?.ToString("d MMMM yyyy, HH:mm", Dutch) ?? name));
        body.AddChild(list);
        Look.Button(buttons, T("no"), Redraw);
        var yes = Look.Button(buttons, T("old.restore.yes"), () =>
        {
            var index = list.Selected;
            if (index < 0 || index >= names.Count) return;
            try
            {
                _core.OldProfile.Restore(names[index]);
                Say(T("old.restored"), "check");
            }
            catch (LauncherException e)
            {
                Report(e);
            }
            Redraw();
        });
        Look.Primary(yes);
        list.GrabFocus();
    }

    private async void Install(Release release)
    {
        _work = new CancellationTokenSource();
        _progress = default;
        Say("");
        ShowTab(0);
        Redraw();
        var timer = InstallStarted(release.Version);
        try
        {
            var token = _work.Token;
            await Task.Run(() => _core!.Installer.Install(release, p => { _progress = p; timer.Step(p.Step); }, token), token);
            InstallDone(timer);
            _work = null;
            Redraw();
            Start(release.Version);
            return;
        }
        catch (OperationCanceledException)
        {
            Say(T("stopped"));
        }
        catch (Exception e)
        {
            InstallFailed(timer, e);
            Report(e);
        }
        _work = null;
        Redraw();
    }

    private void Start(Version version, bool openGl = false)
    {
        try
        {
            (_running, _openGl, _startedAt) = (version, openGl, DateTime.UtcNow);
            _game = _core!.Start(version, openGl);
            // the JavaScript game keeps no such files
            (_logged, _crashed) = (!ReleaseList.IsOld(version), false);
            Say(T("started"), "check");
            GameStarted(version);
            // stays around, out of the way, to tell when the game stops at once
            DisplayServer.WindowSetMode(DisplayServer.WindowMode.Minimized);
        }
        catch (Exception e)
        {
            Report(e);
            Redraw();
            // the system refused the program, or part of it is gone
            if (e is LauncherException { Reason: "start" or "incomplete" } && !ReleaseList.IsOld(version))
                ShowCrash(version, null, (e.InnerException as System.ComponentModel.Win32Exception)?.NativeErrorCode);
            return;
        }
        Redraw();
    }

    private async void UpdateLauncher()
    {
        if (_work is not null || _game is not null || _core?.Update(Own) is not { } offer) return;
        _work = new CancellationTokenSource();
        _progress = default;
        _updateFailed = false;
        Say("");
        Redraw();
        try
        {
            var token = _work.Token;
            await Task.Run(() => _core.UpdateLauncher(offer, _program, p => _progress = p, token), token);
            // the new launcher, or its setup, is on its way
            GetTree().Quit();
            return;
        }
        catch (OperationCanceledException)
        {
            Say(T("update.stopped"));
        }
        catch (Exception e)
        {
            _updateFailed = true;
            Report(e);
        }
        _work = null;
        Redraw();
    }

    private void Report(Exception e)
    {
        GD.PrintErr(e.ToString());
        var reason = e switch
        {
            LauncherException l => l.Reason,
            IOException io when LauncherException.Full(io) => "space",
            IOException or UnauthorizedAccessException => "disk",
            _ => "start",
        };
        Say(T("error." + reason), "x-circle", true);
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

    private void ShowProgress()
    {
        var p = _progress;
        _progressBar.Value = 100.0 * p.Done / p.Total;
        Say(p.Step switch { "download" => T("download", Readable(p.Done), Readable(p.Total)), "check" => T("check.step"), _ => T("unpack") }, "clock");
    }

    private static string Readable(long bytes) => bytes >= 1_000_000_000
        ? (bytes / 1e9).ToString("0.0", Dutch) + " GB"
        : (bytes / 1_000_000) + " MB";

    private (VBoxContainer Body, HBoxContainer Buttons) OpenDialog(string title, string icon)
    {
        CloseDialog();
        // the dialog takes the place of the screen, so nothing behind it has the focus or a second yellow button
        _pages.Visible = _bar.Visible = _header.Visible = false;
        _dialog.Visible = true;
        var center = new CenterContainer();
        center.SetAnchorsPreset(LayoutPreset.FullRect);
        _dialog.AddChild(center);
        var card = new PanelContainer { CustomMinimumSize = new Vector2(640, 0) };
        card.AddThemeStyleboxOverride("panel", Look.Box(Look.Paper, 6, 3, 22));
        center.AddChild(card);
        var column = Look.Column(card, 16);
        var head = Look.Row(column);
        head.AddChild(Look.Picture(icon, 30, Look.Green));
        head.AddChild(Look.Title(title, 34));
        var body = Look.Column(column);
        var buttons = Look.Row(column, 16);
        buttons.Alignment = BoxContainer.AlignmentMode.End;
        return (body, buttons);
    }

    private void CloseDialog()
    {
        _dialog.Visible = false;
        foreach (var child in _dialog.GetChildren())
        {
            _dialog.RemoveChild(child);
            child.QueueFree();
        }
        _pages.Visible = _bar.Visible = _header.Visible = true;
    }

    private static PanelContainer Band(Color fill, Side edge, int margin)
    {
        var band = new PanelContainer();
        var box = new StyleBoxFlat { BgColor = fill, BorderColor = Look.Ink };
        box.SetBorderWidth(edge, 3);
        box.SetContentMarginAll(margin);
        box.ContentMarginLeft = box.ContentMarginRight = margin + 10;
        band.AddThemeStyleboxOverride("panel", box);
        return band;
    }

    private static PanelContainer Card()
    {
        var card = new PanelContainer();
        card.AddThemeStyleboxOverride("panel", Look.Box(Look.Paper, 5, 2, 16));
        return card;
    }

    private void Build()
    {
        Theme = Look.Theme();
        var back = new ColorRect { Color = Look.Green };
        back.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(back);
        if (ResourceLoader.Exists("res://branding/vismarkt.jpg"))
        {
            var picture = new TextureRect
            {
                Texture = GD.Load<Texture2D>("res://branding/vismarkt.jpg"),
                ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
                StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered,
                AccessibilityName = "",
            };
            picture.SetAnchorsPreset(LayoutPreset.FullRect);
            AddChild(picture);
        }

        var screen = new VBoxContainer();
        screen.SetAnchorsPreset(LayoutPreset.FullRect);
        screen.AddThemeConstantOverride("separation", 0);
        AddChild(screen);
        BuildHeader(screen);
        BuildPages(screen);
        BuildBar(screen);

        _dialog = new ColorRect { Color = new Color(Look.Ink, 0.6f), Visible = false };
        _dialog.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(_dialog);
        ShowTab(0);
    }

    private void BuildHeader(Container screen)
    {
        var band = Band(Look.Paper, Side.Bottom, 10);
        _header = band;
        screen.AddChild(band);
        var row = Look.Row(band, 14);
        if (ResourceLoader.Exists("res://branding/splash.png"))
            row.AddChild(new TextureRect
            {
                Texture = GD.Load<Texture2D>("res://branding/splash.png"),
                ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
                StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered,
                CustomMinimumSize = new Vector2(68, 68),
                AccessibilityName = T("title"),
            });
        var words = Look.Column(row, -4);
        words.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        words.AddChild(Look.Title(T("title"), 36, Look.Green));
        words.AddChild(Look.Title($"{T("subtitle")} · {T("name")}", 21));
        row.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill });
        foreach (var (key, icon) in new[] { ("tab.play", "play"), ("tab.news", "newspaper"), ("tab.settings", "sliders-horizontal") })
        {
            var index = _tabs.Count;
            var tab = Look.Button(row, T(key), () => ShowTab(index), icon);
            tab.ToggleMode = true;
            tab.SizeFlagsVertical = SizeFlags.ShrinkCenter;
            // green is where you are, with a pressed look next to the colour
            var here = Look.Box(Look.Green, 1);
            tab.AddThemeStyleboxOverride("pressed", here);
            tab.AddThemeStyleboxOverride("hover_pressed", here);
            foreach (var name in new[] { "font_pressed_color", "font_hover_pressed_color" }) tab.AddThemeColorOverride(name, Look.Paper);
            tab.Toggled += on => tab.Icon = Gde.Game.Ui.Icons.Get(icon, 22, on ? Look.Paper : Look.Ink);
            _tabs.Add(tab);
        }
    }

    private void BuildPages(Container screen)
    {
        var margin = new MarginContainer { SizeFlagsVertical = SizeFlags.ExpandFill };
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) margin.AddThemeConstantOverride(side, 24);
        _pages = margin;
        screen.AddChild(margin);

        // Spelen: the picture, with one note about the chosen version
        var play = new VBoxContainer { Alignment = BoxContainer.AlignmentMode.End };
        _playPage = play;
        margin.AddChild(play);
        var update = Card();
        update.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        _updateCard = update;
        update.Visible = false;
        play.AddChild(update);
        var updateRow = Look.Row(update, 16);
        updateRow.AddChild(Look.Picture("info", 24, Look.Green));
        _updateNote = Look.Text(updateRow);
        _updateNote.CustomMinimumSize = new Vector2(360, 0);
        _updateNote.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        _update = Look.Button(updateRow, T("update.now"), UpdateLauncher, null, 44);
        _byHand = Look.Button(updateRow, T("update.byhand"), () => OS.ShellOpen(SelfUpdate.Page), null, 44);
        var note = Card();
        note.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        _noteCard = note;
        play.AddChild(note);
        var noteRow = Look.Row(note);
        noteRow.AddChild(Look.Picture("users", 24, Look.Green));
        _note = Look.Text(noteRow);
        _note.CustomMinimumSize = new Vector2(520, 0);

        var news = Card();
        _newsPage = news;
        margin.AddChild(news);
        var newsColumn = Look.Column(news);
        _newsTitle = Look.Title("", 32);
        newsColumn.AddChild(_newsTitle);
        var scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FocusMode = FocusModeEnum.All };
        newsColumn.AddChild(scroll);
        _news = Look.Column(scroll, 10);
        _news.SizeFlagsHorizontal = SizeFlags.ExpandFill;

        var settings = Card();
        settings.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        settings.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        settings.CustomMinimumSize = new Vector2(600, 0);
        _settingsPage = settings;
        margin.AddChild(settings);
        var column = Look.Column(settings, 14);
        column.AddChild(Look.Title(T("tab.settings"), 32));
        _check = new CheckBox { Text = T("check"), ButtonPressed = true, CustomMinimumSize = new Vector2(0, 44) };
        _check.Toggled += on => Try(() => _core?.CheckOnOpen(on));
        column.AddChild(_check);
        _old = new CheckBox { Text = T("old.show"), CustomMinimumSize = new Vector2(0, 44) };
        _old.Toggled += on =>
        {
            Try(() => _core?.ShowOld(on));
            Redraw();
        };
        column.AddChild(_old);
        _refresh = Look.Button(column, T("refresh"), () => { ShowTab(0); Search(); }, "magnifying-glass");
        _restore = Look.Button(column, T("old.restore"), ShowBackups, "floppy-disk");
        _remove = Look.Button(column, "", AskRemove, "x-circle");
        foreach (var button in new[] { _refresh, _restore, _remove }) button.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        PrivacySwitches(column);
        Look.Text(column, T("privacy"), Look.SoftInk).AddThemeFontSizeOverride("font_size", 16);
        var own = ProjectSettings.GetSetting("application/config/version").AsString();
        Look.Text(column, T("own.version", own), Look.SoftInk).AddThemeFontSizeOverride("font_size", 16);
    }

    private void BuildBar(Container screen)
    {
        var band = Band(Look.Paper, Side.Top, 16);
        _bar = band;
        screen.AddChild(band);
        var row = Look.Row(band, 24);

        var version = Look.Column(row, 4);
        version.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        version.AddChild(new Label { Text = T("version") });
        _versions = new OptionButton { CustomMinimumSize = new Vector2(320, 48), AccessibilityName = T("version"), FitToLongestItem = false };
        _versions.ItemSelected += index =>
        {
            Try(() => _core!.Choose(_items[(int)index]));
            Say(_offline ? Offline() : "");
            Redraw();
        };
        version.AddChild(_versions);

        var middle = Look.Column(row, 8);
        middle.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        middle.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        var line = Look.Row(middle, 10);
        _statusIcon = Look.Picture("info", 22);
        line.AddChild(_statusIcon);
        _status = Look.Text(line);
        _status.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _status.AccessibilityLive = AccessibilityServer.AccessibilityLiveMode.Polite;
        _progressBar = new ProgressBar { Visible = false, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 20), AccessibilityName = T("version") };
        middle.AddChild(_progressBar);
        _cancel = Look.Button(middle, T("cancel"), () => _work?.Cancel(), "x", 38);
        _cancel.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;

        var actions = Look.Column(row, 10);
        actions.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        _play = Look.Button(actions, "", Play, null, 76);
        _play.CustomMinimumSize = new Vector2(280, 76);
        Look.Primary(_play);
        _other = Look.Button(actions, "", () => { if (_core!.Plan().Fallback is { } v) AfterWarning(v, () => Start(v)); }, null, 38);
        _logs = Look.Button(actions, T("logs"), () => OS.ShellOpen(_core!.GameFolder), "newspaper", 38);
        _logs.Visible = false;
    }
}
