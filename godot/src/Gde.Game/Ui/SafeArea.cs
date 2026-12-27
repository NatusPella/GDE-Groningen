using Gde.Settings;
using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>How far in from the screen edge: past the notch, plus the player's HUD margin, plus the HUD edge.</summary>
public enum Inset { Device, Hud, Edge }

/// <summary>Keeps controls inside the safe part of the screen, in design units.</summary>
public static class SafeArea
{
    private static (float Left, float Top, float Right, float Bottom) _device;
    private static float _edge = 24, _extra;

    public static event Action? Changed;

    public static void Update(Window window, GameSettings settings)
    {
        var size = window.Size;
        var scale = ScreenLayout.Scale(size.X, size.Y, settings.UiScale);
        // on a desktop the safe area is the desktop without the task bar, which a full screen covers anyway
        var device = default((double Left, double Top, double Right, double Bottom));
        if (OS.HasFeature("mobile") || DisplayServer.GetDisplayCutouts().Count > 0)
        {
            var safe = DisplayServer.GetDisplaySafeArea();
            device = ScreenLayout.Insets((window.Position.X, window.Position.Y, size.X, size.Y),
                (safe.Position.X, safe.Position.Y, safe.Size.X, safe.Size.Y));
        }
        var next = (((float)(device.Left / scale), (float)(device.Top / scale), (float)(device.Right / scale), (float)(device.Bottom / scale)),
            (float)ScreenLayout.HudEdge(size.X, size.Y, scale), (float)ScreenLayout.HudExtra(size.X, size.Y, scale, settings.HudMargin, settings.HudAutoWide));
        if (next == (_device, _edge, _extra)) return;
        (_device, _edge, _extra) = next;
        Changed?.Invoke();
    }

    public static (float Left, float Top, float Right, float Bottom) Margins(Inset inset)
    {
        var more = inset switch { Inset.Edge => _edge + _extra, Inset.Hud => _extra, _ => 0 };
        return (_device.Left + more, _device.Top + more, _device.Right + more, _device.Bottom + more);
    }

    /// <summary>Fills the parent minus the margins, and follows changes while the control is in the tree.</summary>
    public static void Keep(Control control, Inset inset)
    {
        void Place()
        {
            var m = Margins(inset);
            control.SetAnchorsPreset(Control.LayoutPreset.FullRect);
            (control.OffsetLeft, control.OffsetTop, control.OffsetRight, control.OffsetBottom) = (m.Left, m.Top, -m.Right, -m.Bottom);
        }
        Follow(control, Place);
    }

    /// <summary>The same for a margin container, on top of its own padding.</summary>
    public static void Pad(MarginContainer container, Inset inset, int padding = 0)
    {
        void Place()
        {
            var m = Margins(inset);
            foreach (var (side, value) in new[] { ("margin_left", m.Left), ("margin_top", m.Top), ("margin_right", m.Right), ("margin_bottom", m.Bottom) })
                container.AddThemeConstantOverride(side, padding + (int)value);
        }
        Follow(container, Place);
    }

    private static void Follow(Control control, Action place)
    {
        place();
        Changed += place;
        control.TreeExiting += Stop;
        void Stop()
        {
            Changed -= place;
            control.TreeExiting -= Stop;
        }
    }
}
