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
        // a player of the JavaScript game has no saved game here yet, but the old app left its folder
        var returning = _saves?.Latest is not null || Gde.Saving.OldDesktopApp.Present(System.Environment.GetEnvironmentVariable("APPDATA")
            ?? System.Environment.GetFolderPath(System.Environment.SpecialFolder.ApplicationData));
        var cards = Gde.Ui.NewsCards.Due(seen, current, returning);
        var due = cards || Gde.Ui.WhatsNew.Due(seen, current, returning);
        if (seen != current) _settings.Set(s => s with { SeenNews = current });
        if (!due || (!cards && Gde.Ui.WhatsNew.Latest(Changelog()).Lines.Count == 0)) return;
        _openNews = true;
        OpenMenu("systeem", "over");
    }

    // the picture cards: three beside each other, each with a picture of the game, a name and one sentence
    private Control Cards()
    {
        var box = UiTheme.Column(12);
        box.AddChild(UiTheme.Label(string.Format(_texts[new("news.cards.title")], Gde.Ui.NewsCards.About), UiTheme.ButtonSize, true));
        var grid = new GridContainer { Columns = 3, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        grid.AddThemeConstantOverride("h_separation", 15);
        grid.AddThemeConstantOverride("v_separation", 15);
        foreach (var id in Gde.Ui.NewsCards.Ids)
        {
            // focus, so keys and the pad can walk the cards and scroll along
            var card = new PanelContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, FocusMode = Control.FocusModeEnum.All,
                AccessibilityName = $"{_texts[new($"news.{id}.title")]}. {_texts[new($"news.{id}.text")]}" };
            UiTheme.Panel(card, UiTheme.Sheet(UiTheme.Paper, 4));
            card.FocusEntered += () => card.SelfModulate = UiTheme.Selected;
            card.FocusExited += () => card.SelfModulate = Colors.White;
            var column = UiTheme.Column(6);
            var path = GamePaths.DataSource("news", id + ".jpg");
            if (File.Exists(path) && Image.LoadFromFile(path) is { } image)
                column.AddChild(new TextureRect { Texture = ImageTexture.CreateFromImage(image), CustomMinimumSize = new Vector2(0, 140),
                    ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered, ClipContents = true });
            column.AddChild(UiTheme.Label(_texts[new($"news.{id}.title")], UiTheme.TextSize, true));
            var text = UiTheme.Label(_texts[new($"news.{id}.text")], UiTheme.HelpSize);
            text.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            text.CustomMinimumSize = new Vector2(200, 0);
            column.AddChild(text);
            card.AddChild(column);
            grid.AddChild(card);
        }
        box.AddChild(grid);
        return box;
    }

    private Control NewsBlock()
    {
        var page = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true, CustomMinimumSize = new Vector2(0, 260) };
        var box = UiTheme.Column(12);
        box.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        page.AddChild(box);
        box.AddChild(Cards());
        _openNews = false;
        var (version, lines) = Gde.Ui.WhatsNew.Latest(Changelog());
        if (lines.Count == 0) return page;
        // the changelog stays below the cards, closed
        var list = UiTheme.Column(6);
        foreach (var line in lines)
        {
            var label = UiTheme.Label(line, UiTheme.HelpSize);
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            // so keys and the pad can scroll
            label.FocusMode = Control.FocusModeEnum.All;
            list.AddChild(label);
        }
        list.Visible = false;
        box.AddChild(UiTheme.Button(string.Format(_texts[new("bediening.news")], version), () => list.Visible = !list.Visible));
        box.AddChild(list);
        return page;
    }
}
