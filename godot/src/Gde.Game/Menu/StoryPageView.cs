using Gde.Atlas;
using Gde.Core;
using Gde.Game.Ui;
using Gde.Story;
using Godot;

namespace Gde.Game;

/// <summary>Spelen, Verhaal: the stops of this act, a picture, the reward, how far, and "Volg de route".</summary>
public partial class Main
{
    private const int Stops = 6;

    private Control StoryPage()
    {
        var page = UiTheme.Column(27);
        var content = _session.StoryContent;
        var step = _session.Story.CurrentStep(Me);
        var actions = new List<(string, string, bool, bool, Action)>
        {
            ("users", Word("ui.i.story.people"), false, false, () => { _journalTab = 2; Open(_journal); }),
            ("book-open", Word("ui.tile.journal"), false, false, () => _hud!.OpenMenu("spelen", "album")),
        };
        foreach (var (key, icon, label) in new[] { ("ui.story.errands", "flag", "ui.tile.errands"), ("story.ui.switch", "users", "ui.tile.switch"),
                     ("story.ui.skip", "fast-forward", "ui.tile.skip"), ("actions.mission.leave", "x-circle", "actions.mission.leave") })
            foreach (var chosen in _hud!.Extra(key))
                actions.Add((icon, Word(label), false, false, () => { _hud!.SetMenu(false); chosen(); }));
        page.AddChild(Menu.Kit.Head(actions));
        if (step is null)
        {
            page.AddChild(Empty("book-open", Word("ui.story.none")));
            return page;
        }

        // the stops of this act around where you are
        var act = content.Steps.Where(s => !s.Side && s.Act == step.Act).ToList();
        var now = Math.Max(0, act.FindIndex(s => s.Id == step.Id));
        var from = Math.Clamp(now - 2, 0, Math.Max(0, act.Count - Stops));
        page.AddChild(StopLine([.. act.Skip(from).Take(Stops).Select((s, i) => from + i < now ? 0 : from + i == now ? 1 : 2)]));

        Vector2? goal = step.Start is { } start ? new((float)start.X, (float)start.Y) : _nav?.Overlay.Objective is { } o ? new((float)o.X, (float)o.Y) : null;
        var photo = new PanelContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, SizeFlagsVertical = Control.SizeFlags.ExpandFill };
        var frame = UiTheme.Sheet(UiTheme.Paper2, 0);
        frame.SetContentMarginAll(UiTheme.Edge);
        photo.AddThemeStyleboxOverride("panel", frame);
        photo.AddChild(new TextureRect { Texture = Menu.Kit.Photo("vismarkt"), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
            StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered, CustomMinimumSize = new Vector2(0, 300) });

        var title = Menu.Kit.Words(Word(step.Title), UiTheme.HeadingSize, true);
        title.ThemeTypeVariation = UiTheme.Misprint;
        var parts = new List<Control> { title };
        if (step.Lead is { } lead)
        {
            var text = Menu.Kit.Words(Word(lead));
            text.MaxLinesVisible = 3;
            text.TextOverrunBehavior = TextServer.OverrunBehavior.TrimWordEllipsis;
            parts.Add(text);
        }
        var facts = UiTheme.Row(33);
        if (step.Reward > 0) facts.AddChild(Plainly("coins", Said("ui.i.money", step.Reward)));
        if (goal is { } there)
            facts.AddChild(Plainly("navigation-arrow", Far(Math.Sqrt(Math.Pow(there.X - Focus.X, 2) + Math.Pow(there.Y - Focus.Y, 2)))));
        parts.Add(facts);
        parts.Add(goal is { } spot
            ? Menu.Kit.Main("path", Word("ui.menu.route"), () => { Mark(spot.X, spot.Y); _hud!.SetMenu(false); })
            : Menu.Kit.Main("play", Word("ui.menu.resume"), () => _hud!.SetMenu(false)));
        if (goal is { } far && TripKnob(far.X, far.Y) is { } trip) parts.Add(trip);
        var row = UiKit.Columns(photo, Menu.Kit.Detail([.. parts]));
        row.GetChild<Control>(1).SizeFlagsHorizontal = Control.SizeFlags.ShrinkEnd;
        row.GetChild<Control>(1).CustomMinimumSize = new Vector2(600, 0);
        row.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        page.AddChild(row);
        return page;
    }

    private static Control Plainly(string icon, string text)
    {
        var row = UiTheme.Row(12);
        row.AddChild(UiKit.Picture(icon, 39, UiTheme.Ink));
        row.AddChild(UiTheme.Label(text, UiTheme.ButtonSize, true));
        return row;
    }

    // circles on a line: 0 done (green, check), 1 here (yellow, larger), 2 to come (raster, lock)
    private static Control StopLine(int[] states)
    {
        var line = new Control { CustomMinimumSize = new Vector2(0, 135) };
        line.Draw += () =>
        {
            float Across(int i) => states.Length == 1 ? line.Size.X / 2 : 70 + (line.Size.X - 140) * i / (states.Length - 1);
            var middle = line.Size.Y / 2;
            for (var i = 0; i + 1 < states.Length; i++)
            {
                var done = states[i] == 0;
                line.DrawLine(new(Across(i), middle), new(Across(i + 1), middle), UiTheme.Ink, 22);
                line.DrawLine(new(Across(i), middle), new(Across(i + 1), middle), done ? UiTheme.Green : UiTheme.Paper, 15);
            }
            for (var i = 0; i < states.Length; i++)
            {
                var radius = states[i] == 1 ? 64 : 50;
                var centre = new Vector2(Across(i), middle);
                line.DrawCircle(centre, radius, UiTheme.Ink, true, -1, true);
                line.DrawCircle(centre, radius - 5, states[i] switch { 0 => UiTheme.Green, 1 => UiTheme.Yellow, _ => UiTheme.Paper2 }, true, -1, true);
                var icon = states[i] switch { 0 => "check", 1 => "scroll", _ => "lock-simple" };
                var size = states[i] == 1 ? 66 : 48;
                var texture = UiKit.Picture(icon, size, UiTheme.Ink).Texture;
                line.DrawTextureRect(texture, new Rect2(centre - new Vector2(size, size) / 2, new Vector2(size, size)), false,
                    states[i] == 0 ? UiTheme.Paper : states[i] == 1 ? UiTheme.Ink : UiTheme.SoftInk);
            }
        };
        return line;
    }
}
