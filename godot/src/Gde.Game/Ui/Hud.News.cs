using Gde.Net;
using Godot;

namespace Gde.Game.Ui;

/// <summary>"Wat is er nieuw", on the page about the game and once after an update.</summary>
public partial class Hud
{
    private bool _openNews;

    private static string Changelog()
    {
        foreach (var path in (string[])[Path.Combine(GamePaths.Root, "CHANGELOG.md"), Path.Combine(GamePaths.Root, "..", "CHANGELOG.md")])
            if (File.Exists(path)) return File.ReadAllText(path);
        return "";
    }

    // from the title screen; only the packaged game, a build from the repository never opens it by itself
    private void CheckNews()
    {
        if (!GamePaths.Packaged) return;
        var current = ReleaseVersion.Read(GamePaths.Root);
        var seen = _settings.Current.SeenNews;
        var due = Gde.Ui.WhatsNew.Due(seen, current, _saves?.Latest is not null);
        if (seen != current) _settings.Set(s => s with { SeenNews = current });
        if (!due || Gde.Ui.WhatsNew.Latest(Changelog()).Lines.Count == 0) return;
        _openNews = true;
        OpenMenu("systeem", "over");
    }

    private Control NewsBlock()
    {
        var box = UiTheme.Column(8);
        var (version, lines) = Gde.Ui.WhatsNew.Latest(Changelog());
        if (lines.Count == 0) return box;
        var list = UiTheme.Column(6);
        list.Visible = _openNews;
        _openNews = false;
        var scroll = new ScrollContainer { CustomMinimumSize = new Vector2(0, 260), HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, Visible = list.Visible, FollowFocus = true };
        list.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        list.Visible = true;
        foreach (var line in lines)
        {
            var label = UiTheme.Label(line, UiTheme.HelpSize);
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            // so keys and the pad can scroll
            label.FocusMode = Control.FocusModeEnum.All;
            list.AddChild(label);
        }
        scroll.AddChild(list);
        box.AddChild(UiTheme.Button(string.Format(_texts[new("bediening.news")], version), () => scroll.Visible = !scroll.Visible));
        box.AddChild(scroll);
        return box;
    }
}
