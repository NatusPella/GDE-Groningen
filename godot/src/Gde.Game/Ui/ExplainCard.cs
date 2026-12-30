using Gde.Core;
using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// The card with moving steps that shows how something works (game/js/uitleg.js): a big key or icon per step with its
/// own small loop and a few words. Each one is shown once per computer. Per player; nothing of it is shared.
/// </summary>
public sealed partial class ExplainCard(Explanations all, Func<string, string> words, Func<string?> situation, Func<bool> riding) : CanvasLayer
{
    private const double Seconds = 12;
    private const string Seen = "user://explained.txt";
    private readonly HashSet<string> _seen = [.. Godot.FileAccess.FileExists(Seen) ? Godot.FileAccess.GetFileAsString(Seen).Split('\n') : []];
    private readonly List<(Control Picture, ProgressBar? Bar, string Motion)> _moving = [];
    private PanelContainer? _card;
    private double _left, _time;
    private string? _situation;
    private readonly Queue<string> _waiting = new();

    /// <summary>Whether another card is up: then this one waits its turn.</summary>
    public Func<bool> Busy { get; set; } = static () => false;

    public bool Showing => _card is not null && IsInstanceValid(_card);

    public void Explain(string id)
    {
        if (all.Find(id) is not { } found || _seen.Contains(id)) return;
        if (Showing || Busy())
        {
            if (!_waiting.Contains(id)) _waiting.Enqueue(id);
            return;
        }
        _seen.Add(id);
        using (var file = Godot.FileAccess.Open(Seen, Godot.FileAccess.ModeFlags.Write)) file?.StoreString(string.Join('\n', _seen));
        Drop();
        _moving.Clear();
        _left = Seconds;
        // at the wheel it is a narrow card above the dial: low in the middle it covered your own vehicle
        var road = riding();
        _card = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        var box = new VBoxContainer();
        var (texts, explanation) = found;
        if (explanation.Title) box.AddChild(new Label { Text = words($"explain.{texts}.title"), HorizontalAlignment = HorizontalAlignment.Center });
        var row = new HBoxContainer { Alignment = BoxContainer.AlignmentMode.Center };
        row.AddThemeConstantOverride("separation", road ? 12 : 28);
        for (var i = 0; i < explanation.Steps!.Length; i++)
        {
            var step = explanation.Steps[i];
            var column = new VBoxContainer { CustomMinimumSize = new Vector2(road ? 116 : 170, 0) };
            var holder = new CenterContainer { CustomMinimumSize = new Vector2(0, 56) };
            Control picture;
            if (step.Keys.Length > 0)
            {
                var key = new Label { Text = string.Join("  ", step.Keys.Select(k => words($"explain.key.{k}"))), ThemeTypeVariation = "WorldLabel" };
                UiTheme.SetSize(key, UiTheme.LabelSize);
                picture = key;
            }
            else picture = Icons.Rect(step.Icon!, 44, UiTheme.Ink);
            holder.AddChild(picture);
            column.AddChild(holder);
            ProgressBar? bar = null;
            if (step.Motion is "hold" or "fill")
                column.AddChild(bar = new ProgressBar { ShowPercentage = false, CustomMinimumSize = new Vector2(0, 6), MaxValue = 1, Step = 0.01 });
            column.AddChild(new Label { Text = words($"explain.{texts}.{i}"), HorizontalAlignment = HorizontalAlignment.Center, AutowrapMode = TextServer.AutowrapMode.WordSmart });
            row.AddChild(column);
            _moving.Add((picture, bar, step.Motion));
        }
        box.AddChild(row);
        if (explanation.More)
            box.AddChild(new Label { Text = words($"explain.{texts}.more"), AutowrapMode = TextServer.AutowrapMode.WordSmart, CustomMinimumSize = new Vector2(road ? 440 : 520, 0), Modulate = new Color(1, 1, 1, 0.75f) });
        _card.AddChild(box);
        // in the HUD it stacks over the messages and goes away with it (title, menu); without a HUD it stands alone
        if (UiZones.Adopt(_card, road ? UiZone.AboveSpeed : UiZone.Bottom)) return;
        (_card.AnchorLeft, _card.AnchorRight, _card.AnchorTop, _card.AnchorBottom, _card.OffsetBottom) = (0.5f, 0.5f, 1, 1, -150);
        (_card.GrowHorizontal, _card.GrowVertical) = (Control.GrowDirection.Both, Control.GrowDirection.Begin);
        AddChild(_card);
    }

    private void Drop()
    {
        if (_card is not null && IsInstanceValid(_card)) _card.QueueFree();
        _card = null;
    }

    public override void _Process(double delta)
    {
        // what one is doing now; a new situation brings its explanation, once
        if (situation() is var now && now != _situation)
        {
            _situation = now;
            if (now is not null) Explain(now);
        }
        if (!Showing && _waiting.Count > 0 && !Busy()) Explain(_waiting.Dequeue());
        // hidden behind the title or a menu its time stands still
        if (_card is null || !_card.IsVisibleInTree()) return;
        if ((_left -= delta) <= 0)
        {
            Drop();
            _moving.Clear();
            return;
        }
        _time += delta;
        if (UiTheme.Calm) return;
        var loop = (float)(_time % 1.0);
        var dip = Mathf.Max(0, Mathf.Sin(loop * Mathf.Tau));
        foreach (var (picture, bar, motion) in _moving)
        {
            picture.PivotOffset = picture.Size / 2;
            picture.Scale = motion is "press" or "hold" ? Vector2.One * (1 - 0.14f * dip) : motion == "click" ? Vector2.One * (1 + 0.18f * dip) : Vector2.One;
            picture.Rotation = motion == "tilt" ? 0.22f * Mathf.Sin(loop * Mathf.Tau) : 0;
            picture.Modulate = motion == "move" ? new Color(1, 1, 1, 0.55f + 0.45f * dip) : Colors.White;
            if (bar is not null) bar.Value = loop;
        }
    }
}
