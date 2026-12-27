using Gde.Core;
using Gde.Game.Controls;
using Gde.Game.Settings;
using Gde.Settings;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The built-in pages of the menu. A page in <see cref="UiSystems.Pages"/> goes before these.</summary>
public partial class Hud
{
    // the actions behind each line of the controls page, and what they do
    private static readonly (string[] Actions, string Line)[] Controls =
    [
        (["foot_forward", "foot_left", "foot_back", "foot_right"], "ui.control.move"), (["foot_run"], "ui.control.run"),
        (["foot_interact"], "ui.control.use"), (["vehicle_handbrake"], "ui.control.brake"), (["pause"], "ui.control.menu"),
        (["menu_prev", "menu_next"], "ui.control.tabs"), (["menu_cancel"], "ui.control.back"), (["activity_yes", "activity_no"], "ui.control.answer"),
        (["map_toggle"], "ui.control.map"), (["phone_toggle"], "ui.control.phone"), (["foot_talk"], "ui.control.talk"),
        (["business_toggle"], "ui.control.business"), (["achievements_toggle"], "ui.control.achievements"),
    ];

    /// <summary>Hands the menu what it shows besides its pages; call before it is first opened.</summary>
    public void WireMenu()
    {
        _menu.Stand = StandNow;
        _menu.Resume = () => SetMenu(false);
        _menu.Quit = () => QuitChosen?.Invoke();
        _menu.Short = () => _systems?.Short?.Invoke();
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
                return SettingsPage.Build(_settings, _texts, _systems?.ExtraSettings?.Invoke(), focus);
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

    // what the story systems added: it stands with the story
    private static readonly (string Key, string Icon, string Label)[] StoryActions =
    [
        ("ui.story.errands", "flag", "ui.tile.errands"), ("story.ui.journal", "book-open", "ui.tile.journal"),
        ("story.ui.switch", "users", "ui.tile.switch"), ("story.ui.skip", "fast-forward", "ui.tile.skip"),
        ("actions.mission.leave", "x-circle", "actions.mission.leave"),
    ];

    private Control Actions()
    {
        var row = new HFlowContainer();
        row.AddThemeConstantOverride("h_separation", 10);
        row.AddThemeConstantOverride("v_separation", 10);
        foreach (var (key, icon, label) in StoryActions)
            foreach (var chosen in Extra(key))
            {
                var button = UiTheme.Sign(icon, _texts[new TextKey(label)], () => { SetMenu(false); chosen(); }, iconSize: 40, textSize: 20);
                button.CustomMinimumSize = new Vector2(160, 120);
                row.AddChild(button);
            }
        return row;
    }

    private const string NowPicture = "vismarkt.jpg";
    private static Texture2D? _picture;

    private Control NowPage()
    {
        var page = UiTheme.Row(20);
        var picture = PicturePanel();
        picture.SizeFlagsStretchRatio = 1.8f;
        page.AddChild(picture);

        // route B: what is near, and the four things that are always at hand
        var right = UiTheme.Column(10);
        right.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        right.AddChild(UiTheme.Heading("map-pin", _texts[new("ui.spelen.near_title")]));
        foreach (var near in _systems?.Nearby?.Invoke() ?? [])
        {
            var row = UiTheme.Button($"{near.Name}  ·  {near.Where}", near.Mark);
            row.Icon = Icons.Get(near.Icon, 32);
            row.Alignment = HorizontalAlignment.Left;
            row.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            row.ClipText = true;
            row.CustomMinimumSize = new Vector2(0, 68);
            right.AddChild(row);
        }
        right.AddChild(new Control { SizeFlagsVertical = Control.SizeFlags.ExpandFill, MouseFilter = Control.MouseFilterEnum.Ignore });
        var tiles = UiTheme.Row(10);
        right.AddChild(tiles);

        void Tile(string icon, string label, Action pressed)
        {
            var button = UiTheme.Sign(icon, _texts[new TextKey(label)], pressed, iconSize: 32, textSize: 18);
            button.CustomMinimumSize = new Vector2(96, 92);
            button.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            tiles.AddChild(button);
        }

        if (!InSession || _systems?.Guest?.Invoke() != true) Tile("floppy-disk", "ui.save", () => OpenMenu("systeem", "opslaan"));
        foreach (var (key, icon, label) in new[] { ("eco.menu.home", "house-simple", "ui.tile.home"), ("photo.menu", "camera", "ui.tile.photo"), ("ui.wait_night", "moon", "ui.tile.night") })
            foreach (var chosen in Extra(key)) Tile(icon, label, () => { SetMenu(false); chosen(); });
        page.AddChild(right);
        return page;
    }

    /// <summary>What other systems added to the menu under this key.</summary>
    public IEnumerable<Action> Extra(string key) => _extra.Where(e => e.Key == key).Select(e => e.Chosen);

    // what you are doing: a picture, the step and the one yellow button
    private Control PicturePanel()
    {
        var frame = new PanelContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        var box = UiTheme.Sheet(UiTheme.Backdrop, 0);
        box.SetContentMarginAll(2);
        frame.AddThemeStyleboxOverride("panel", box);
        var view = new Control { ClipContents = true };
        frame.AddChild(view);

        void Fill(Control child)
        {
            child.MouseFilter = Control.MouseFilterEnum.Ignore;
            view.AddChild(child);
            child.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        }
        if (_picture is null && File.Exists(GamePaths.Asset("img", "laad", NowPicture)))
            _picture = ImageTexture.CreateFromImage(Image.LoadFromFile(GamePaths.Asset("img", "laad", NowPicture)));
        if (_picture is not null)
            Fill(new TextureRect { Texture = _picture, ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered });
        var shade = new Gradient { Offsets = [0.35f, 1], Colors = [new Color(UiTheme.Ink, 0), new Color(UiTheme.Ink, 0.92f)] };
        Fill(new TextureRect
        {
            Texture = new GradientTexture2D { Gradient = shade, FillFrom = Vector2.Zero, FillTo = new Vector2(0, 1), Width = 8, Height = 256 },
            ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
        });

        var margin = new MarginContainer();
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) margin.AddThemeConstantOverride(side, 24);
        view.AddChild(margin);
        margin.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var column = UiTheme.Column(12);
        column.MouseFilter = Control.MouseFilterEnum.Ignore;
        margin.AddChild(column);

        var step = _systems?.Story?.CurrentStep(_systems.Player);
        var chip = UiTheme.Button(_texts[new("ui.part.verhaal")], () => OpenMenu("spelen", "verhaal"));
        chip.Icon = Icons.Get("book-open", 24);
        column.AddChild(chip);
        column.AddChild(new Control { SizeFlagsVertical = Control.SizeFlags.ExpandFill, MouseFilter = Control.MouseFilterEnum.Ignore });

        var title = UiTheme.Label(step is null ? "Grunn" : _texts[new TextKey(step.Title)], 56, true, UiTheme.Paper);
        title.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(title);
        var line = step?.Lead is { } lead ? _texts[new TextKey(lead)] : _model.Input.Objective is { } objective ? _texts[objective] : "";
        if (line.Length > 0)
        {
            var label = UiTheme.Label(line, UiTheme.TextSize + 2, false, UiTheme.Paper);
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            label.MaxLinesVisible = 3;
            label.TextOverrunBehavior = TextServer.OverrunBehavior.TrimWordEllipsis;
            column.AddChild(label);
        }

        var actions = UiTheme.Row(16);
        var resume = UiTheme.Button(_texts[new("ui.menu.resume")], () => SetMenu(false), true);
        resume.Icon = Icons.Get("play", 26);
        resume.AddToGroup(PauseMenu.Primary);
        actions.AddChild(resume);
        var map = UiTheme.Button(_texts[new("ui.part.kaart")], () => OpenMenu("kaart"));
        map.Icon = Icons.Get("map-trifold", 26);
        actions.AddChild(map);
        column.AddChild(actions);
        return frame;
    }

    private MenuStand StandNow() => new(_model.Input.Money, _model.Input.ClockMinutes, _model.Input.Health, InSession);

    private Control LogPage()
    {
        if (_model.Notices.Log.Count == 0) return Text("ui.log.empty");
        var scroll = new ScrollContainer { FollowFocus = true };
        var page = UiTheme.Column(6);
        page.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        scroll.AddChild(page);
        // newest first
        for (var i = _model.Notices.Log.Count - 1; i >= 0; i--)
        {
            var (notice, clock) = _model.Notices.Log[i];
            var line = _texts.Format(notice);
            var label = UiTheme.Label(clock is { } minutes ? $"{UiFormat.Clock(minutes)}  {line}" : line);
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            // so keys and the pad can scroll
            label.FocusMode = Control.FocusModeEnum.All;
            page.AddChild(label);
        }
        return scroll;
    }

    private Control StoryPage()
    {
        if (_systems?.Story?.CurrentStep(_systems.Player) is not { } step) return Text("ui.story.none");
        var page = UiTheme.Column();
        page.AddChild(UiTheme.Label(_texts[new TextKey(step.Title)], UiTheme.ButtonSize, true));
        if (step.Lead is { } lead)
        {
            var label = UiTheme.Label(_texts[new TextKey(lead)]);
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            page.AddChild(label);
        }
        page.AddChild(Actions());
        return page;
    }

    private Control PlayersPage()
    {
        var page = UiTheme.Column();
        if (_systems is not null)
            foreach (var player in _systems.Simulation.Players)
                if (player.Connected) page.AddChild(UiTheme.Label(player.Name, UiTheme.ButtonSize, true));
        return page;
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

    private Control ControlsPage()
    {
        var page = UiTheme.Column(8);
        var glyphs = GameInput.Shared.Glyphs;
        var keys = new GridContainer { Columns = 2 };
        keys.AddThemeConstantOverride("h_separation", 48);
        keys.AddThemeConstantOverride("v_separation", 8);
        page.AddChild(keys);
        foreach (var (actions, text) in Controls)
        {
            var line = UiTheme.Row(8);
            var caps = UiTheme.Row(4);
            caps.CustomMinimumSize = new Vector2(200, 0);
            foreach (var action in actions)
                if (glyphs.Of(action) is { } glyph) caps.AddChild(UiTheme.KeyCap(Glyphs.Word(glyph, key => _texts[new TextKey(key)])));
            line.AddChild(caps);
            line.AddChild(UiTheme.Label(_texts[new TextKey(text)]));
            keys.AddChild(line);
        }
        page.AddChild(UiTheme.Button(_texts[new(_practice.Active ? "ui.practice.stop" : "ui.practice.start")], TogglePractice));
        // the rebinding screen, when the game has one
        if (_systems?.Rebind is { } rebind) page.AddChild(UiTheme.Button(_texts[new("input.open")], rebind, true));
        return page;
    }

    private Control AboutPage()
    {
        var page = UiTheme.Column();
        page.AddChild(Text("ui.about"));
        page.AddChild(CreditsPage.Build(_texts));
        return page;
    }
}
