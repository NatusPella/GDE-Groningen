using Gde.Launcher;
using Godot;

namespace Gde.LauncherApp;

/// <summary>
/// One screen for every size: a phone upright or on its side, and a window the player drags as he likes. Nothing is
/// built anew when the size changes, so a dialog and a running download stay as they are.
/// </summary>
public partial class Main
{
    // in units of the screen: a point of a phone (160 per inch), a pixel of a desktop at 100%
    private const float NarrowBelow = 840, ShortBelow = 520;
    private const int MinWidth = 400, MinHeight = 560, FirstWidth = 1100, FirstHeight = 660;

    // touch: a phone. phone: the Android launcher, also when the editor only shows what it looks like
    private bool _touch, _phone, _narrow, _short;
    private float _scale = 1;
    private string _windowFile = "";
    private WindowPlace? _place;

    private MarginContainer _safe = null!, _margin = null!, _dialogSafe = null!;
    private BoxContainer _headerRow = null!, _barRow = null!, _tabRow = null!;
    private Control _versionBox = null!, _actions = null!, _brand = null!;
    private TextureRect? _logo;
    private Label _subtitle = null!, _titleLabel = null!;
    private Button _versionButton = null!;

    private static float SystemScale()
    {
#if TOOLS
        if (Demo.Scale is { } set) return set;
#endif
        var screen = DisplayServer.WindowGetCurrentScreen();
        return OS.GetName() switch
        {
            "Android" => DisplayServer.ScreenGetDpi(screen) / 160f,
            "macOS" => DisplayServer.ScreenGetScale(screen),
            _ => Math.Max(1, DisplayServer.ScreenGetDpi(screen) / 96f),
        };
    }

    private void SetUpWindow(string home)
    {
        var window = GetWindow();
        _scale = SystemScale();
        window.ContentScaleFactor = _scale;
        window.SizeChanged += Reflow;
        if (_touch) return;
        _windowFile = Path.Combine(home, "window.json");
#if TOOLS
        if (Demo.Window(window, _scale)) return;
#endif
        var screens = Enumerable.Range(0, DisplayServer.GetScreenCount()).OrderByDescending(i => i == DisplayServer.GetPrimaryScreen())
            .Select(i => DisplayServer.ScreenGetUsableRect(i)).Select(r => new Area(r.Position.X, r.Position.Y, r.Size.X, r.Size.Y)).ToList();
        if (screens.Count == 0) return;
        int Pixels(int units) => (int)(units * _scale);
        var place = WindowPlace.Fit(WindowPlace.Load(_windowFile), screens, Pixels(FirstWidth), Pixels(FirstHeight), Pixels(MinWidth), Pixels(MinHeight));
        window.MinSize = new Vector2I(Math.Min(Pixels(MinWidth), place.Width), Math.Min(Pixels(MinHeight), place.Height));
        window.Size = new Vector2I(place.Width, place.Height);
        window.Position = new Vector2I(place.X, place.Y);
        _place = place;
        if (place.Maximized) window.Mode = Window.ModeEnum.Maximized;
    }

    /// <summary>The place to come back to: what the window is when it is not maximized or out of the way.</summary>
    private void NotePlace()
    {
        if (_touch || _place is null) return;
        var window = GetWindow();
        if (window.Mode == Window.ModeEnum.Maximized) _place = _place with { Maximized = true };
        else if (window.Mode == Window.ModeEnum.Windowed)
            _place = new WindowPlace(window.Position.X, window.Position.Y, window.Size.X, window.Size.Y);
    }

    private void SavePlace()
    {
        NotePlace();
        if (_windowFile.Length > 0) _place?.Save(_windowFile);
    }

    private void Reflow()
    {
        // a window dragged to a screen with another scale
        if (SystemScale() is var scale && Math.Abs(scale - _scale) > 0.01f)
        {
            _scale = scale;
            GetWindow().ContentScaleFactor = scale;
        }
        NotePlace();
        // the notch, the camera and the bars of the system
        var window = DisplayServer.WindowGetSize();
        var safe = _touch ? DisplayServer.GetDisplaySafeArea() : new Rect2I(Vector2I.Zero, window);
        var left = Math.Max(0, safe.Position.X) / _scale;
        var top = Math.Max(0, safe.Position.Y) / _scale;
        var right = Math.Max(0, window.X - safe.End.X) / _scale;
        var bottom = Math.Max(0, window.Y - safe.End.Y) / _scale;
        foreach (var margin in new[] { _safe, _dialogSafe })
        {
            margin.AddThemeConstantOverride("margin_left", (int)left);
            margin.AddThemeConstantOverride("margin_top", (int)top);
            margin.AddThemeConstantOverride("margin_right", (int)right);
            margin.AddThemeConstantOverride("margin_bottom", (int)bottom);
        }

        var room = GetViewportRect().Size - new Vector2(left + right, top + bottom);
        _narrow = room.X < NarrowBelow;
        _short = room.Y < ShortBelow;
        _headerRow.Vertical = _barRow.Vertical = _narrow;
        _titleLabel.AddThemeFontSizeOverride("font_size", _narrow || _short ? 28 : 36);
        _subtitle.Visible = !_short;
        _subtitle.AddThemeFontSizeOverride("font_size", _narrow ? 18 : 21);
        if (_logo is not null) _logo.CustomMinimumSize = Vector2.One * (_narrow || _short ? 44 : 68);
        _brand.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _tabRow.SizeFlagsHorizontal = _narrow ? SizeFlags.Fill : SizeFlags.ShrinkEnd;
        foreach (var tab in _tabs)
        {
            tab.SizeFlagsHorizontal = _narrow ? SizeFlags.ExpandFill : SizeFlags.ShrinkCenter;
            tab.AddThemeFontSizeOverride("font_size", _narrow ? 19 : 22);
        }
        TabIcons();
        var edge = _narrow || _short ? 12 : 24;
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) _margin.AddThemeConstantOverride(side, edge);
        _versionBox.CustomMinimumSize = new Vector2(_narrow ? 0 : _short ? 240 : 320, 0);
        _actions.SizeFlagsHorizontal = _narrow ? SizeFlags.Fill : SizeFlags.ShrinkEnd;
        _play.CustomMinimumSize = new Vector2(_narrow ? 0 : _short ? 240 : 280, _short || _narrow ? 60 : 76);
        // a narrow window gives the button the width it has
        _play.ClipText = _narrow;
        FitBar();
        FitDialog();
    }

    // a phone on its side has no room for the bar under the news and the settings
    private void FitBar() => _bar.Visible = !_short || _tab == 0 || _work is not null;

    private void TabIcons()
    {
        string[] icons = ["play", "newspaper", "sliders-horizontal"];
        for (var i = 0; i < _tabs.Count; i++)
            // three words fill a narrow screen
            _tabs[i].Icon = _narrow ? null : Gde.Game.Ui.Icons.Get(icons[i], 22, _tabs[i].ButtonPressed ? Look.Paper : Look.Ink);
    }

    private void FitDialog()
    {
        if (_card is null || !IsInstanceValid(_card)) return;
        var room = GetViewportRect().Size.X - _dialogSafe.GetThemeConstant("margin_left") - _dialogSafe.GetThemeConstant("margin_right");
        _card.CustomMinimumSize = new Vector2(Math.Min(640, room - 24), 0);
        _cardButtons.Vertical = room < 520;
    }
}
