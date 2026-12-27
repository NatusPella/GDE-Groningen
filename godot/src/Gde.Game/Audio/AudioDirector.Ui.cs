using Godot;

namespace Gde.Game.Audio;

/// <summary>
/// The sounds of menus and screens. Every button and slider that enters the tree gets them, so screens do not have to
/// ask. They play on their own bus: an open menu muffles the world, not itself.
/// </summary>
public sealed partial class AudioDirector
{
    private const string UiBus = "GdeUi";
    private const double SliderGap = 0.08;

    private int _uiBus;
    private double _lastTick;

    private void SetupUi()
    {
        _uiBus = AudioServer.GetBusIndex(UiBus);
        GetTree().NodeAdded += Listen;
        // a tick when keys or the pad move the focus; a pointer has its own sound
        GetViewport().GuiFocusChanged += _ =>
        {
            if (Input.IsActionPressed("ui_up") || Input.IsActionPressed("ui_down") || Input.IsActionPressed("ui_left") || Input.IsActionPressed("ui_right"))
                UiSound($"ui_button_hover_{_random.Next(2)}");
        };
    }

    private void Listen(Node node)
    {
        switch (node)
        {
            case BaseButton { ToggleMode: true } toggle:
                toggle.Toggled += on => UiSound(on ? "ui_toggle_on" : "ui_toggle_off_0");
                break;
            case TabContainer tabs:
                tabs.TabChanged += _ => UiSound("ui_page_turn");
                break;
            case OptionButton options:
                options.ItemSelected += _ => UiSound("ui_klik");
                break;
            case BaseButton button:
                button.Pressed += () => UiSound($"ui_button_press_{_random.Next(3)}");
                button.MouseEntered += () => { if (!button.Disabled) UiSound($"ui_button_hover_{_random.Next(2)}"); };
                break;
            case Slider slider:
                slider.ValueChanged += _ =>
                {
                    if (_now - _lastTick < SliderGap) return;
                    _lastTick = _now;
                    UiSound($"ui_slider_tick_{_random.Next(2)}");
                };
                break;
        }
    }

    // a screen can outlive the director of a player who moved to another seat
    private void UiSound(string key)
    {
        if (IsInstanceValid(this)) PlaySfx(key);
    }
}
