using Godot;

namespace Gde.Game.Controls;

/// <summary>"Controller testen" (game/js/padtest.js): which pad is seen and what every button and axis gives.</summary>
public partial class PadTestView(Func<string, string> words) : VBoxContainer
{
    private const float Dead = 0.15f;
    private readonly Label _name = new() { AutowrapMode = TextServer.AutowrapMode.WordSmart };
    private readonly Label _held = new() { AutowrapMode = TextServer.AutowrapMode.WordSmart };
    private readonly Label _axes = new();

    public override void _Ready()
    {
        AddThemeConstantOverride("separation", 18);
        AddChild(_name);
        AddChild(_held);
        AddChild(_axes);
    }

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree()) return;
        var pads = Godot.Input.GetConnectedJoypads();
        if (pads.Count == 0)
        {
            _name.Text = words("input.padtest.none");
            _held.Text = _axes.Text = "";
            return;
        }
        var pad = pads[0];
        _name.Text = Godot.Input.GetJoyName(pad);
        var held = new List<string>();
        for (var button = JoyButton.A; button < JoyButton.SdlMax; button++)
            if (Godot.Input.IsJoyButtonPressed(pad, button)) held.Add($"{(int)button}: {button}");
        _held.Text = string.Format(words("input.padtest.buttons"), held.Count == 0 ? words("input.key.none") : string.Join(", ", held));
        var axes = new List<string>();
        for (var axis = JoyAxis.LeftX; axis <= JoyAxis.TriggerRight; axis++)
        {
            var value = Godot.Input.GetJoyAxis(pad, axis);
            axes.Add($"{words("input.padtest.axis." + (int)axis)}: {(Math.Abs(value) < Dead ? 0 : value):0.00}");
        }
        _axes.Text = string.Join("\n", axes);
    }
}
