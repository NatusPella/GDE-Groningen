using Gde.Game.Audio;
using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Phone;

/// <summary>The phone, a Pixie Vouw 11 (phone.js): Contacten with calls, and Berichten grouped per sender.</summary>
public partial class PhoneScreen : Control
{
    private sealed record Contact(string Id, TextKey Name, TextKey Sub, string[] Lines);

    // the women among the residents one can phone (acq.name.*): their lines get the woman's take
    private static readonly HashSet<string> Women =
        ["Anita", "Annelies", "Femke", "Fenna", "Geertje", "Hanneke", "Iris", "Janna", "Lieke", "Marijke", "Mirjam", "Nienke", "Noor", "Roos", "Sanne", "Tineke", "Wilma", "Yara"];

    private const double RingSeconds = 0.9;
    // the design (.telefoon, .face, .gesprek) at one and a half times
    private const int Wide = 1500, High = 840, ListWide = 570, FaceSmall = 84, FaceBig = 168, NameSize = 31, NameBig = 48, BubbleSize = 31;

    private readonly Texts _texts;
    private readonly PhoneSystem _phone;
    private readonly DeterministicRandom _random = new((ulong)DateTime.Now.Ticks);
    private VBoxContainer _list = null!, _detail = null!;
    private ScrollContainer _scroll = null!, _right = null!;
    private Button _contactsTab = null!, _messagesTab = null!;
    private bool _onMessages;
    private TextKey? _thread;
    private Contact? _call;
    private double _ringing;
    private int _seen = -1;

    /// <summary>What a contact can do for the caller: the line they answer with (null keeps their small talk) and buttons.</summary>
    public Func<string, (string? Line, List<(string Label, ICommand Command)> Actions)>? Service { get; set; }

    public event Action<ICommand>? Command;
    public event Action? Closed;

    public PlayerId Me { get; set; }

    /// <summary>Whether the story has introduced a contact to this player.</summary>
    public Func<string, bool>? Known { get; set; }

    /// <summary>Whether this player plays Tessa: the one who travels along is the other of the two.</summary>
    public Func<bool>? Tessa { get; set; }

    public PhoneScreen() : this(new PhoneSystem(), Texts.Load()) { }

    public PhoneScreen(PhoneSystem phone, Texts texts)
    {
        (_phone, _texts) = (phone, texts);
        Visible = false;
        SetAnchorsPreset(LayoutPreset.FullRect);
    }

    private string T(string key) => _texts[new TextKey(key)];

    private IEnumerable<Contact> Contacts() =>
    [
        new("buddy", new(Tessa?.Invoke() == true ? "phone.contact.tammo" : "phone.contact.tessa"), new("phone.sub.buddy"), ["phone.call.buddy.1", "phone.call.buddy.2", "phone.call.buddy.3"]),
        new("berend", new("phone.contact.berend"), new("phone.sub.berend"), ["phone.call.berend"]),
        new("garage", new("phone.contact.garage"), new("phone.sub.garage"), ["phone.call.garage"]),
        new("wacht", new("phone.contact.wacht"), new("phone.sub.wacht"), ["phone.call.wacht"]),
        new("taxi", new("phone.contact.taxi"), new("phone.sub.taxi"), ["phone.call.taxi"]),
        new("mam", new("phone.contact.mam"), new("phone.sub.mam"), ["phone.call.mam.1", "phone.call.mam.2", "phone.call.mam.3"]),
        .. Known?.Invoke("jelle") == true
            ? new Contact[] { new("jelle", new("phone.contact.jelle"), new("phone.sub.jelle"), ["phone.call.jelle.1", "phone.call.jelle.2", "phone.call.jelle.3"]) }
            : [],
        .. _phone.Contacts(Me).Select(r => new Contact($"resident{r}", new($"acq.name.{r}"), new("acq.phone.sub"),
            ["acq.phone.call.0", "acq.phone.call.1", "acq.phone.call.2"])),
    ];

    public override void _Ready()
    {
        Theme = UiTheme.Theme;
        var centre = new CenterContainer();
        centre.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(centre);
        var panel = new PanelContainer { CustomMinimumSize = new Vector2(Wide, High) };
        // paper like every screen; the round green edge says it is the phone
        var back = UiTheme.Sheet(UiTheme.Paper, 6);
        back.BorderColor = UiTheme.Green;
        back.SetContentMarginAll(30);
        back.SetBorderWidthAll(9);
        back.SetCornerRadiusAll(30);
        panel.AddThemeStyleboxOverride("panel", back);
        centre.AddChild(panel);
        var rows = UiTheme.Column(18);
        panel.AddChild(rows);

        // the name of the phone stands on a line of its own, free of the tabs
        var head = UiTheme.Row(18);
        var title = UiTheme.Title("device-mobile", T("phone.title"));
        title.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        head.AddChild(title);
        var close = UiTheme.Button(T("phone.close"), Close);
        close.Icon = Icons.Get("x", 36);
        close.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        head.AddChild(close);
        rows.AddChild(head);

        var tabs = UiTheme.Row(12);
        var group = new ButtonGroup();
        Button Tab(string icon, Action pressed)
        {
            var tab = new Button { ToggleMode = true, ButtonGroup = group, Icon = Icons.Get(icon, 36) };
            tab.Pressed += pressed;
            tabs.AddChild(tab);
            return tab;
        }
        _contactsTab = Tab("users-three", () => Show(false));
        _messagesTab = Tab("chat-text", () => Show(true));
        _appsTab = Tab("device-mobile", () => Show(false, true));
        _appsTab.Text = T("phone.tab.apps");
        _contactsTab.ButtonPressed = true;
        rows.AddChild(tabs);

        var columns = UiTheme.Row(UiKit.ColumnGap);
        columns.SizeFlagsVertical = SizeFlags.ExpandFill;
        _scroll = new ScrollContainer { ScrollHintMode = ScrollContainer.ScrollHintModeEnum.All, CustomMinimumSize = new Vector2(ListWide, 0), HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true };
        _list = UiTheme.Column(12);
        _list.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        // room round the list, so the focus ring is not cut off
        var room = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) room.AddThemeConstantOverride(side, 12);
        room.AddChild(_list);
        _scroll.AddChild(room);
        columns.AddChild(_scroll);
        _right = new ScrollContainer { ScrollHintMode = ScrollContainer.ScrollHintModeEnum.All, SizeFlagsHorizontal = SizeFlags.ExpandFill, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true };
        _detail = UiTheme.Column(18);
        _detail.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _right.AddChild(_detail);
        columns.AddChild(_right);
        rows.AddChild(columns);
    }

    public void Open(bool messages = false)
    {
        Visible = true;
        (messages ? _messagesTab : _contactsTab).ButtonPressed = true;
        Show(messages);
        (messages ? _messagesTab : _contactsTab).GrabFocus();
    }

    public void Close()
    {
        if (!Visible) return;
        Visible = false;
        _call = null;
        Closed?.Invoke();
    }

    // LB and RB leaf through the three tabs, as in the menu
    public override void _Input(InputEvent happened)
    {
        if (!IsVisibleInTree() || happened is not InputEventJoypadButton) return;
        var input = Controls.GameInput.Shared;
        var step = input.Pressed(happened, "menu_prev") ? -1 : input.Pressed(happened, "menu_next") ? 1 : 0;
        if (step == 0) return;
        var tabs = new[] { _contactsTab, _messagesTab, _appsTab };
        var tab = tabs[(Array.FindIndex(tabs, t => t.ButtonPressed) + step + tabs.Length) % tabs.Length];
        tab.ButtonPressed = true;
        Show(tab == _messagesTab, tab == _appsTab);
        tab.GrabFocus();
        GetViewport().SetInputAsHandled();
    }

    private void Show(bool messages, bool apps = false)
    {
        (_onMessages, _onApps, _app) = (messages, apps, null);
        _thread = null;
        _call = null;
        Clear(_detail);
        Fill();
        Rest();
    }

    // the right half is never empty: the first of the list stands there until something else is chosen
    private void Rest()
    {
        if (_onApps) OpenApp(Apps[0].Id);
        else if (!_onMessages) Card(Contacts().First());
        else if (_phone.Messages(Me) is { Count: > 0 } all) OpenThread(all[^1].Sender);
        else
        {
            Big("chat-text", T("phone.empty.title"));
            Text(_detail, T("phone.empty.text"));
        }
    }

    private void Big(string icon, string heading)
    {
        _detail.AddChild(Face(icon, "", FaceBig));
        Text(_detail, heading, NameBig).HorizontalAlignment = HorizontalAlignment.Center;
    }

    private void Card(Contact contact)
    {
        Head(contact, FaceBig);
        Text(_detail, _texts[contact.Sub]).HorizontalAlignment = HorizontalAlignment.Center;
        var call = UiTheme.Button(T("phone.call_button"), () => Call(contact), true);
        call.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        _detail.AddChild(call);
    }

    private void Head(Contact contact, int face)
    {
        var name = _texts[contact.Name];
        _detail.AddChild(Face(SignOf(contact.Id), name, face));
        Text(_detail, name, NameBig).HorizontalAlignment = HorizontalAlignment.Center;
    }

    // services have a sign, people their initial
    private static string SignOf(string contact) => contact switch { "garage" => "wrench", "wacht" => "shield", "taxi" => "taxi", _ => "" };

    private static Control Face(string icon, string name, int size)
    {
        var face = new PanelContainer { CustomMinimumSize = new Vector2(size, size), MouseFilter = MouseFilterEnum.Ignore,
            SizeFlagsHorizontal = SizeFlags.ShrinkCenter, SizeFlagsVertical = SizeFlags.ShrinkCenter };
        var round = new StyleBoxFlat { BgColor = UiTheme.Green, BorderColor = UiTheme.Ink, AntiAliasing = true };
        round.SetBorderWidthAll(UiTheme.Edge);
        round.SetCornerRadiusAll(size / 2);
        face.AddThemeStyleboxOverride("panel", round);
        if (icon.Length > 0)
        {
            var picture = UiKit.Picture(icon, size * 11 / 20, UiTheme.Paper);
            face.AddChild(picture);
        }
        else
        {
            var letter = UiTheme.Label(name[..1], size * 11 / 20, true, UiTheme.Paper);
            letter.HorizontalAlignment = HorizontalAlignment.Center;
            letter.VerticalAlignment = VerticalAlignment.Center;
            face.AddChild(letter);
        }
        return face;
    }

    private Button Person(Control face, string name, string small, Action pressed)
    {
        var row = UiTheme.Row(21);
        row.AddChild(face);
        var words = UiTheme.Column(0);
        words.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        words.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        var top = UiTheme.Label(name, NameSize, true);
        top.ClipText = true;
        words.AddChild(top);
        if (small.Length > 0)
        {
            var under = UiTheme.Label(small, UiTheme.HelpSize, false, UiTheme.SoftInk);
            under.ClipText = true;
            under.TextOverrunBehavior = TextServer.OverrunBehavior.TrimWordEllipsis;
            words.AddChild(under);
        }
        row.AddChild(words);
        var button = new Button { CustomMinimumSize = new Vector2(0, FaceSmall + 24) };
        button.Pressed += pressed;
        button.AddChild(row);
        row.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        (row.OffsetLeft, row.OffsetRight) = (12, -12);
        foreach (var child in row.FindChildren("*", "Control", true, false).Cast<Control>().Append(row)) child.MouseFilter = MouseFilterEnum.Ignore;
        _list.AddChild(button);
        return button;
    }

    private void Bubble(string text, bool own = false)
    {
        var most = (int)((Wide - ListWide - 100) * 0.6) - 36;
        var wide = UiTheme.Body.GetStringSize(text, HorizontalAlignment.Left, -1, BubbleSize).X;
        var label = UiTheme.Label(text, BubbleSize);
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.CustomMinimumSize = new Vector2(Math.Min(most, MathF.Ceiling(wide) + 2), 0);
        var bubble = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore, SizeFlagsHorizontal = own ? SizeFlags.ShrinkEnd : SizeFlags.ShrinkBegin };
        var look = UiTheme.Sheet(own ? UiTheme.Selected : UiTheme.CapFill, 0);
        look.SetCornerRadiusAll(21);
        if (own) look.CornerRadiusBottomRight = 0;
        else look.CornerRadiusBottomLeft = 0;
        look.ContentMarginLeft = look.ContentMarginRight = 18;
        look.ContentMarginTop = look.ContentMarginBottom = 12;
        bubble.AddThemeStyleboxOverride("panel", look);
        bubble.AddChild(label);
        _detail.AddChild(bubble);
    }

    private static void Clear(Node box)
    {
        foreach (var child in box.GetChildren())
        {
            box.RemoveChild(child);
            child.QueueFree();
        }
    }

    private Label Text(Container box, string text, int size = UiTheme.TextSize)
    {
        var label = UiTheme.Label(text, size, size >= NameSize);
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        box.AddChild(label);
        return label;
    }

    private Button Row(Container box, string text, Action pressed)
    {
        var button = new Button { Text = text, Alignment = HorizontalAlignment.Left, AutowrapMode = TextServer.AutowrapMode.WordSmart };
        button.Pressed += pressed;
        box.AddChild(button);
        return button;
    }

    private void Fill()
    {
        _seen = _phone.Version;
        _contactsTab.Text = T("phone.tab.contacts");
        var unread = _phone.Unread(Me);
        _messagesTab.Text = unread > 0 ? string.Format(T("phone.tab.messages_unread"), unread) : T("phone.tab.messages");
        var focused = _list.GetChildren().ToList().IndexOf(GetViewport().GuiGetFocusOwner());
        Clear(_list);
        if (_onApps) FillApps();
        else if (!_onMessages)
        {
            foreach (var contact in Contacts())
                Person(Face(SignOf(contact.Id), _texts[contact.Name], FaceSmall), _texts[contact.Name], _texts[contact.Sub], () => Call(contact));
        }
        else
        {
            foreach (var thread in _phone.Messages(Me).Reverse().GroupBy(m => m.Sender))
            {
                var count = thread.Count(m => !m.Read);
                var name = _texts[thread.Key];
                var icon = thread.First().App switch { PhoneApp.Bank => "bank", PhoneApp.Feed => "newspaper", _ => "" };
                Person(Face(icon, name, FaceSmall), count > 0 ? string.Format(T("phone.thread_unread"), name, count) : name,
                    Body(_texts, thread.First()), () => OpenThread(thread.Key));
            }
        }
        if (focused >= 0 && focused < _list.GetChildCount() && _list.GetChild(focused) is Button again) again.GrabFocus();
    }

    /// <summary>The text of one message, with its arguments filled in.</summary>
    public static string Body(Texts texts, Message message) =>
        string.Format(texts[message.Body], message.Args.Select(a => (object)texts[new TextKey(a)]).ToArray());

    public void OpenThread(TextKey sender)
    {
        _thread = sender;
        _call = null;
        Command?.Invoke(new ReadThread(Me, sender));
        FillThread();
    }

    private void FillThread()
    {
        Clear(_detail);
        if (_thread is not { } sender) return;
        var messages = _phone.Messages(Me).Where(m => m.Sender == sender).ToList();
        Text(_detail, _texts[sender], NameBig);
        if (messages.Count == 0) return;
        Text(_detail, T($"phone.app.{messages[^1].App.ToString().ToLowerInvariant()}"), UiTheme.HelpSize);
        foreach (var message in messages) Bubble(Body(_texts, message));
        // the newest stands at the bottom, like in a chat
        ToEnd();
    }

    private async void ToEnd()
    {
        await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame);
        _right.ScrollVertical = int.MaxValue;
    }

    private void Call(Contact contact)
    {
        (_call, _thread, _app, _ringing) = (contact, null, null, RingSeconds);
        Clear(_detail);
        Head(contact, FaceBig);
        Text(_detail, T("phone.ringing")).HorizontalAlignment = HorizontalAlignment.Center;
        Row(_detail, T("phone.hang_up"), HangUp);
    }

    private void Answer(Contact contact)
    {
        Clear(_detail);
        Head(contact, FaceSmall);
        var (line, actions) = Service?.Invoke(contact.Id) ?? (null, []);
        var said = line ?? T(contact.Lines[_random.Below(contact.Lines.Length)]);
        Bubble(said);
        ShownText.Say(said, SpeechClass.Call, female: Women.Contains(_texts[contact.Name]));
        Button? first = null;
        foreach (var (label, command) in actions)
        {
            var button = Row(_detail, label, () =>
            {
                Command?.Invoke(command);
                HangUp();
            });
            first ??= button;
        }
        var hangUp = Row(_detail, T("phone.hang_up"), HangUp);
        (first ?? hangUp).GrabFocus();
    }

    private void HangUp()
    {
        _call = null;
        Clear(_detail);
        if (!_onMessages && !_onApps) Card(Contacts().First());
    }

    public override void _Process(double delta)
    {
        if (!Visible) return;
        if (_call is { } call && _ringing > 0 && (_ringing -= delta) <= 0) Answer(call);
        if (_seen == _phone.Version) return;
        Fill();
        if (_app is not null) FillApp();
        if (_thread is { } thread)
        {
            // what arrives while the thread is open counts as read
            if (_phone.Messages(Me).Any(m => m.Sender == thread && !m.Read)) Command?.Invoke(new ReadThread(Me, thread));
            FillThread();
        }
    }
}
