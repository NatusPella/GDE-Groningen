using Gde.Core;
using Gde.Game.Settings;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The built-in pages of the menu. A page in <see cref="UiSystems.Pages"/> goes before these.</summary>
public partial class Hud
{
    /// <summary>Hands the menu what it shows besides its pages; call before it is first opened.</summary>
    public void WireMenu()
    {
        _menu.Stand = StandNow;
        _menu.Resume = () => SetMenu(false);
        _menu.Quit = () => LeaveIfKept(() => QuitChosen?.Invoke());
        _menu.QuitNote = () => _texts[new(_settings.Current.Autosave ? "ui.e.quit.saved" : "ui.e.quit.lost")];
        _menu.Dot = key => key == "nu/meldingen" && Unread || _systems?.Dots.TryGetValue(key, out var own) == true && own();
    }

    private Control Page(string part)
    {
        if (_systems?.Pages.TryGetValue(part, out var own) == true) return own();
        switch (part)
        {
            case "nu": return NowPage();
            case "meldingen": return LogPage();
            case "verhaal": return StoryPage();
            case "spelers": return PlayersPage();
            case "opslaan": return SavePage(false);
            case "instellingen":
                var focus = _focusSetting;
                _focusSetting = null;
                return SettingsPage.Build(_settings, _texts,
                    new SettingsExtras { Game = _systems?.ExtraSettings?.Invoke(), Rebind = _systems?.Rebind }, focus);
            case "besturing": return ControlsPage();
            case "over": return AboutPage();
            default: return Text("ui.not_yet");
        }
    }

    private Label Text(string key)
    {
        var label = UiTheme.Label(_texts[new TextKey(key)]);
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        return label;
    }

    // the keys that have a tile of their own, here or under Spelen
    private static string[] Placed =>
    [
        .. StoryActions.Select(a => a.Key), "eco.menu.home", "photo.menu", "ui.wait_night", "moves.unstuck",
        "eco.menu.sale", "eco.menu.freight", "eco.menu.trade", "city.pet.menu",
    ];

    private const string NowPicture = "vismarkt.jpg";
    private static Texture2D? _picture;

    // the picture of what you are doing on the left, what is near and always at hand on the right
    private Control NowPage()
    {
        var right = UiTheme.Column(15);
        var nearby = UiTheme.Column(15);
        nearby.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        nearby.AddChild(UiKit.Caption("map-pin", _texts[new("ui.spelen.near_title")]));
        foreach (var near in _systems?.Nearby?.Invoke() ?? [])
            nearby.AddChild(UiKit.RowButton(near.Icon, near.Name, near.Where, near.Mark, near.Icon == "question" ? TileState.Unknown : TileState.Normal));
        right.AddChild(nearby);
        // whatever a system added that has no place of its own waits behind "Meer", in place of what is near
        var more = new GridContainer { Columns = 2, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        foreach (var (key, chosen, when) in _extra)
        {
            if (Placed.Contains(key) || when?.Invoke() == false) continue;
            var button = UiTheme.Button(_texts[new TextKey(key)], () => { SetMenu(false); chosen(); });
            button.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            more.AddChild(button);
        }
        var sheet = Menu.Kit.Scroll(out var inside);
        inside.AddChild(more);
        sheet.Visible = false;
        right.AddChild(sheet);
        var tiles = UiTheme.Row(15);
        right.AddChild(tiles);

        void Tile(string icon, string label, Action pressed)
        {
            var button = UiKit.Tile(icon, _texts[new TextKey(label)], pressed, iconSize: 48, textSize: UiTheme.TextSize);
            button.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            tiles.AddChild(button);
        }

        if (!InSession || _systems?.Guest?.Invoke() != true) Tile("floppy-disk", "ui.save", () => OpenMenu("systeem", "opslaan"));
        foreach (var (key, icon, label) in new[] { ("eco.menu.home", "house-simple", "ui.tile.home"), ("photo.menu", "camera", "ui.tile.photo"),
            ("moves.unstuck", "question", "ui.tile.stuck"), ("ui.wait_night", "moon", "ui.tile.night") })
            foreach (var chosen in Extra(key)) Tile(icon, label, () => { SetMenu(false); chosen(); });
        if (more.GetChildCount() > 0)
            Tile("dots-three", "ui.tile.more", () =>
            {
                (sheet.Visible, nearby.Visible) = (!sheet.Visible, !nearby.Visible);
                if (sheet.Visible) more.GetChild<Button>(0).GrabFocus();
            });

        var page = UiKit.Columns(PictureCard(), right, 600);
        return page;
    }

    /// <summary>What other systems added to the menu under this key.</summary>
    public IEnumerable<Action> Extra(string key) => _extra.Where(e => e.Key == key && e.When?.Invoke() != false).Select(e => e.Chosen);

    // what you are doing: a picture, the step and the one yellow button
    private Control PictureCard()
    {
        if (_picture is null && File.Exists(GamePaths.Asset("img", "laad", NowPicture)))
            _picture = ImageTexture.CreateFromImage(Image.LoadFromFile(GamePaths.Asset("img", "laad", NowPicture)));
        var step = _systems?.Story?.CurrentStep(_systems.Player);
        var chip = UiKit.Knob("book-open", _texts[new("ui.part.verhaal")], () => OpenMenu("spelen", "verhaal"));
        var round = UiTheme.Sheet(UiTheme.Paper, 6);
        round.SetCornerRadiusAll(24);
        UiTheme.State(chip, "normal", round);

        Button first;
        if (_goalAt is { } goal && _systems is not null)
            first = UiKit.Knob("path", _texts[new("ui.menu.route")], () =>
            {
                CommandIssued?.Invoke(new Gde.Atlas.SetWaypoint(_systems.Player, goal.X, goal.Y));
                SetMenu(false);
                Say("menu.marked");
            }, true, Controls.GameInput.Cap("menu_accept", _texts[new("title.keys.enter")], k => _texts[new(k)]));
        else first = UiKit.Knob("play", _texts[new("ui.menu.resume")], () => SetMenu(false), true, Controls.GameInput.Cap("menu_accept", _texts[new("title.keys.enter")], k => _texts[new(k)]));
        first.AddToGroup(PauseMenu.Primary);
        var map = UiKit.Knob("map-trifold", _texts[new("ui.part.kaart")], () => OpenMenu("kaart"));

        var line = step?.Lead is { } lead ? _texts[new TextKey(lead)] : _model.Input.Objective is { } objective ? _texts[objective] : "";
        // the card names the step and one sentence of it; the whole story stands under Verhaal
        var end = line.IndexOfAny(['.', '!', '?']);
        if (end > 0) line = line[..(end + 1)];
        return UiKit.PhotoCard(_picture, "map-pin", step is null ? "Grunn" : _texts[new TextKey(step.Title)], line, chip, first, map);
    }

    private MenuStand StandNow() => new(_model.Input.Money, _model.Input.ClockMinutes, _model.Input.Health, InSession);

    // the newest notice the player has seen on this page
    private (Notice, double?)? _read;

    private bool Unread => _model is { Notices.Log: [.., var last] } && !last.Equals(_read);

    // the notices as cards, newest on top; eight fit, the rest scrolls with keys and pad
    private Control LogPage()
    {
        if (_model.Notices.Log is not [.., var last])
        {
            var empty = UiTheme.Column(18);
            empty.Alignment = BoxContainer.AlignmentMode.Center;
            empty.AddChild(UiKit.Picture("bell", 96, UiTheme.SoftInk));
            var none = (Label)Text("ui.log.empty");
            none.HorizontalAlignment = HorizontalAlignment.Center;
            empty.AddChild(none);
            return empty;
        }
        _read = last;
        var scroll = new ScrollContainer { ScrollHintMode = ScrollContainer.ScrollHintModeEnum.All, FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        var page = UiTheme.Column(12);
        page.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        // room for the focus ring inside the scroll
        var inset = new MarginContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) inset.AddThemeConstantOverride(side, 12);
        inset.AddChild(page);
        scroll.AddChild(inset);
        for (var i = _model.Notices.Log.Count - 1; i >= 0; i--)
        {
            var (notice, clock) = _model.Notices.Log[i];
            page.AddChild(NoticeCard(notice, clock));
        }
        return scroll;
    }

    private Control NoticeCard(Notice notice, double? clock)
    {
        var icon = notice.From is not null ? "chat-text" : notice.Priority switch
        {
            >= Notice.Urgent => "warning", >= Notice.Mission => "flag", <= Notice.Tip => "lightbulb", _ => "bell",
        };
        var card = new RoleCard { CustomMinimumSize = new Vector2(0, 90), FocusMode = Control.FocusModeEnum.All };
        var box = UiTheme.Sheet(UiTheme.Paper, 0);
        box.ContentMarginLeft = box.ContentMarginRight = 21;
        UiTheme.Panel(card, box);
        var chosen = UiTheme.Chosen(0);
        chosen.ContentMarginLeft = chosen.ContentMarginRight = 21;
        card.FocusEntered += () => UiTheme.Panel(card, chosen);
        card.FocusExited += () => UiTheme.Panel(card, box);
        var row = UiTheme.Row(21);
        card.AddChild(row);
        row.AddChild(UiKit.Picture(icon, 45, UiTheme.Ink));
        var text = UiTheme.Label(_texts.Format(notice));
        text.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        text.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        text.VerticalAlignment = VerticalAlignment.Center;
        row.AddChild(text);
        if (clock is { } minutes)
        {
            var time = UiTheme.Label(UiFormat.Clock(minutes), UiTheme.HelpSize, false, UiTheme.SoftInk);
            time.VerticalAlignment = VerticalAlignment.Center;
            row.AddChild(time);
        }
        return card;
    }

    private Control SavePage(bool loadOnly)
    {
        if (_saves is not null)
        {
            var screen = new SaveScreen(_saves, _texts) { LoadOnly = loadOnly, ProposeLoad = _systems!.ProposeLoad, NoLoad = InSession };
            screen.Loaded += OnLoaded;
            return screen;
        }
        // without save slots the game handles saving itself
        var page = UiTheme.Column();
        page.AddChild(UiTheme.Button(_texts[new("ui.save")], () => { SetMenu(false); SaveChosen?.Invoke(); }, true));
        page.AddChild(UiTheme.Button(_texts[new("ui.load")], () => { SetMenu(false); LoadChosen?.Invoke(); }));
        return page;
    }
}
