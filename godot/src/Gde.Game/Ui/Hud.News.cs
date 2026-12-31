using Gde.Net;
using Godot;

namespace Gde.Game.Ui;

/// <summary>"Wat is er nieuw", behind its button on the main menu and on the page about the game.</summary>
public partial class Hud
{
    private bool _openNews;

    private static string Changelog()
    {
        foreach (var path in (string[])[Path.Combine(GamePaths.Root, "CHANGELOG.md"), Path.Combine(GamePaths.Root, "..", "CHANGELOG.md")])
            if (File.Exists(path)) return File.ReadAllText(path);
        return "";
    }

    private bool _newsDot, _cardsDue;

    private string NewsVersion() => ReleaseVersion.Read(GamePaths.Root);

    // a player of the JavaScript game has no saved game here yet, but the old app left its folder
    private bool Returning() => _saves?.Latest is not null || Gde.Saving.OldDesktopApp.Present(System.Environment.GetEnvironmentVariable("APPDATA")
        ?? System.Environment.GetFolderPath(System.Environment.SpecialFolder.ApplicationData));

    // from the title screen: only whether its button gets a dot, nothing opens by itself
    private void CheckNews()
    {
        _newsDot = _cardsDue = false;
        if (!GamePaths.Packaged) return;
        var current = NewsVersion();
        var seen = _settings.Current.SeenNews;
        var returning = Returning();
        var cards = Gde.Ui.NewsCards.Due(seen, current, returning);
        var something = cards || Gde.Ui.WhatsNew.For(Changelog(), current).Count > 0;
        var (dot, keep) = Gde.Ui.WhatsNew.AtStart(seen, current, returning, something);
        (_newsDot, _cardsDue) = (dot, dot && cards);
        if (keep != seen) _settings.Set(s => s with { SeenNews = keep });
    }

    private void OpenNews()
    {
        _openNews = true;
        OpenMenu("systeem", "over");
    }

    // the news is on screen: the dot goes
    private void ReadNews()
    {
        if (!_newsDot) return;
        _newsDot = false;
        _settings.Set(s => s with { SeenNews = NewsVersion() });
        _title?.HideNewsDot();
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

    // the lines of this version first, open to read; the cards of the big release below them
    private Control NewsBlock()
    {
        var page = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true, CustomMinimumSize = new Vector2(0, 260) };
        var box = UiTheme.Column(12);
        box.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        page.AddChild(box);
        _openNews = false;
        var version = NewsVersion();
        var changelog = Changelog();
        var lines = Gde.Ui.WhatsNew.For(changelog, version);
        if (version == ReleaseVersion.Unknown) (version, lines) = Gde.Ui.WhatsNew.Latest(changelog);
        var cards = _cardsDue || Gde.Ui.NewsCards.Shown(_settings.Current.SeenNews, version, false);
        if (lines.Count > 0)
            box.AddChild(UiTheme.Label(string.Format(_texts[new("bediening.news")], version.TrimStart('v')), UiTheme.ButtonSize, true));
        foreach (var line in lines)
        {
            var label = UiTheme.Label(line, UiTheme.HelpSize);
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            // so keys and the pad can scroll
            label.FocusMode = Control.FocusModeEnum.All;
            box.AddChild(label);
        }
        if (cards) box.AddChild(Cards());
        else if (lines.Count == 0) box.AddChild(UiTheme.Label(_texts[new("news.none")], UiTheme.TextSize));
        ReadNews();
        return page;
    }
}
