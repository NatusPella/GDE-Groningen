using Gde.Combat;
using Gde.Core;
using Gde.Game.Ui;
using Gde.Net;
using Gde.Net.Online;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The menu pages of playing together. Register them once; the menu asks for a new one each time it shows the part:
/// <c>MultiplayerPages.Register(systems.Pages, lan, texts)</c>.
/// </summary>
public static class MultiplayerPages
{
    public static void Register(IDictionary<string, Func<Control>> pages, LanGame lan, Texts texts)
    {
        pages["samen"] = () => new TogetherPage(lan, texts);
        pages["spelers"] = () => new PlayersPage(lan, texts);
        pages["uitnodigen"] = () => new InvitePage(lan, texts);
        pages["sessie"] = () => new SessionPage(lan, texts);
    }
}

/// <summary>
/// A page that builds itself again when <see cref="State"/> changes, keeping the focus on the button of the same
/// name; what changes all the time (distance, health) is updated in place by the page itself.
/// </summary>
public abstract partial class LanPage : VBoxContainer
{
    private readonly Texts _texts;
    private string? _built;

    protected LanPage(LanGame lan, Texts texts)
    {
        (Lan, _texts) = (lan, texts);
        AddThemeConstantOverride("separation", 18);
    }

    protected LanGame Lan { get; }

    protected string T(string key) => _texts[new TextKey(key)];

    public override void _Ready() => Rebuild();

    public override void _Process(double delta)
    {
        if (_built != State()) Rebuild();
    }

    protected virtual string State() => $"{Lan.Role}|{Lan.RoomCode}|{Lan.Message?.Id}|{Lan.Agreed}|{Lan.Listed}";

    protected abstract void Build();

    private void Rebuild()
    {
        var focused = IsInsideTree() && GetViewport().GuiGetFocusOwner() is { } owner && IsAncestorOf(owner) ? (string)owner.Name : null;
        _built = State();
        foreach (var child in GetChildren())
        {
            RemoveChild(child);
            child.QueueFree();
        }
        Build();
        if (focused is null) return;
        if (FindChild(focused, true, false) is Control again) again.GrabFocus();
        // the button that was pressed is gone with its view: the first field or button of the new one takes over
        else FirstChoice(this)?.GrabFocus();
    }

    // the first thing to type in or press; the arrow back only when there is nothing else
    private static Control? FirstChoice(Node root)
    {
        var all = root.FindChildren("*", "", true, false).OfType<Control>()
            .Where(c => c.FocusMode == FocusModeEnum.All && c is LineEdit or BaseButton { Disabled: false }).ToList();
        return all.FirstOrDefault(c => c.Name != "back") ?? all.FirstOrDefault();
    }

    /// <summary>Opens another screen of the menu this page stands in.</summary>
    protected void GoTo(string tab, string? part = null)
    {
        for (var node = GetParent(); node is not null; node = node.GetParent())
            if (node is Hud hud)
            {
                // the menu rebuilds its page: not while this button is still being pressed
                Callable.From(() => hud.OpenMenu(tab, part)).CallDeferred();
                return;
            }
    }

    protected static Label Paragraph(string text, int size = UiTheme.TextSize)
    {
        var label = UiTheme.Label(text, size);
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        return label;
    }

    /// <summary>A short line with a sign (.fijn).</summary>
    protected static HBoxContainer Fine(string icon, string text)
    {
        var row = UiTheme.Row(15);
        var sign = UiKit.Picture(icon, 45, UiTheme.Ink);
        sign.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        row.AddChild(sign);
        row.AddChild(Paragraph(text));
        return row;
    }

    protected static Button Named(Button button, string name)
    {
        button.Name = name;
        return button;
    }

    /// <summary>A round button with only a sign (.rondje); <paramref name="says"/> is its tooltip.</summary>
    protected static Button Round(string icon, string says, Action pressed)
    {
        var button = new Button
        {
            Icon = GD.Load<Texture2D>($"res://Ui/icons/{icon}.svg"), ExpandIcon = true, IconAlignment = HorizontalAlignment.Center,
            CustomMinimumSize = new Vector2(75, 75), TooltipText = says,
        };
        var box = UiTheme.Sheet(UiTheme.Paper, 5);
        box.SetCornerRadiusAll(38);
        box.SetContentMarginAll(17);
        var lit = (StyleBoxFlat)box.Duplicate();
        lit.BgColor = UiTheme.Yellow;
        foreach (var look in new[] { "normal", "pressed", "disabled" }) button.AddThemeStyleboxOverride(look, box);
        foreach (var look in new[] { "hover", "hover_pressed" }) button.AddThemeStyleboxOverride(look, lit);
        // the files are white, for tinting
        foreach (var look in new[] { "normal", "pressed", "hover", "focus", "hover_pressed" }) button.AddThemeColorOverride($"icon_{look}_color", UiTheme.Ink);
        button.Pressed += pressed;
        UiMotion.Pressable(button);
        return button;
    }

    /// <summary>A switch (.sw) after its words; the knob's place says on or off, the colour only helps.</summary>
    protected static Button Switch(string text, bool on, Action<bool> changed)
    {
        var button = new Button { ToggleMode = true, ButtonPressed = on, CustomMinimumSize = new Vector2(0, 75), SizeFlagsHorizontal = SizeFlags.ExpandFill };
        var clear = new StyleBoxFlat { BgColor = Colors.Transparent };
        foreach (var look in new[] { "normal", "pressed", "hover", "hover_pressed" }) button.AddThemeStyleboxOverride(look, clear);
        var row = UiTheme.Row(24);
        row.MouseFilter = MouseFilterEnum.Ignore;
        var label = UiTheme.Label(text, UiTheme.TileSize, true);
        label.VerticalAlignment = VerticalAlignment.Center;
        label.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        row.AddChild(label);
        var knob = new Control { CustomMinimumSize = new Vector2(81, 45), SizeFlagsVertical = SizeFlags.ShrinkCenter, MouseFilter = MouseFilterEnum.Ignore };
        knob.Draw += () =>
        {
            var track = UiTheme.Sheet(button.ButtonPressed ? UiTheme.Good : UiTheme.Paper2, 0);
            track.SetCornerRadiusAll(23);
            knob.DrawStyleBox(track, new Rect2(Vector2.Zero, knob.Size));
            var at = new Vector2(button.ButtonPressed ? knob.Size.X - 22.5f : 22.5f, knob.Size.Y / 2);
            knob.DrawCircle(at, 15, UiTheme.Ink, true, -1, true);
            knob.DrawCircle(at, 11, UiTheme.Paper, true, -1, true);
        };
        row.AddChild(knob);
        button.AddChild(row);
        row.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        (row.OffsetLeft, row.OffsetRight) = (12, -12);
        // a button does not grow with what stands on it
        row.MinimumSizeChanged += () => button.CustomMinimumSize = new Vector2(row.GetCombinedMinimumSize().X + 24, 75);
        button.Toggled += value =>
        {
            knob.QueueRedraw();
            changed(value);
        };
        return button;
    }

    protected LineEdit Field(string hint, string value, int length, Action<string> changed)
    {
        var field = new LineEdit
        {
            PlaceholderText = T(hint), Text = value, MaxLength = length, CustomMinimumSize = new Vector2(480, 0),
            SizeFlagsHorizontal = SizeFlags.ShrinkBegin, Name = hint.Replace('.', '_'),
        };
        field.TextChanged += t => changed(t);
        return field;
    }

    protected string Code => Lan.RoomCode.Length == RoomCipher.CodeLength ? RoomCipher.Format(Lan.RoomCode) : Lan.RoomCode;

    protected static string Signed(int players) => $"{players} / {Protocol.MaxPlayers}";
}

/// <summary>"Samen": open your game or join one. Two tiles and the public list; fields come after the choice.</summary>
public partial class TogetherPage(LanGame lan, Texts texts) : LanPage(lan, texts)
{
    private enum View { Start, Open, Join, Consent }

    // kept over rebuilds, so a wrong code does not wipe what was typed
    private string _name = "", _code = "", _address = "";
    private bool _wait, _byAddress;
    private View _view = View.Start;
    // what the player was after when the consent came in between
    private Action? _afterConsent;
    private View _consentFrom = View.Start;

    /// <summary>The code of an invitation link, until this page has shown it.</summary>
    public static string? Invitation { get; set; }

    private bool _invited;
    private static readonly string ChoicesPath = ProjectSettings.GlobalizePath("user://serverlijst.json");
    private readonly ListChoices _choices = ListChoices.Load(ChoicesPath);
    private int _chosen;

    private void Choose(Action change)
    {
        change();
        _choices.Save(ChoicesPath);
        _chosen++;
    }

    protected override string State() =>
        base.State() + $"|{Invitation}|{_view}|{_byAddress}|{Lan.Browsing}|{_chosen}" + string.Concat(Lan.Sessions.Select(s => $"|{s.Id}{s.Players}{s.Name}{s.Busy}"));

    public override void _ExitTree()
    {
        // nobody looks at the list any more
        if (!Lan.Online) Lan.SetBrowsing(false);
    }

    // B steps back to the two tiles first, only then out of the screen
    public override void _Input(InputEvent happened)
    {
        if (_view == View.Start || !IsVisibleInTree() || Touch.ScreenKeyboard.IsOpen || happened is not InputEventJoypadButton) return;
        if (!Controls.GameInput.Shared.Pressed(happened, "menu_cancel")) return;
        (_view, _afterConsent) = (View.Start, null);
        GetViewport().SetInputAsHandled();
    }

    protected override void Build()
    {
        if (Lan.Online)
        {
            if (Lan.Message is { } busy) AddChild(Fine("hourglass", T(busy.Id)));
            if (Lan.Role is LanRole.Searching or LanRole.Joining)
                AddChild(Named(UiKit.Knob("x", T("multiplayer.leave"), Lan.Leave), "stop"));
            return;
        }
        if (Invitation is { } code) (Invitation, _code, _view, _invited) = (null, code, View.Join, true);
        switch (_view)
        {
            case View.Start: BuildStart(); break;
            case View.Open: BuildOpen(); break;
            case View.Join: BuildJoin(); break;
            case View.Consent: BuildConsent(); break;
        }
        if (Lan.Message is { } message) AddChild(Fine("warning", T(message.Id)));
    }

    private void Show(View view) => _view = view;

    private void BuildStart()
    {
        var tiles = UiTheme.Row(27);
        tiles.CustomMinimumSize = new Vector2(0, 255);
        var open = UiKit.Tile("lock-simple-open", T("multiplayer.host"), () => Show(View.Open));
        // the one yellow button of this screen
        var yellow = UiTheme.Sheet(UiTheme.Yellow, 6);
        open.AddThemeStyleboxOverride("normal", yellow);
        open.AddThemeStyleboxOverride("hover", yellow);
        open.AddToGroup(PauseMenu.Primary);
        var join = UiKit.Tile("key", T("multiplayer.join"), () => Show(View.Join));
        // no second yellow tile under the mouse
        join.AddThemeStyleboxOverride("hover", UiTheme.Sheet(UiTheme.Selected, 0));
        foreach (var tile in new[] { Named(open, "open"), Named(join, "join") })
        {
            tile.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            tiles.AddChild(tile);
        }
        var left = UiTheme.Column(21);
        left.AddChild(tiles);
        left.AddChild(Fine("shield", T("multiplayer.ip_line")));
        left.CustomMinimumSize = new Vector2(780, 0);

        var right = UiTheme.Column(12);
        right.AddChild(UiKit.Caption("globe-hemisphere-east", T("multiplayer.public")));
        if (!Lan.Agreed)
            right.AddChild(Named(UiKit.Knob("globe-hemisphere-east", T("multiplayer.internet.title"), () => Ask(null)), "internet"));
        else
        {
            // consent was given: the list is what the player came to see
            if (!Lan.Browsing) Lan.SetBrowsing(true);
            var rows = UiTheme.Column(12);
            string[] orders = ["Volgorde: meedoen eerst", "Volgorde: meeste spelers", "Volgorde: naam"];
            if (Lan.Sessions.Count > 1) rows.AddChild(Named(UiKit.Chip("", orders[(int)_choices.Order], false, () => Choose(_choices.NextOrder)), "order"));
            foreach (var row in _choices.Arrange(Lan.Sessions))
            {
                var button = UiKit.RowButton(row.Full ? "lock-simple" : "users-three", row.Name,
                    row.Busy is { } word ? $"{row.Players} / {row.Max} · {T("multiplayer.list.busy." + word)}" : $"{row.Players} / {row.Max}", () => Lan.JoinListed(row, _name));
                button.Disabled = row.Full;
                var line = UiTheme.Row(12);
                button.SizeFlagsHorizontal = SizeFlags.ExpandFill;
                line.AddChild(Named(button, "row" + row.Id));
                line.AddChild(Named(UiKit.Chip("", _choices.Favourite(row) ? "Favoriet" : "Onthouden", _choices.Favourite(row), () => Choose(() => _choices.ToggleFavourite(row))), "fav" + row.Id));
                line.AddChild(Named(UiKit.Chip("", "Verberg", false, () => Choose(() => _choices.Hide(row))), "hide" + row.Id));
                rows.AddChild(line);
            }
            if (Lan.Sessions.Count == 0) rows.AddChild(Fine("hourglass", T("multiplayer.list.none")));
            right.AddChild(rows);
            right.AddChild(Named(UiKit.Knob("x-circle", T("multiplayer.consent.withdraw"), () =>
            {
                Lan.SetBrowsing(false);
                Lan.Consent?.Withdraw();
            }), "withdraw"));
        }
        AddChild(UiKit.Columns(left, right));
    }

    private Control Back(string heading)
    {
        var row = UiTheme.Row(18);
        row.AddChild(Named(Round("caret-left", T("multiplayer.back"), () =>
        {
            _view = View.Start;
            _afterConsent = null;
        }), "back"));
        row.AddChild(UiTheme.Label(heading, UiTheme.ButtonSize, true));
        return row;
    }

    private void BuildOpen()
    {
        AddChild(Back(T("multiplayer.host")));
        AddChild(Field("multiplayer.page.name", _name, 24, t => _name = t));
        var wait = Switch(T("multiplayer.lobby.wait"), _wait, on => _wait = on);
        wait.Name = "wait";
        wait.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        AddChild(wait);
        var here = Named(UiKit.Knob("wifi-high", T("multiplayer.host.here"), () => Opened(Lan.Host(_name)), true), "host");
        here.AddToGroup(PauseMenu.Primary);
        var buttons = UiTheme.Row(27);
        buttons.AddChild(here);
        buttons.AddChild(Named(UiKit.Knob("globe-hemisphere-east", T("multiplayer.internet.title"), () => Online(() => Opened(Lan.HostOnline(_name)))), "hostonline"));
        AddChild(buttons);
        AddChild(Fine("shield", T("multiplayer.ip_line")));
    }

    private void BuildJoin()
    {
        AddChild(Back(T("multiplayer.join")));
        if (_invited) AddChild(Fine("users-three", T("multiplayer.invited")));
        AddChild(Field("multiplayer.page.name", _name, 24, t => _name = t));
        var code = Field("multiplayer.code", _code, 11, t => _code = t);
        AddChild(code);
        if (_byAddress) AddChild(Field("multiplayer.page.address", _address, 40, t => _address = t));
        var go = Named(UiKit.Knob("users-three", T("multiplayer.join.go"), () =>
        {
            if (_byAddress) Lan.JoinAddress(_address, _code, _name);
            // the longer code goes over the internet: ask first
            else if (RoomCipher.Parse(_code) is not null) Online(() => Lan.Join(_code, _name));
            else Lan.Join(_code, _name);
        }, true), "go");
        go.AddToGroup(PauseMenu.Primary);
        var buttons = UiTheme.Row(27);
        buttons.AddChild(go);
        buttons.AddChild(Named(UiKit.Knob("map-pin", T(_byAddress ? "multiplayer.join.code_only" : "multiplayer.join_address"), () => _byAddress = !_byAddress), "address"));
        AddChild(buttons);
        AddChild(Fine("shield", T("multiplayer.ip_line")));
        // down from the code, or done on the keyboard, is joining and not the button beside it
        if (!_byAddress) code.FocusNeighborBottom = code.GetPathTo(go);
        code.TextSubmitted += _ => go.EmitSignal(BaseButton.SignalName.Pressed);
    }

    // nothing over the internet before the player said yes (constitution 4a)
    private void Online(Action then)
    {
        if (Lan.Agreed) then();
        else Ask(then);
    }

    private void Ask(Action? then)
    {
        (_consentFrom, _afterConsent, _view) = (_view, then, View.Consent);
    }

    private void BuildConsent()
    {
        AddChild(Back(T("multiplayer.internet.title")));
        AddChild(Fine("shield", T("multiplayer.consent.who")));
        var yes = Named(UiKit.Knob("check", T("multiplayer.consent.give"), () =>
        {
            Lan.Consent?.Give();
            _view = _consentFrom;
            var then = _afterConsent;
            _afterConsent = null;
            then?.Invoke();
        }, true), "consent");
        yes.AddToGroup(PauseMenu.Primary);
        AddChild(yes);
    }

    private void Opened(bool ok)
    {
        if (ok && _wait) Lan.Lobby.Gather();
    }
}

/// <summary>"Spelers": who is here as cards with their shape, what to do with the chosen one, and what to propose.</summary>
public partial class PlayersPage(LanGame lan, Texts texts) : LanPage(lan, texts)
{
    private const long Gift = 50, ClubGift = 250;
    private const int CardHeight = 390;

    private readonly List<PlayerView> _players = [];
    private readonly List<(PlayerId Id, Label Distance, Control Hearts)> _live = [];
    private PlayerId _chosen;
    private long _changed;
    private Label? _says;

    protected override string State()
    {
        Lan.CopyPlayers(_players);
        return base.State() + Lan.Session.Groups.Save().ToJsonString() + $"|{_chosen.Value}|{_changed}|{Lan.Session.Combat.View(Lan.Me).Passive}" + string.Concat(_players.Select(p =>
            $"|{p.Id.Value}{p.Connected}{Lan.NameOf(p.Id)}{Lan.Session.Colours.Of(p.Id)}{Lan.InVehicle(p.Id)}{Lan.Session.Story.CurrentStep(p.Id)?.Id}{Lan.Session.HomeRooms.MayEnter(Lan.Me, p.Id.Value)}"));
    }

    public override void _Process(double delta)
    {
        base._Process(delta);
        if (_live.Count == 0) return;
        Lan.CopyPlayers(_players);
        var me = _players.FirstOrDefault(p => p.Id == Lan.Me).Position;
        foreach (var (id, distance, hearts) in _live)
        {
            var at = _players.FirstOrDefault(p => p.Id == id).Position;
            var text = id == Lan.Me || at == default || me == default ? " "
                : $"{PlayerMark.Distance(me.DistanceTo(at))} {T("multiplayer.compass." + PlayerMark.Compass(at.X - me.X, at.Y - me.Y))}";
            // the connection in plain words, only known to whoever runs the world
            if (id != Lan.Me && Lan.Hosted?.TryStatus(id, out var link) == true && link != LinkStatus.Ok)
                text = T(link == LinkStatus.Lag ? "multiplayer.link.poor" : "multiplayer.link.gone");
            if (distance.Text != text) distance.Text = text;
            var blocks = (int)Math.Ceiling(Lan.Session.Combat.View(id).Health / Lan.Session.CombatCatalog.Rules.MaxHealth * 5);
            if (hearts.HasMeta("blocks") && hearts.GetMeta("blocks").AsInt32() == blocks) continue;
            hearts.SetMeta("blocks", blocks);
            foreach (var child in hearts.GetChildren()) child.QueueFree();
            hearts.AddChild(new Blocks(blocks, 5, true));
        }
    }

    protected override void Build()
    {
        _live.Clear();
        if (!Lan.Online) return;
        Lan.CopyPlayers(_players);
        var present = _players.Where(p => p.Connected).OrderBy(p => p.Id != Lan.Me).ToList();
        var others = present.Where(p => p.Id != Lan.Me).ToList();
        if (others.All(p => p.Id != _chosen)) _chosen = others.Count > 0 ? others[0].Id : default;
        if (Lan.Message is { Id: "multiplayer.waiting" } waiting) AddChild(Fine("hourglass", T(waiting.Id)));

        var cards = new GridContainer { Columns = 3 };
        cards.AddThemeConstantOverride("h_separation", 21);
        cards.AddThemeConstantOverride("v_separation", 21);
        foreach (var p in present) cards.AddChild(Card(p));
        var invite = Named(UiKit.Tile("plus", T("multiplayer.invite"), () => GoTo("samen", "uitnodigen")), "invite");
        invite.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        invite.CustomMinimumSize = new Vector2(270, CardHeight);
        cards.AddChild(invite);

        var left = UiTheme.Column(18);
        left.AddChild(cards);
        left.AddChild(UiKit.Caption("users-three", T("multiplayer.propose")));
        var tiles = UiTheme.Row(21);
        tiles.CustomMinimumSize = new Vector2(0, 141);
        foreach (var (name, icon, key, pressed) in new (string, string, string, Action)[]
        {
            ("travel", "car", "multiplayer.propose.travel", () => GoTo("kaart")),
            ("night", "moon", "multiplayer.propose.night", () => Lan.Submit(new Gde.Environment.ProposeTimeSkipCommand(Lan.Me, Gde.Environment.SkipKind.Wait, Gde.Story.StoryFacts.NightFrom))),
            ("mission", "flag", "multiplayer.propose.mission", () => GoTo("spelen", "verhaal")),
            ("game", "dice-five", "multiplayer.propose.game", () => GoTo("spelen", "sport")),
        })
        {
            var tile = Named(UiKit.Tile(icon, T(key), pressed, iconSize: 57), name);
            tile.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            tiles.AddChild(tile);
        }
        left.AddChild(tiles);
        // working together: the others get "Meedoen?", a team bonus on what you earn there
        left.AddChild(UiKit.Caption("users-three", T("multiplayer.crew.title")));
        // wraps: the buttons of a row would push the column on the right off the page
        var crews = new HFlowContainer();
        crews.AddThemeConstantOverride("h_separation", 21);
        crews.AddThemeConstantOverride("v_separation", 15);
        foreach (var kind in CrewSystem.Kinds)
        {
            var ask = Named(UiTheme.Button(T("multiplayer.crew.kind." + kind), () => Lan.Submit(new StartParticipationCommand(Lan.Me, CrewSystem.Prefix + kind))), "crew" + kind);
            ask.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            crews.AddChild(ask);
        }
        crews.AddChild(Named(UiTheme.Button(T("multiplayer.crew.leave"), () => Lan.Submit(new LeaveCrewCommand(Lan.Me))), "crewleave"));
        left.AddChild(crews);

        var right = UiTheme.Column(15);
        right.AddChild(UiTheme.Label(T("multiplayer.code"), UiTheme.HelpSize));
        var code = Named(UiTheme.Button(Code, () => DisplayServer.ClipboardSet(Lan.RoomCode)), "code");
        code.AddThemeFontSizeOverride("font_size", 54);
        code.SizeFlagsHorizontal = SizeFlags.Fill;
        code.TooltipText = T("multiplayer.page.copy");
        right.AddChild(code);
        if (others.Count > 0) Actions(right, others.First(p => p.Id == _chosen));
        right.AddChild(new Control { SizeFlagsVertical = SizeFlags.ExpandFill, MouseFilter = MouseFilterEnum.Ignore });
        var passive = Switch(T("multiplayer.passive"), Lan.Session.Combat.View(Lan.Me).Passive, on => Lan.Submit(new PassiveCommand(Lan.Me, on)));
        passive.Name = "passive";
        right.AddChild(passive);
        if (!Lan.Session.Groups.Alone(Lan.Me))
            right.AddChild(Named(UiKit.Knob("book-open", T("multiplayer.groups.own"), () => Lan.Submit(new Gde.Story.GoOwnStory(Lan.Me))), "ownstory"));
        right.AddChild(Named(UiKit.Knob("sign-out", T("multiplayer.leave"), Lan.Leave), "leave"));

        var line = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore };
        var edge = new StyleBoxFlat { BgColor = Colors.Transparent, BorderColor = UiTheme.Ink, BorderWidthLeft = UiTheme.Edge };
        edge.ContentMarginLeft = 30;
        line.AddThemeStyleboxOverride("panel", edge);
        line.AddChild(right);
        AddChild(UiKit.Columns(left, line, 465));
        _Process(0);
    }

    private Button Card(PlayerView p)
    {
        var mine = p.Id == Lan.Me;
        var name = mine ? T("multiplayer.you") : NameOf(p.Id);
        // wide enough for a mission title and "in jouw groep"
        var button = new Button { SizeFlagsHorizontal = SizeFlags.ExpandFill, CustomMinimumSize = new Vector2(270, CardHeight), Name = "player" + p.Id.Value };
        var box = !mine && p.Id == _chosen ? UiTheme.Chosen(6) : UiTheme.Sheet(UiTheme.Paper, 0);
        button.AddThemeStyleboxOverride("normal", box);
        button.AddThemeStyleboxOverride("pressed", box);
        button.AddThemeStyleboxOverride("hover", UiTheme.Sheet(UiTheme.Yellow, 0));
        if (!mine) button.Pressed += () => _chosen = p.Id;
        var column = UiTheme.Column(9);
        column.Alignment = BoxContainer.AlignmentMode.Center;
        column.MouseFilter = MouseFilterEnum.Ignore;
        column.AddChild(PlayerShapes.Badge(PlayerMark.Of(p.Id), PlayerShapes.Colour(Lan.Session.Colours, p.Id),
            Lan.InVehicle(p.Id) ? "car" : "person-simple-walk"));
        var label = UiTheme.Label(name, 34, true);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.ClipText = true;
        label.TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis;
        column.AddChild(label);
        var hearts = new CenterContainer { MouseFilter = MouseFilterEnum.Ignore, CustomMinimumSize = new Vector2(0, 27) };
        column.AddChild(hearts);
        var distance = UiTheme.Label(" ", UiTheme.HelpSize, false, UiTheme.SoftInk);
        distance.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(distance);
        // who plays what: the step of their own story, and whether that is with me
        var story = UiTheme.Label(StoryLine(p.Id), UiTheme.HelpSize);
        story.HorizontalAlignment = HorizontalAlignment.Center;
        story.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        story.MaxLinesVisible = 2;
        story.TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis;
        column.AddChild(story);
        button.AddChild(column);
        column.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        (column.OffsetLeft, column.OffsetRight) = (12, -12);
        UiMotion.Pressable(button);
        _live.Add((p.Id, distance, hearts));
        return button;
    }

    private string NameOf(PlayerId id) => Lan.NameOf(id) is { Length: > 0 } known ? known : T("multiplayer.anonymous");

    private string StoryLine(PlayerId id)
    {
        var step = Lan.Session.Story.CurrentStep(id) is { } current ? T(current.Title) : "";
        if (id == Lan.Me || !Lan.Session.Groups.Together(Lan.Me, id)) return step;
        var with = T("multiplayer.groups.with_you");
        return step.Length == 0 ? with : $"{step} · {with}";
    }

    // round buttons for the chosen player; the line under them says what the focused one does
    private void Actions(VBoxContainer into, PlayerView p)
    {
        var (id, name) = (p.Id, Lan.NameOf(p.Id));
        into.AddChild(UiTheme.Label(NameOf(id), UiTheme.ButtonSize, true));
        var row = new HFlowContainer();
        row.AddThemeConstantOverride("h_separation", 15);
        row.AddThemeConstantOverride("v_separation", 15);
        _says = UiTheme.Label(" ", UiTheme.HelpSize, false, UiTheme.SoftInk);
        void Add(string node, string icon, string key, Action pressed)
        {
            var says = T(key);
            var button = Named(Round(icon, says, pressed), node);
            button.FocusEntered += () => _says!.Text = says;
            button.MouseEntered += () => _says!.Text = says;
            row.AddChild(button);
        }
        if (!Lan.Session.Groups.Together(Lan.Me, id))
            Add("group", "users-three", "multiplayer.groups.ask", () => Lan.Submit(new Gde.Story.InviteToGroup(Lan.Me, id)));
        Add("route", "path", "multiplayer.page.route", () =>
        {
            Lan.CopyPlayers(_players);
            var at = _players.FirstOrDefault(o => o.Id == id).Position;
            if (at == default) return;
            Lan.Submit(new Gde.Atlas.SetWaypoint(Lan.Me, at.X, at.Y));
            _says!.Text = T("multiplayer.page.route_set");
        });
        Add("join", "person-simple-walk", "together.travel.go", () => Lan.Submit(new JoinPlayerCommand(Lan.Me, id)));
        Add("goal", "flag", "together.goal.share", () =>
        {
            Lan.Submit(new ShareGoalCommand(Lan.Me, id));
            if (Lan.Session.Map.Waypoint(Lan.Me) is not null) _says!.Text = T("together.goal.sent");
        });
        Add("give", "hand-coins", "multiplayer.page.give_short", () => Lan.Submit(new GiveMoneyCommand(Lan.Me, id, Gift)));
        Add("home", "house-simple", "multiplayer.home.invite", () =>
        {
            Lan.Submit(new InviteHomeCommand(Lan.Me, id));
            _says!.Text = T("multiplayer.home.asked");
        });
        if (Lan.Session.HomeRooms.MayEnter(Lan.Me, id.Value))
            Add("visit", "house-line", "multiplayer.home.visit", () => Lan.Visit?.Invoke(id));
        var muted = Lan.Inbox.IsMuted(id, name);
        Add("mute", muted ? "speaker-x" : "speaker-high", muted ? "multiplayer.page.unmute" : "multiplayer.page.mute", () =>
        {
            Lan.Inbox.Mute(id, name, !muted);
            _changed++;
        });
        var blocked = Lan.Inbox.IsBlocked(id, name);
        Add("block", blocked ? "eye" : "eye-slash", blocked ? "multiplayer.page.unblock" : "multiplayer.page.block", () =>
        {
            Lan.Inbox.Block(id, name, !blocked);
            _changed++;
        });
        // removing somebody is a vote of the others, never a right of who runs the game (ADR 0069)
        Add("remove", "x", "multiplayer.page.remove", () => Lan.Submit(new ProposeKickCommand(Lan.Me, id)));
        into.AddChild(row);
        into.AddChild(_says);
        if (!Lan.Session.Groups.Together(Lan.Me, id))
            into.AddChild(Named(UiKit.Knob("handshake", T("multiplayer.groups.ask"), () => Lan.Submit(new Gde.Story.InviteToGroup(Lan.Me, id))), "ask"));
        // a second row: the eight round buttons do not fit on one
        var clubs = UiTheme.Row(15);
        if (Lan.Session.Football.Career(id) is not null)
        {
            var friendly = Named(Round("soccer-ball", T("together.club.friendly"), () => Lan.Submit(new ProposeClubCommand(Lan.Me, id, ClubProposalKind.Friendly))), "friendly");
            var gift = Named(Round("trophy", T("together.club.give"), () => Lan.Submit(new ProposeClubCommand(Lan.Me, id, ClubProposalKind.Gift, ClubGift))), "clubgift");
            foreach (var button in new[] { friendly, gift })
            {
                button.FocusEntered += () => _says!.Text = button.TooltipText;
                button.MouseEntered += () => _says!.Text = button.TooltipText;
                clubs.AddChild(button);
            }
        }
        into.AddChild(clubs);
        var records = PeerRecords.Compare(Lan.Session, Lan.Me, id, 3);
        if (records.Count == 0) return;
        into.AddChild(UiTheme.Label(T("together.records.title"), UiTheme.HelpSize, true));
        foreach (var (activity, mine, theirs) in records)
        {
            var title = Lan.Session.Activities.Data.Find(activity) is { } found ? T(found.Title.Id) : activity;
            into.AddChild(Paragraph(string.Format(T("together.records.line"), title, mine, NameOf(id), theirs), UiTheme.HelpSize));
        }
    }
}

/// <summary>"Uitnodigen": the room code to pass on, and whether the session stands in the public list.</summary>
public partial class InvitePage(LanGame lan, Texts texts) : LanPage(lan, texts)
{
    private string _session = "";

    protected override void Build()
    {
        if (!Lan.Online || Lan.RoomCode.Length == 0)
        {
            AddChild(Fine("info", T("multiplayer.page.not_online")));
            return;
        }
        var left = UiTheme.Column(21);
        var box = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore };
        box.AddThemeStyleboxOverride("panel", UiTheme.Sheet(UiTheme.Paper, 6));
        var code = UiTheme.Label(Code, 84, true);
        code.HorizontalAlignment = HorizontalAlignment.Center;
        code.CustomMinimumSize = new Vector2(0, 135);
        code.VerticalAlignment = VerticalAlignment.Center;
        box.AddChild(code);
        left.AddChild(box);
        var copy = Named(UiKit.Knob("clipboard-text", T("multiplayer.page.copy"), () => DisplayServer.ClipboardSet(Lan.RoomCode), true), "copy");
        copy.AddToGroup(PauseMenu.Primary);
        left.AddChild(copy);
        // only the longer code: a link holds no address, and a session here has one of those
        if (RoomCipher.Parse(Lan.RoomCode) is { } room)
            left.AddChild(Named(UiKit.Knob("globe-hemisphere-east", T("multiplayer.invite.link"), () => DisplayServer.ClipboardSet(Release.InviteLink.Make(room))), "copylink"));
        left.AddChild(Fine("shield", T("multiplayer.ip_line")));
        left.CustomMinimumSize = new Vector2(600, 0);
        left.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;

        var right = UiTheme.Column(18);
        // offering it on the public list is up to who opened it (constitution 4b), and only over the internet
        if (Lan.Role == LanRole.Hosting && Lan.OverInternet)
        {
            var listed = Switch(T("multiplayer.list.public"), Lan.Listed, on =>
            {
                if (on) Lan.MakePublic(_session);
                else Lan.MakePrivate();
            });
            listed.Name = "public";
            right.AddChild(listed);
            if (!Lan.Listed)
            {
                right.AddChild(Field("multiplayer.list.name", _session, NameFilter.MaxSessionName, t => _session = t));
                right.AddChild(Paragraph(T("multiplayer.list.shows"), UiTheme.HelpSize));
            }
        }
        if (Lan.Message is { Id: not ("multiplayer.hosting" or "multiplayer.hosting_online" or "multiplayer.joined") } message)
            right.AddChild(Fine("info", T(message.Id)));
        AddChild(UiKit.Columns(left, right));
    }

    // a switch that could not be turned on (a refused name) goes back off
    protected override string State() => base.State() + $"|{Lan.OverInternet}";
}

/// <summary>"Sessie": the own colour, calls to the others, and that the world goes on.</summary>
public partial class SessionPage(LanGame lan, Texts texts) : LanPage(lan, texts)
{
    protected override string State() => base.State() + $"|{Lan.Inbox.Phrases}|{Lan.Session.Colours.Of(Lan.Me)}";

    protected override void Build()
    {
        if (!Lan.Online)
        {
            AddChild(Fine("info", T("multiplayer.page.not_online")));
            return;
        }
        AddChild(Fine("clock", T("multiplayer.world_runs")));

        AddChild(UiKit.Caption("palette", T("multiplayer.colour.mine")));
        var colours = UiTheme.Row(18);
        var chosen = Lan.Session.Colours.Of(Lan.Me);
        for (var i = 0; i < Gde.Moves.ColourSystem.Colours.Length; i++)
        {
            var number = i;
            var swatch = new Button { CustomMinimumSize = new Vector2(96, 96), Name = "colour" + i, TooltipText = T("colour." + i) };
            var clear = i == chosen ? UiTheme.Chosen(0) : new StyleBoxFlat { BgColor = Colors.Transparent };
            swatch.AddThemeStyleboxOverride("normal", clear);
            swatch.AddThemeStyleboxOverride("pressed", clear);
            // the own shape in that colour: colour is never the only difference, the chosen one has a tick
            var badge = PlayerShapes.Badge(PlayerMark.Of(Lan.Me), new Color((uint)(Gde.Moves.ColourSystem.Colours[i] << 8 | 0xff)), i == chosen ? "check" : "", 66);
            swatch.AddChild(badge);
            (badge.Position, badge.Size) = (new Vector2(15, 15), new Vector2(66, 66));
            swatch.Pressed += () => Lan.Submit(new Gde.Moves.SetColourCommand(Lan.Me, number));
            colours.AddChild(swatch);
        }
        AddChild(colours);

        AddChild(UiKit.Caption("megaphone", T("multiplayer.calls")));
        var pings = UiTheme.Row(36);
        for (var i = 0; i < 3; i++)
        {
            var call = UiTheme.Row(12);
            call.AddChild(UiTheme.KeyCap((7 + i).ToString()));
            call.AddChild(UiTheme.Label(T("multiplayer.ping." + i)));
            pings.AddChild(call);
        }
        AddChild(pings);
        var phrases = Switch(T("multiplayer.phrases"), Lan.Inbox.Phrases, on => Lan.Inbox.Phrases = on);
        phrases.Name = "phrases";
        phrases.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        AddChild(phrases);
        if (!Lan.Inbox.Phrases) return;
        var grid = new HFlowContainer();
        grid.AddThemeConstantOverride("h_separation", 12);
        grid.AddThemeConstantOverride("v_separation", 12);
        for (var i = 0; i < Phrases.Count; i++)
        {
            var number = i;
            grid.AddChild(Named(UiKit.Chip("", T("multiplayer.phrase." + i), false, () => Lan.Submit(new SayCommand(Lan.Me, number))), "phrase" + i));
        }
        AddChild(grid);
    }
}
