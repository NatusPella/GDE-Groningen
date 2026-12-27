using Gde.Game.Controls;
using Gde.Game.Settings;
using Gde.Settings;
using Godot;

namespace Gde.Game.Ui;

/// <summary>What the settings page offers besides the rows of the catalogue.</summary>
public sealed record SettingsExtras
{
    /// <summary>Choices of other systems, under the group "Spel".</summary>
    public Control? Game { get; init; }
    /// <summary>Opens the screen with every key and button.</summary>
    public Action? Rebind { get; init; }
}

/// <summary>
/// The settings, applied and saved at once. Every player has their own. Groups on the left, and per row a picture, a
/// name, what it does and the control; a row that does nothing right now is grey and says why (ADR 0096).
/// </summary>
public static class SettingsPage
{
    private static string _group = "video";

    public static List<SettingRow> Rows(SettingsStore store)
    {
        var input = GameInput.Shared;
        return SettingsCatalog.Build(store, input?.Profile.Options, input is null ? null : input.Apply);
    }

    /// <param name="focus">The id of a row the search found.</param>
    public static Control Build(SettingsStore store, Texts texts, SettingsExtras? extras = null, string? focus = null)
    {
        var rows = Rows(store);
        if (rows.Find(r => r.Id == focus) is { } wanted) _group = wanted.Group;
        string T(string key) => texts[new(key)];

        var page = UiTheme.Row(16);
        page.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        var rail = UiTheme.Column(8);
        page.AddChild(rail);
        var right = UiTheme.Column(10);
        right.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        page.AddChild(right);
        var scroll = new ScrollContainer { SizeFlagsVertical = Control.SizeFlags.ExpandFill, FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        right.AddChild(scroll);
        var list = UiTheme.Column(8);
        list.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        scroll.AddChild(list);

        var refresh = new List<Action>();
        var groups = new Dictionary<string, Button>();
        void Refresh()
        {
            foreach (var row in refresh) row();
        }

        void Show(string group, string? focused)
        {
            _group = group;
            refresh.Clear();
            foreach (var child in list.GetChildren())
            {
                list.RemoveChild(child);
                // the extras are built once and move with their group
                if (child != extras?.Game) child.QueueFree();
            }
            foreach (var (id, button) in groups) button.ThemeTypeVariation = id == group ? "PrimaryButton" : "";
            var first = new List<Control>();
            foreach (var row in rows.Where(r => r.Group == group))
                first.Add(Line(list, row, texts, refresh, Refresh));
            if (group == "sound")
            {
                var silent = UiTheme.Label("", UiTheme.HelpSize, false, UiTheme.Danger);
                list.AddChild(silent);
                refresh.Add(() =>
                {
                    var now = store.Current;
                    silent.Visible = now.Muted || now.Volume <= 0;
                    silent.Text = T(now.Subtitles ? "ui.set.silent" : "ui.set.silent.blind");
                });
            }
            if (group == "game" && extras?.Game is { } more) list.AddChild(more);
            if (group == "controls" && extras?.Rebind is { } rebind)
                list.AddChild(Icons.On(UiTheme.Button(T("input.open"), rebind, true), "besturing"));
            if (group == "screen")
            {
                var again = Icons.On(UiTheme.Button(T("ui.set.lessons_again"), () => { }), "herstart");
                again.Pressed += () => { store.Set(s => s with { SeenLessons = "" }); again.Disabled = true; };
                list.AddChild(again);
            }
            var reset = Icons.On(UiTheme.Button(T("ui.set.reset"), () => { }), "herstart");
            reset.Pressed += () =>
            {
                var changed = rows.Where(r => r.Group == group && r.Changed).ToList();
                foreach (var row in changed) row.Reset();
                reset.Text = T(changed.Count == 0 ? "ui.set.reset.none" : "ui.set.reset.done");
                Refresh();
            };
            list.AddChild(reset);
            Refresh();
            scroll.ScrollVertical = 0;
            var target = focused is null ? null : (list.FindChild(focused, true, false) as Control)?.GetMeta("focus").As<Control>();
            var button0 = groups[group];
            Callable.From(() =>
            {
                Neighbours(button0, first);
                if (target is { } found && found.IsInsideTree()) found.GrabFocus();
            }).CallDeferred();
        }

        foreach (var (id, icon) in SettingsCatalog.Groups)
        {
            var button = Icons.On(UiTheme.Button(T($"ui.group.{id}"), () => Show(id, null)), icon);
            button.SizeFlagsHorizontal = Control.SizeFlags.Fill;
            button.Alignment = HorizontalAlignment.Left;
            button.Name = id;
            groups[id] = button;
            rail.AddChild(button);
        }
        // another group may be open: the extras are then not in the page and are not freed with it
        if (extras?.Game is { } kept)
            page.TreeExiting += () => { if (GodotObject.IsInstanceValid(kept) && kept.GetParent() is null) kept.QueueFree(); };
        Show(groups.ContainsKey(_group) ? _group : "video", focus);
        return page;
    }

    // up and down run along the controls, left goes back to the group
    private static void Neighbours(Control group, List<Control> controls)
    {
        if (!group.IsInsideTree() || controls.Count == 0 || !controls[0].IsInsideTree()) return;
        group.FocusNeighborRight = controls[0].GetPath();
        for (var i = 0; i < controls.Count; i++)
        {
            if (i > 0) controls[i].FocusNeighborTop = controls[i - 1].GetPath();
            if (i < controls.Count - 1) controls[i].FocusNeighborBottom = controls[i + 1].GetPath();
            // a slider, a choice and a segment use left and right themselves
            if (controls[i] is not Godot.Range) controls[i].FocusNeighborLeft = group.GetPath();
        }
    }

    private static Control Line(Container list, SettingRow row, Texts texts, List<Action> refresh, Action changed)
    {
        string T(string key) => texts[new(key)];
        var card = new PanelContainer { Name = row.Id };
        var line = UiTheme.Row(16);
        card.AddChild(line);
        var icon = Icons.Rect(row.Icon, 32, UiTheme.Ink);
        line.AddChild(icon);
        var words = UiTheme.Column(2);
        words.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        var name = UiTheme.Label(T(row.Label), UiTheme.ButtonSize, true);
        var help = UiTheme.Label("", UiTheme.HelpSize);
        help.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        help.CustomMinimumSize = new Vector2(240, 0);
        words.AddChild(name);
        words.AddChild(help);
        line.AddChild(words);

        Control focus;
        var buttons = new List<Button>();
        HSlider? slider = null;
        void Set(double value)
        {
            row.Set(value);
            changed();
        }

        if (row.Kind == SettingKind.Slider)
        {
            slider = new HSlider
            {
                MinValue = row.Min, MaxValue = row.Max, Step = row.Step, Value = row.Get(),
                CustomMinimumSize = new Vector2(240, 24), SizeFlagsVertical = Control.SizeFlags.ShrinkCenter,
            };
            var value = UiTheme.Label("", UiTheme.TextSize);
            value.CustomMinimumSize = new Vector2(64, 0);
            value.HorizontalAlignment = HorizontalAlignment.Right;
            var own = slider;
            var dragging = false;
            if (row.OnRelease)
            {
                own.DragStarted += () => dragging = true;
                own.DragEnded += _ => { dragging = false; Set(own.Value); };
            }
            own.ValueChanged += v => { value.Text = Number(row, v); if (!dragging) Set(v); };
            line.AddChild(own);
            line.AddChild(value);
            refresh.Add(() =>
            {
                if (!dragging) own.SetValueNoSignal(row.Get());
                value.Text = Number(row, own.Value);
            });
            focus = own;
        }
        else if (row.Kind == SettingKind.Choice && row.Options.Length <= 4)
        {
            var segment = UiTheme.Row(4);
            segment.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
            for (var i = 0; i < row.Options.Length; i++)
            {
                var index = i;
                var button = UiTheme.Button(T(row.Option(i)), () => Set(index));
                button.ToggleMode = true;
                buttons.Add(button);
                segment.AddChild(button);
            }
            line.AddChild(segment);
            refresh.Add(() =>
            {
                for (var i = 0; i < buttons.Count; i++) buttons[i].SetPressedNoSignal(i == (int)row.Get());
            });
            focus = buttons[0];
        }
        else
        {
            var button = UiTheme.Button("", () => { });
            button.CustomMinimumSize = new Vector2(240, 0);
            button.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
            button.SetMeta("single", true);
            var count = row.Kind == SettingKind.Toggle ? 2 : row.Options.Length;
            void Step(int by) => Set((((int)row.Get() + by) % count + count) % count);
            button.Pressed += () => Step(1);
            if (row.Kind == SettingKind.Choice)
                button.GuiInput += happened =>
                {
                    var by = happened.IsActionPressed("ui_right") ? 1 : happened.IsActionPressed("ui_left") ? -1 : 0;
                    if (by == 0 || button.Disabled) return;
                    Step(by);
                    button.AcceptEvent();
                };
            line.AddChild(button);
            buttons.Add(button);
            refresh.Add(() => button.Text = row.Kind == SettingKind.Toggle
                ? T(row.Get() > 0.5 ? "ui.on" : "ui.off")
                : $"‹ {T(row.Option((int)row.Get()))} ›");
            focus = button;
        }

        refresh.Add(() =>
        {
            var why = row.Why();
            help.Text = why is null ? T(row.Help) : T(why);
            name.Modulate = new Color(1, 1, 1, why is null ? 1 : 0.45f);
            icon.Modulate = new Color(UiTheme.Ink, why is null ? 1 : 0.45f);
            foreach (var button in buttons) button.Disabled = why is not null;
            if (slider is not null) slider.Editable = why is null;
        });
        card.SetMeta("focus", focus);
        list.AddChild(card);
        return focus;
    }

    private static string Number(SettingRow row, double value) => row.Unit switch
    {
        SliderUnit.Degrees => $"{value:0}°",
        SliderUnit.Times => value.ToString(row.Step < 0.05 ? "0.00" : "0.0#", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")) + "×",
        // never a percentage: the rest on a scale of ten
        _ => $"{Math.Round((value - row.Min) / (row.Max - row.Min) * 10):0}",
    };
}
