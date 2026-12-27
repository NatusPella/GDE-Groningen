using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Phone;

/// <summary>The phone, a Pixie Vouw 11 (phone.js): Contacten with calls, and Berichten grouped per sender.</summary>
public partial class PhoneScreen : Control
{
    private sealed record Contact(string Id, TextKey Name, TextKey Sub, string[] Lines);

    private const double RingSeconds = 0.9;

    private readonly Texts _texts;
    private readonly PhoneSystem _phone;
    private readonly DeterministicRandom _random = new((ulong)DateTime.Now.Ticks);
    private VBoxContainer _list = null!, _detail = null!;
    private ScrollContainer _scroll = null!;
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

    /// <summary>Who travels along: Tessa for Tammo and the other way round.</summary>
    public string BuddyName { get; set; } = "phone.contact.tammo";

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
        new("buddy", new(BuddyName), new("phone.sub.buddy"), ["phone.call.buddy.1", "phone.call.buddy.2", "phone.call.buddy.3"]),
        new("berend", new("phone.contact.berend"), new("phone.sub.berend"), ["phone.call.berend"]),
        new("garage", new("phone.contact.garage"), new("phone.sub.garage"), ["phone.call.garage"]),
        new("wacht", new("phone.contact.wacht"), new("phone.sub.wacht"), ["phone.call.wacht"]),
        new("taxi", new("phone.contact.taxi"), new("phone.sub.taxi"), ["phone.call.taxi"]),
        new("mam", new("phone.contact.mam"), new("phone.sub.mam"), ["phone.call.mam.1", "phone.call.mam.2", "phone.call.mam.3"]),
        .. Known?.Invoke("jelle") == true
            ? new Contact[] { new("jelle", new("phone.contact.jelle"), new("phone.sub.jelle"), ["phone.call.jelle.1", "phone.call.jelle.2", "phone.call.jelle.3"]) }
            : [],
    ];

    public override void _Ready()
    {
        Theme = UiTheme.Theme;
        var centre = new CenterContainer();
        centre.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(centre);
        var panel = new PanelContainer { CustomMinimumSize = new Vector2(820, 560) };
        // paper like every screen; the round green edge says it is the phone
        var back = UiTheme.Sheet(UiTheme.Paper, 4);
        back.BorderColor = UiTheme.Green;
        back.SetContentMarginAll(20);
        back.SetBorderWidthAll(6);
        back.SetCornerRadiusAll(18);
        panel.AddThemeStyleboxOverride("panel", back);
        centre.AddChild(panel);
        var rows = new VBoxContainer();
        panel.AddChild(rows);

        var tabs = new HBoxContainer();
        var group = new ButtonGroup();
        _contactsTab = new Button { ToggleMode = true, ButtonGroup = group, ButtonPressed = true };
        _messagesTab = new Button { ToggleMode = true, ButtonGroup = group };
        _contactsTab.Pressed += () => Show(false);
        _messagesTab.Pressed += () => Show(true);
        _contactsTab.Icon = Icons.Get("device-mobile", 24);
        _messagesTab.Icon = Icons.Get("chat-text", 24);
        var close = new Button { Text = T("phone.close"), Icon = Icons.Get("x", 24) };
        close.Pressed += Close;
        var title = UiTheme.Title("device-mobile", T("phone.title"));
        title.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _appsTab = new Button { ToggleMode = true, ButtonGroup = group, Text = T("phone.tab.apps") };
        _appsTab.Pressed += () => Show(false, true);
        tabs.AddChild(title);
        tabs.AddChild(_contactsTab);
        tabs.AddChild(_messagesTab);
        tabs.AddChild(_appsTab);
        tabs.AddChild(close);
        rows.AddChild(tabs);

        var columns = new HBoxContainer { SizeFlagsVertical = SizeFlags.ExpandFill };
        columns.AddThemeConstantOverride("separation", 20);
        _scroll = new ScrollContainer { CustomMinimumSize = new Vector2(320, 0), HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true };
        _list = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        _scroll.AddChild(_list);
        columns.AddChild(_scroll);
        var right = new ScrollContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        _detail = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        right.AddChild(_detail);
        columns.AddChild(right);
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

    private void Show(bool messages, bool apps = false)
    {
        (_onMessages, _onApps, _app) = (messages, apps, null);
        _thread = null;
        _call = null;
        Clear(_detail);
        Fill();
    }

    private static void Clear(Node box)
    {
        foreach (var child in box.GetChildren())
        {
            box.RemoveChild(child);
            child.QueueFree();
        }
    }

    private Label Text(Container box, string text, int size = 22)
    {
        var label = new Label { Text = text, AutowrapMode = TextServer.AutowrapMode.WordSmart, SizeFlagsHorizontal = SizeFlags.ExpandFill };
        label.AddThemeFontSizeOverride("font_size", size);
        if (size >= 28) label.AddThemeFontOverride("font", UiTheme.Condensed);
        box.AddChild(label);
        return label;
    }

    private Button Row(Container box, string text, Action pressed)
    {
        var button = new Button { Text = text, Alignment = HorizontalAlignment.Left };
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
                Row(_list, $"{_texts[contact.Name]}\n{_texts[contact.Sub]}", () => Call(contact));
        }
        else
        {
            var threads = _phone.Messages(Me).Reverse().GroupBy(m => m.Sender).ToList();
            if (threads.Count == 0)
            {
                Text(_list, T("phone.empty.title"));
                Text(_list, T("phone.empty.text"), 18);
            }
            foreach (var thread in threads)
            {
                var count = thread.Count(m => !m.Read);
                var name = _texts[thread.Key];
                Row(_list, count > 0 ? string.Format(T("phone.thread_unread"), name, count) : name, () => OpenThread(thread.Key));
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
        Text(_detail, _texts[sender], 28);
        foreach (var message in _phone.Messages(Me).Reverse().Where(m => m.Sender == sender))
        {
            Text(_detail, T($"phone.app.{message.App.ToString().ToLowerInvariant()}"), 16);
            Text(_detail, Body(_texts, message), 20);
        }
    }

    private void Call(Contact contact)
    {
        (_call, _thread, _app, _ringing) = (contact, null, null, RingSeconds);
        Clear(_detail);
        Text(_detail, _texts[contact.Name], 28);
        Text(_detail, T("phone.ringing"));
        Row(_detail, T("phone.hang_up"), HangUp);
    }

    private void Answer(Contact contact)
    {
        Clear(_detail);
        Text(_detail, _texts[contact.Name], 28);
        var (line, actions) = Service?.Invoke(contact.Id) ?? (null, []);
        Text(_detail, line ?? T(contact.Lines[_random.Below(contact.Lines.Length)]));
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
