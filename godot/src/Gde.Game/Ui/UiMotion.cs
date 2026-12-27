using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// The movement of the interface (ds-motion.css, ds-micro.css): short, on the 80/150/250 ms steps, with Tween.
/// With reduced motion or calm print everything is simply there.
/// </summary>
public static class UiMotion
{
    public const double Quick = 0.08, Normal = 0.15, Slow = 0.25;

    public static bool Still { get; set; }

    /// <summary>Fades in and grows the last bit. Containers keep their own positions, so only alpha and scale move.</summary>
    public static void Appear(Control control, double seconds = Normal, float from = 0.96f, double delay = 0)
    {
        if (Still || !control.IsInsideTree()) return;
        control.Modulate = new Color(control.Modulate, 0);
        control.PivotOffset = control.Size / 2;
        control.Scale = new Vector2(from, from);
        var tween = control.CreateTween().SetParallel().SetTrans(Tween.TransitionType.Cubic).SetEase(Tween.EaseType.Out);
        tween.TweenProperty(control, "modulate:a", 1.0, seconds).SetDelay(delay);
        tween.TweenProperty(control, "scale", Vector2.One, seconds).SetDelay(delay);
    }

    /// <summary>A card that becomes visible appears; a card that stays is left alone.</summary>
    public static void Show(Control control, bool visible, double seconds = Normal)
    {
        if (control.Visible == visible) return;
        control.Visible = visible;
        if (visible) Appear(control, seconds, 0.92f);
    }

    /// <summary>A short swell for something that changed.</summary>
    public static void Bump(Control control)
    {
        if (Still || !control.IsInsideTree()) return;
        control.PivotOffset = control.Size / 2;
        var tween = control.CreateTween().SetTrans(Tween.TransitionType.Cubic);
        tween.TweenProperty(control, "scale", new Vector2(1.08f, 1.08f), Quick);
        tween.TweenProperty(control, "scale", Vector2.One, Normal);
    }

    /// <summary>The button gives way under the finger or the key.</summary>
    public static void Pressable(BaseButton button)
    {
        button.ButtonDown += () => Scale(0.96f);
        button.ButtonUp += () => Scale(1);
        void Scale(float to)
        {
            if (Still || !button.IsInsideTree()) return;
            button.PivotOffset = button.Size / 2;
            button.CreateTween().TweenProperty(button, "scale", new Vector2(to, to), Quick);
        }
    }

    /// <summary>An amount that runs to its new value.</summary>
    public static Tween? Count(Control owner, long from, long to, Action<long> show)
    {
        if (Still || !owner.IsInsideTree() || from == to)
        {
            show(to);
            return null;
        }
        var tween = owner.CreateTween().SetTrans(Tween.TransitionType.Cubic).SetEase(Tween.EaseType.Out);
        tween.TweenMethod(Callable.From((float part) => show(from + (long)((to - from) * (double)part))), 0f, 1f, 0.6);
        return tween;
    }
}
