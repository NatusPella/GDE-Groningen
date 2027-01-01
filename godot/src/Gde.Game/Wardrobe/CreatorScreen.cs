using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Gde.Ui;
using Gde.Wardrobe;
using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>
/// "Wie ben je?" (the design prototype of 21-12): the character creator of a new game. On the left the figure as it will be,
/// in the middle the part that is being chosen, on the right its choices. Everything is a button, so mouse, keys and
/// controller do the same; Q/E and the shoulder buttons change the part, the right stick turns the figure.
/// </summary>
public sealed partial class CreatorScreen(Creator creator, Ui.Texts texts) : PanelContainer, IFigurePages
{
    private const string Body = "body", Hair = "hair", Face = "face", Outfit = "outfit";
    // the four headings of the rail, and under each the parts it holds: whole outfits first
    private static readonly string[] Dressing = ["top", "outer", "bottom", "shoes"];
    private static readonly (string Id, string[] Parts)[] Headings =
    [
        (Outfit, [Outfit]),
        (Body, [Body, Hair, Face]),
        ("clothes", Dressing),
        ("accessories", [.. Creator.Slots.Where(slot => !Dressing.Contains(slot))]),
    ];
    private static readonly string[] Parts = [.. Headings.SelectMany(h => h.Parts)];
    // a picture and its name under it
    private const int TileWide = 206, PictureHigh = 176, OutfitHigh = 236, NameHigh = 60;
    // from this many pieces on a list gets filters
    private const int Many = 12;

    private readonly Dictionary<string, Button> _keys = [];
    private string _part = Outfit;
    private string _focus = "part:" + Outfit;
    private HBoxContainer _who = null!;
    private VBoxContainer _nav = null!, _choices = null!;
    private FigurePreview _preview = null!;
    private ScrollContainer _scroll = null!;
    private Portraits? _studio;
    // what the pointer or the focus is on, shown on the figure without choosing it
    private Dictionary<string, string>? _peek;
    private readonly Dictionary<string, string> _category = [];
    private string _shown = "";
    private bool _filtering;
    private Button? _play;
    // where the figure stays one person (a film), who is played is said beside the button
    private HBoxContainer? _as;
    private Hero? _played;
    // what stays in sight above the pictures: the parts, the filters, the colours
    private VBoxContainer _bars = null!;
    private Control? _asking;
    private Button _undo = null!;

    /// <summary>Only the character being made, without the choice who to play.</summary>
    public bool Single { get; init; }
    /// <summary>False where there is nothing to go back to: then only "Overslaan" and "Klaar".</summary>
    public bool CanGoBack { get; init; } = true;
    /// <summary>Instead of "Klaar": one button per character to say who is played.</summary>
    public bool ChoosesWho { get; init; }

    /// <summary>Who is played now: preselected where <see cref="Single"/> keeps the figure to one person.</summary>
    public Hero? Playing { get; init; }
    /// <summary>Who the player says to play.</summary>
    public Hero Played => _played ?? (Single ? Playing ?? creator.Hero : creator.Hero);

    public event Action? Done;
    public event Action? Skipped;
    public event Action? Cancelled;

    private string T(string key) => texts[new(key)];
    private string T(TextKey key) => texts[key];

    /// <summary>It lies over a film that waits for it.</summary>
    public bool OverFilm { get; init; }

    public PersonStyle Figure() => Styled(_peek ?? creator.Worn());

    private PersonStyle Styled(IReadOnlyDictionary<string, string> worn) => PersonStyle.From(creator.Catalog, creator.Hero, worn, creator.Look());

    /// <summary>Goes to a part ("body", "hair", "face", a slot or "outfit"), for the pictures of the screen.</summary>
    internal void Open(string part)
    {
        if (!Parts.Contains(part)) return;
        _part = part;
        _focus = "part:" + part;
        Rebuild();
    }

    /// <summary>Whether every picture that is on screen has been taken.</summary>
    internal bool Settled => _studio is null || _studio.Pending == 0;

    internal ScrollContainer Choices => _scroll;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect, LayoutPresetMode.KeepSize, 24);
        var sheet = UiTheme.Sheet(UiTheme.Paper, 5);
        // over a film on a wide screen the picture it was asked in stays in view beside it (#2015); a phone needs all of it
        if (OverFilm && !Low && GetViewportRect().Size.X >= 1100)
        {
            AnchorLeft = ChoosesWho ? 0.12f : 0.3f;
            sheet.BgColor = new Color(sheet.BgColor, 0.95f);
        }
        UiTheme.Panel(this, sheet);
        var column = UiTheme.Column(8);
        AddChild(column);
        // a phone needs the height for the pictures
        if (!Low) column.AddChild(UiTheme.Title("t-shirt", T(Single ? $"wardrobeui.creator.title.{creator.Hero.Id()}" : "wardrobeui.creator.title")));

        var body = UiTheme.Row(16);
        body.SizeFlagsVertical = SizeFlags.ExpandFill;
        column.AddChild(body);

        var mirror = UiTheme.Column(8);
        mirror.CustomMinimumSize = new Vector2(Low ? 260 : 360, 0);
        body.AddChild(mirror);
        _who = UiTheme.Row(8);
        mirror.AddChild(_who);
        // what changes the figure stands above it, well away from the buttons that leave the screen
        var change = UiTheme.Row(8);
        change.Alignment = BoxContainer.AlignmentMode.Center;
        mirror.AddChild(change);
        change.AddChild(Sign("dice-five", "random", () => Change(creator.Random)));
        change.AddChild(_undo = Sign("arrow-counter-clockwise", "undo", () => { creator.Undo(); Rebuild(); }));
        change.AddChild(Sign("user", "reset", () => Change(creator.Reset)));
        _preview = FigurePreview.Inline(this);
        _preview.Sways = true;
        _preview.Close = true;
        mirror.AddChild(_preview);
        var turn = UiTheme.Row(8);
        turn.Alignment = BoxContainer.AlignmentMode.Center;
        mirror.AddChild(turn);
        turn.AddChild(Sign("caret-left", "left", () => _preview.Turn(-Math.PI / 4)));
        turn.AddChild(Sign("person-simple-walk", "walk", () => _preview.Walking = !_preview.Walking));
        turn.AddChild(Sign("caret-right", "right", () => _preview.Turn(Math.PI / 4)));

        // in a small window the headings scroll, so the buttons along the bottom stay on screen
        var parts = new ScrollContainer { FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, CustomMinimumSize = new Vector2(IconRail ? 100 : 172, 0) };
        body.AddChild(parts);
        _nav = UiTheme.Column(10);
        _nav.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        parts.AddChild(Room(_nav));

        var right = UiTheme.Column(8);
        right.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        body.AddChild(right);
        _bars = UiTheme.Column(4);
        right.AddChild(_bars);
        _scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        right.AddChild(_scroll);
        _choices = UiTheme.Column(10);
        _choices.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _scroll.AddChild(Room(_choices));

        var foot = UiTheme.Row(10);
        right.AddChild(foot);
        if (CanGoBack) foot.AddChild(UiTheme.Button(T("ui.back"), () => Cancelled?.Invoke()));
        foot.AddChild(UiTheme.Button(T("wardrobeui.creator.skip"), () => { if (creator.Changed) Ask(() => Skipped?.Invoke()); else Skipped?.Invoke(); }));
        foot.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill });
        foot.AddChild(_hints = UiTheme.Row(18));
        Hints();
        if (!ChoosesWho) foot.AddChild(UiTheme.Button(T("wardrobeui.creator.done"), () => Done?.Invoke(), true));
        // one button that says who is played: the one chosen above the figure
        else
        {
            if (Single) foot.AddChild(_as = UiTheme.Row(8));
            foot.AddChild(_play = UiTheme.Button("", () => Play(Played), true));
        }

        Rebuild();
    }

    private HBoxContainer _hints = null!;

    // the drafts are kept per character, so who is played can be said last
    private void Play(Hero hero)
    {
        creator.Hero = hero;
        Done?.Invoke();
    }

    // with a pad: the buttons that reach everything at once
    private void Hints()
    {
        if (GameInput.Shared?.Glyphs.Device != Controls.InputDevice.Pad) return;
        foreach (var (actions, text) in new[] { (new[] { "menu_prev", "menu_next" }, "wardrobeui.hint.heading"), (new[] { "menu_part_prev", "menu_part_next" }, "wardrobeui.hint.place"), (Array.Empty<string>(), "wardrobeui.hint.turn"), (new[] { "pause" }, "wardrobeui.creator.done") })
        {
            var row = UiTheme.Row(6);
            // the right stick has no action of its own
            if (actions.Length == 0) row.AddChild(UiTheme.KeyCap("RS"));
            foreach (var action in actions) row.AddChild(UiTheme.KeyCap(GameInput.Cap(action, "", k => texts[new(k)])));
            row.AddChild(UiTheme.Label(T(text), UiTheme.HelpSize, true));
            _hints.AddChild(row);
        }
    }

    // room round a scrolling list, or the ring round the focused button is cut off at its top and left
    private static MarginContainer Room(Control inside)
    {
        var margin = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        foreach (var side in (string[])["margin_left", "margin_top", "margin_right"]) margin.AddThemeConstantOverride(side, 6);
        margin.AddChild(inside);
        return margin;
    }

    // a change of the figure, which "ongedaan maken" takes back
    private void Change(Action change)
    {
        creator.Mark();
        change();
        Rebuild();
    }

    /// <summary>Back and Esc: a step back first, and nothing that was made is thrown away without asking.</summary>
    public void Back()
    {
        if (_asking is not null) StopAsking();
        else if (_filtering) { _filtering = false; _focus = "filter"; Rebuild(); }
        else if (_part != Outfit) Open(Outfit);
        else if (CanGoBack && !creator.Changed) Cancelled?.Invoke();
        else Ask(() => Skipped?.Invoke());
    }

    private void Ask(Action leave)
    {
        if (_asking is not null) return;
        var shade = new ColorRect { Color = new Color(0, 0, 0, 0.45f) };
        var centre = new CenterContainer();
        shade.AddChild(centre);
        centre.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var card = new PanelContainer();
        UiTheme.Panel(card, UiTheme.Sheet(UiTheme.Paper, 5));
        centre.AddChild(card);
        var column = UiTheme.Column(14);
        card.AddChild(column);
        column.AddChild(UiTheme.Label(T("wardrobeui.creator.leave"), UiTheme.ButtonSize, true));
        var row = UiTheme.Row(12);
        row.Alignment = BoxContainer.AlignmentMode.Center;
        column.AddChild(row);
        var stay = UiTheme.Button(T("wardrobeui.creator.stay"), StopAsking, true);
        row.AddChild(stay);
        row.AddChild(UiTheme.Button(T("wardrobeui.creator.stop"), () => { StopAsking(); leave(); }));
        AddChild(_asking = shade);
        // the focus stays on the card while it is there
        foreach (var button in row.GetChildren().OfType<Button>())
            button.FocusNeighborTop = button.FocusNeighborBottom = button.GetPath();
        stay.GrabFocus();
    }

    private void StopAsking()
    {
        _asking?.QueueFree();
        _asking = null;
        if (_keys.GetValueOrDefault(_focus) is { } kept && IsInstanceValid(kept) && kept.IsInsideTree()) kept.GrabFocus();
    }

    // Start is done, back asks; the shoulders (Q/E) walk the headings and the triggers the parts under one
    public override void _Input(InputEvent happened)
    {
        if (!IsVisibleInTree() || GameInput.Shared is not { } input) return;
        var start = happened is InputEventJoypadButton { Pressed: true } && input.Pressed(happened, "pause");
        if (start)
        {
            GetViewport().SetInputAsHandled();
            if (_asking is not null) StopAsking();
            else if (ChoosesWho) Play(Played);
            else Done?.Invoke();
            return;
        }
        if (input.Pressed(happened, "menu_cancel") || input.Pressed(happened, "pause") || happened is InputEventKey { Pressed: true, PhysicalKeycode: Key.Backspace })
        {
            GetViewport().SetInputAsHandled();
            Back();
            return;
        }
        if (_asking is not null) return;
        var heading = input.Pressed(happened, "menu_prev") ? -1 : input.Pressed(happened, "menu_next") ? 1 : 0;
        var part = input.Pressed(happened, "menu_part_prev") ? -1 : input.Pressed(happened, "menu_part_next") ? 1 : 0;
        if (heading == 0 && part == 0) return;
        GetViewport().SetInputAsHandled();
        var at = Array.FindIndex(Headings, h => h.Parts.Contains(_part));
        var under = Headings[at].Parts;
        _part = heading != 0 ? Headings[(at + heading + Headings.Length) % Headings.Length].Parts[0]
            : under[(Array.IndexOf(under, _part) + part + under.Length) % under.Length];
        _focus = "part:" + _part;
        Rebuild();
    }

    // a button under the figure: a picture with a word under it
    private Button Sign(string icon, string what, Action pressed)
    {
        var button = UiTheme.Button(T($"wardrobeui.creator.short.{what}"), pressed);
        if (Icons.Has(icon)) button.Icon = Icons.Get(icon, 24);
        else
        {
            // not in the drawn set: the file of the same set, tinted like the text
            button.Icon = GD.Load<Texture2D>($"res://Ui/icons/{icon}.svg");
            button.AddThemeConstantOverride("icon_max_width", 24);
            foreach (var state in new[] { "normal", "hover", "pressed", "focus", "hover_pressed" }) UiTheme.Tint(button, $"icon_{state}_color", UiTheme.Ink);
            UiTheme.Tint(button, "icon_disabled_color", new Color(UiTheme.Ink, 0.45f));
        }
        button.IconAlignment = HorizontalAlignment.Center;
        button.VerticalIconAlignment = VerticalAlignment.Top;
        button.AddThemeFontSizeOverride("font_size", Low ? SmallWord : UiTheme.HelpSize);
        button.TooltipText = T($"wardrobeui.creator.{what}");
        button.CustomMinimumSize = new Vector2(Low ? 80 : 110, Low ? 48 : 60);
        Keep(button, what);
        return button;
    }

    // a button that is found again after the choices are built anew
    private void Keep(Button button, string key)
    {
        _keys[key] = button;
        button.FocusEntered += () => _focus = key;
    }

    private Button Small(string text, string key, bool on, Action pressed)
    {
        var button = UiTheme.Button(text, pressed);
        UiTheme.SetSize(button, UiTheme.TextSize);
        if (on) Chosen(button);
        Keep(button, key);
        return button;
    }

    // a button with the picture of a part and its name
    private Button Marked(string text, string icon, string key, bool on, Action pressed)
    {
        var button = UiTheme.Button(text, pressed);
        button.Icon = CreatorIcons.Get(icon);
        button.ExpandIcon = false;
        button.TooltipText = text;
        button.AddThemeConstantOverride("h_separation", 6);
        foreach (var state in new[] { "normal", "hover", "pressed", "focus", "hover_pressed" })
            UiTheme.Tint(button, $"icon_{state}_color", on ? UiTheme.Paper : UiTheme.Ink);
        if (on) Chosen(button);
        Keep(button, key);
        return button;
    }

    private static void Chosen(Button button)
    {
        foreach (var state in new[] { "normal", "hover", "pressed" }) UiTheme.State(button, state, UiTheme.Sheet(UiTheme.Green, 4));
        foreach (var state in new[] { "font_color", "font_hover_color", "font_focus_color", "font_pressed_color" })
            UiTheme.Tint(button, state, UiTheme.Paper);
    }

    private static void Clear(Node node)
    {
        foreach (var child in node.GetChildren())
        {
            node.RemoveChild(child);
            child.QueueFree();
        }
    }

    private void Rebuild()
    {
        // a choice on the same page keeps the list where it was
        var page = $"{_part}|{creator.Hero}|{creator.Style}|{_category.GetValueOrDefault(_part)}";
        var at = page == _shown ? _scroll.ScrollVertical : 0;
        _shown = page;
        _peek = null;
        Clear(_who);
        Clear(_nav);
        Clear(_bars);
        Clear(_choices);
        _undo.Disabled = !creator.CanUndo;
        var played = Played;
        if (_play is not null) _play.Text = T($"wardrobeui.creator.play.{played.Id()}");
        if (_as is not null)
        {
            Clear(_as);
            if (!Low) _as.AddChild(UiTheme.Label(T("wardrobeui.creator.who"), UiTheme.TextSize, true));
            foreach (var hero in creator.Who(false))
                _as.AddChild(Small(T(hero.Name()), "who:" + hero, played == hero, () => { _played = hero; Rebuild(); }));
        }

        // a wide screen has the name in the title already
        if (Single && Low) _who.AddChild(UiTheme.Label(T(creator.Hero.Name()), UiTheme.ButtonSize, true, UiTheme.Green));
        else if (!Single) foreach (var hero in creator.Who(false))
        {
            var button = Small(T(hero.Name()), "who:" + hero, creator.Hero == hero, () => { creator.Hero = hero; Rebuild(); });
            button.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            _who.AddChild(button);
        }
        foreach (var (id, held) in Headings)
        {
            var here = held.Contains(_part);
            var word = T($"wardrobeui.creator.heading.{id}");
            var button = Marked(word, id == "clothes" ? "top" : id == "accessories" ? "glasses" : id,
                id == Outfit ? "part:" + Outfit : "heading:" + id, here, () => { if (!held.Contains(_part)) _part = held[0]; Rebuild(); });
            button.IconAlignment = HorizontalAlignment.Center;
            button.VerticalIconAlignment = VerticalAlignment.Top;
            button.AddThemeConstantOverride("icon_max_width", 44);
            button.AddThemeFontSizeOverride("font_size", IconRail ? SmallWord : UiTheme.HelpSize);
            button.CustomMinimumSize = IconRail ? new Vector2(88, 72) : new Vector2(164, 96);
            button.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
            button.TooltipText = word;
            _nav.AddChild(button);
        }

        // the parts under the heading, as small buttons above the choices
        var under = Headings.First(h => h.Parts.Contains(_part)).Parts;
        if (under.Length > 1)
        {
            var chips = Strip();
            foreach (var part in under)
            {
                var name = Creator.Slots.Contains(part) ? T($"wardrobe.slot.{part}.name") : T($"wardrobeui.creator.part.{part}");
                var chip = Marked(name, part, "part:" + part, _part == part, () => { _part = part; Rebuild(); });
                chip.AddThemeConstantOverride("icon_max_width", 28);
                chip.AddThemeFontSizeOverride("font_size", UiTheme.HelpSize);
                chip.CustomMinimumSize = new Vector2(0, 48);
                chips.AddChild(chip);
            }
        }

        switch (_part)
        {
            case Body:
                // every drawn field that is not hair or face belongs to the body
                foreach (var field in creator.Catalog.Appearance.Fields)
                    if (field.Id is not ("haarstijl" or "haarkleur" or "gezicht") && creator.Options(field.Id).Length > 1) Field(field.Id);
                break;
            case Hair:
                if (creator.Filtered("haarstijl")) StyleFilter(Strip(), false);
                Field("haarkleur");
                Pictured("haarstijl");
                break;
            case Face:
                if (creator.Filtered("gezicht")) StyleFilter(Strip(), false);
                Pictured("gezicht");
                break;
            case Outfit: Outfits(); break;
            default: Slot(_part); break;
        }

        // wait for the layout, then put the focus back where it was
        Callable.From(() =>
        {
            if (!IsInsideTree()) return;
            Button? Alive(string key) => _keys.GetValueOrDefault(key) is { } kept && IsInstanceValid(kept) && kept.IsInsideTree() ? kept : null;
            var button = Alive(_focus) ?? Alive("part:" + _part);
            button?.GrabFocus();
            _scroll.SetDeferred(ScrollContainer.PropertyName.ScrollVertical, at);
        }).CallDeferred();
    }

    // men's, women's or everything: three buttons close together, first on the row of filters
    private void StyleFilter(Container row, bool more = true)
    {
        var styles = UiTheme.Row(2);
        foreach (var style in Creator.Styles)
        {
            var button = Small(T($"wardrobeui.creator.style.{style}"), "style:" + style, creator.Style == style, () => { creator.Style = style; Rebuild(); });
            button.AddThemeFontSizeOverride("font_size", UiTheme.HelpSize);
            button.CustomMinimumSize = new Vector2(0, 52);
            styles.AddChild(button);
        }
        row.AddChild(styles);
        if (more) row.AddChild(new VSeparator());
    }

    private HFlowContainer Group(string heading)
    {
        _choices.AddChild(UiTheme.Label(heading, UiTheme.ButtonSize, true, UiTheme.Green));
        return Flow();
    }

    // a small window (a phone) has little room under each other: one line each for chips and colours, smaller pictures
    private bool Low => GetViewportRect().Size.Y < 900;

    // beside a film the sheet is narrow: then the headings are pictures only, and three tiles still fit beside them
    private bool Beside => OverFilm && AnchorLeft > 0.2f;
    private bool IconRail => Low || Beside;
    // the word under a picture where there is little room
    private const int SmallWord = 14;

    // a row of chips: it wraps, and in a low window or over a film it slides sideways so the pictures stay in sight
    private Container Strip()
    {
        if (!Low && !OverFilm) return Flow(_bars);
        var slide = new ScrollContainer { FollowFocus = true, VerticalScrollMode = ScrollContainer.ScrollMode.Disabled, HorizontalScrollMode = ScrollContainer.ScrollMode.ShowNever, SizeFlagsHorizontal = SizeFlags.ExpandFill };
        var row = UiTheme.Row(8);
        slide.AddChild(row);
        // an arrow at the end says there is more, and goes on to it; back at the end it starts again
        var more = UiTheme.Button("", () =>
        {
            var before = slide.ScrollHorizontal;
            slide.ScrollHorizontal += (int)(slide.Size.X * 0.75f);
            if (slide.ScrollHorizontal == before) slide.ScrollHorizontal = 0;
        });
        more.Icon = Icons.Get("caret-right", 24);
        more.FocusMode = FocusModeEnum.None;
        more.CustomMinimumSize = new Vector2(44, 44);
        more.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        more.Visible = false;
        var line = UiTheme.Row(6);
        line.AddChild(slide);
        line.AddChild(more);
        _bars.AddChild(line);
        // either can be the last to get its size
        void Measure() => more.Visible = line.Size.X > 0 && row.GetCombinedMinimumSize().X > line.Size.X + 1;
        row.Resized += Measure;
        line.Resized += Measure;
        return row;
    }

    private HFlowContainer Flow(Container? into = null)
    {
        var flow = new HFlowContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        flow.AddThemeConstantOverride("h_separation", 8);
        flow.AddThemeConstantOverride("v_separation", 8);
        (into ?? _choices).AddChild(flow);
        return flow;
    }

    // a round of colour; the chosen one has a thick ring and a tick
    private Button Swatch(int rgb, string name, string key, bool on, Action pressed)
    {
        var color = new Color((uint)rgb << 8 | 0xff);
        var button = UiTheme.Button("", pressed);
        button.CustomMinimumSize = new Vector2(52, 52);
        button.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        button.TooltipText = name;
        var box = UiTheme.Sheet(color, 0);
        box.SetCornerRadiusAll(26);
        box.SetBorderWidthAll(on ? 5 : 2);
        foreach (var state in new[] { "normal", "hover", "pressed" }) UiTheme.State(button, state, box);
        var focus = UiTheme.Sheet(Colors.Transparent, 0);
        focus.BorderColor = UiTheme.Green;
        focus.SetBorderWidthAll(4);
        focus.SetCornerRadiusAll(30);
        focus.SetExpandMarginAll(4);
        UiTheme.State(button, "focus", focus);
        if (on)
        {
            button.Icon = Icons.Get("check", 24, color.Luminance > 0.5f ? UiTheme.Ink : UiTheme.Paper);
            button.IconAlignment = HorizontalAlignment.Center;
        }
        Keep(button, key);
        return button;
    }

    private void Field(string field)
    {
        var options = creator.Options(field);
        var now = creator.Value(field);
        var flow = Group(T($"wardrobe.appearance.field.{field}"));
        foreach (var option in options)
        {
            var key = $"{field}:{option.Id}";
            var name = T($"wardrobe.appearance.{field}.{option.Id}");
            Action pick = () => Change(() => creator.Set(field, option.Id));
            var hex = field == "haarkleur" ? option.Id == "naturel" ? PersonStyle.NaturalHair : creator.Catalog.Appearance.HairColors.FirstOrDefault(c => c.Id == option.Id)?.Hex ?? option.Hex : option.Hex;
            flow.AddChild(hex is { } rgb ? Swatch(rgb, name, key, option.Id == now, pick) : Small(name, key, option.Id == now, pick));
        }
        // the name of the chosen colour, so it is not told by colour alone
        if (field is "huid" or "haarkleur" or "ogen") _choices.AddChild(UiTheme.Label(T($"wardrobe.appearance.{field}.{now}"), UiTheme.HelpSize));
    }

    // the hair styles and the beards, each as a picture of the head
    private void Pictured(string field)
    {
        var flow = Group(T($"wardrobe.appearance.field.{field}"));
        var now = creator.Value(field);
        foreach (var option in creator.Shown(creator.Options(field), field))
        {
            var worn = creator.Sample("top", "tshirt");
            if (field == "haarstijl") worn[ClothingRules.Hair] = $"{option.Id}.{creator.Look()["haarkleur"]}";
            else if (option.Piece is { } piece) worn["face"] = piece;
            else worn.Remove("face");
            var key = $"{field}:{option.Id}";
            var tile = Tile(T($"wardrobe.appearance.{field}.{option.Id}"), key, option.Id == now, Styled(worn), Crop.Head, () => Change(() => creator.Set(field, option.Id)));
            Peek(tile, () => { var seen = creator.Worn(); if (worn.TryGetValue("face", out var face)) seen["face"] = face; else seen.Remove("face"); if (field == "haarstijl") seen[ClothingRules.Hair] = worn[ClothingRules.Hair]; return seen; });
            flow.AddChild(tile);
        }
    }

    // shows it on the figure while the pointer or the focus rests on it
    private void Peek(Button button, Func<Dictionary<string, string>> worn)
    {
        button.MouseEntered += () => _peek = worn();
        button.FocusEntered += () => _peek = worn();
        button.MouseExited += () => _peek = null;
        button.FocusExited += () => _peek = null;
    }

    private Button Tile(string name, string key, bool on, PersonStyle? look, Crop crop, Action pressed)
    {
        var button = UiTheme.Button("", pressed);
        var tall = crop == Crop.Full ? Low ? 156 : Beside ? 160 : OutfitHigh : Low ? 104 : PictureHigh;
        var wide = Low ? 186 : TileWide;
        button.TooltipText = name;
        if (on) Chosen(button);
        Keep(button, key);
        var inside = UiTheme.Column(2);
        inside.MouseFilter = MouseFilterEnum.Ignore;
        button.AddChild(inside);
        inside.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect, LayoutPresetMode.KeepSize, 6);
        Control picture;
        if (look is null) picture = new CenterContainer { MouseFilter = MouseFilterEnum.Ignore };
        else
        {
            if (_studio is null) AddChild(_studio = new Portraits());
            picture = _studio.Picture(look, crop);
        }
        picture.CustomMinimumSize = new Vector2(0, tall);
        if (look is null) picture.AddChild(new TextureRect { Texture = Icons.Get("x", 48, on ? UiTheme.Paper : UiTheme.Ink), MouseFilter = MouseFilterEnum.Ignore });
        inside.AddChild(picture);
        var label = UiTheme.Label(name, UiTheme.HelpSize, on, on ? UiTheme.Paper : UiTheme.Ink);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.VerticalAlignment = VerticalAlignment.Center;
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.SizeFlagsVertical = SizeFlags.ExpandFill;
        label.MouseFilter = MouseFilterEnum.Ignore;
        inside.AddChild(label);
        // the tile is as high as its whole name needs, whatever the text size: a name is never cut off
        var text = label.GetThemeFont("font").GetMultilineStringSize(name, HorizontalAlignment.Center, wide - 12, UiTheme.HelpSize).Y;
        button.CustomMinimumSize = new Vector2(wide, tall + Math.Max(Low ? 40 : NameHigh, text + (Low ? 8 : 24)) + 14);
        return button;
    }

    private void Slot(string slot)
    {
        var catalog = creator.Catalog;
        if (slot == "bottom" && creator.Dress())
        {
            _choices.AddChild(UiTheme.Label(T("wardrobeui.creator.under_dress")));
            return;
        }
        var worn = catalog.Parse(creator.Clothes().GetValueOrDefault(slot));
        var categories = creator.Categories(slot);
        var category = _category.GetValueOrDefault(slot, "alles");
        // filters only where the list is long
        var long_ = categories.Count > 2 && creator.Shown(slot).Count > Many;
        var styled = creator.Filtered(slot);
        if (!long_ || !categories.Contains(category)) category = "alles";
        var swatches = worn is { } on ? Creator.Swatches(on.Item, on.Color) : [];
        // one line above the pictures: the filter, and the colours of what is on with the name of the chosen one
        if (styled || long_ || swatches.Count > 1)
        {
            var bar = Strip();
            if (styled) StyleFilter(bar);
            if (long_)
            {
                var count = creator.Shown(slot).Count(i => i != "" && creator.In(catalog.Item(i)!, category));
                var filter = Small(string.Format(T("wardrobeui.creator.filter"), T(CategoryName(category)).ToLowerInvariant(), count), "filter", _filtering, () => { _filtering = !_filtering; Rebuild(); });
                filter.AddThemeFontSizeOverride("font_size", UiTheme.HelpSize);
                filter.CustomMinimumSize = new Vector2(0, 52);
                bar.AddChild(filter);
            }
            if (swatches.Count > 1 && worn is { } piece)
            {
                // a row of their own with the name in front; a phone has no height for that
                var colours = Low ? bar : Strip();
                // so the colour is not told by colour alone
                var name = UiTheme.Label(string.Format(T("wardrobeui.creator.colour"), T($"wardrobe.color.{Creator.ColourKind(piece.Color)}")), UiTheme.HelpSize, true);
                name.VerticalAlignment = VerticalAlignment.Center;
                colours.AddChild(name);
                foreach (var id in swatches)
                {
                    var def = catalog.Data.Palette.First(c => c.Id == id);
                    var said = T($"wardrobe.color.{Creator.ColourKind(id)}");
                    colours.AddChild(Swatch(def.Hex, said, $"{slot}.{id}", id == piece.Color, () => Change(() => creator.PickColor(slot, id))));
                }
            }
        }
        if (long_ && _filtering)
        {
            var tabs = Strip();
            foreach (var id in categories) tabs.AddChild(Filter(T(CategoryName(id)), slot, id, id == category));
        }
        var shown = creator.Shown(slot).Where(i => i == "" || creator.In(catalog.Item(i)!, category)).ToList();
        var on_ = worn?.Item.Id ?? "";
        // the kinds of one thing (the club shirts, the football boots) are one tile, with its kinds above
        if (Creator.Family(on_) is { } mine && shown.Where(i => Creator.Family(i) == mine).ToList() is { Count: > 1 } kin)
        {
            var kinds = Strip();
            foreach (var item in kin)
            {
                var chip = Small(Variant(T(catalog.Item(item)!.Name)), $"kind:{item}", item == on_, () => Change(() => creator.PickItem(slot, item)));
                chip.AddThemeFontSizeOverride("font_size", UiTheme.HelpSize);
                chip.CustomMinimumSize = new Vector2(0, 44);
                kinds.AddChild(chip);
            }
        }
        var items = Flow();
        foreach (var group in shown.GroupBy(i => Creator.Family(i) ?? i))
        {
            var family = Creator.Family(group.First());
            // the one that is on stands for its family, else the first
            var item = group.Contains(on_) ? on_ : group.First();
            var name = item == "" ? T($"wardrobe.slot.{slot}.empty") : family is null ? T(catalog.Item(item)!.Name) : T($"wardrobeui.creator.family.{family}");
            var tile = Tile(name, $"{slot}:{family ?? item}", on_ == item,
                item == "" ? null : Styled(creator.Sample(slot, item)), FigurePages.CropOf(slot), () => Change(() => creator.PickItem(slot, item)));
            Peek(tile, () => creator.Appearanced(creator.With(slot, item)));
            items.AddChild(tile);
        }
    }

    // "Voetbalshirt, lange mouw (kruis)" as a kind under its family: "kruis, lange mouw"
    private static string Variant(string name)
    {
        var open = name.IndexOf('(');
        if (open < 0) return name;
        var kind = name[(open + 1)..].TrimEnd(')');
        var comma = name.IndexOf(',');
        var whole = comma >= 0 && comma < open ? $"{kind}, {name[(comma + 1)..open].Trim()}" : kind;
        return char.ToUpperInvariant(whole[0]) + whole[1..];
    }

    private Button Filter(string name, string list, string id, bool on)
    {
        var button = Small(name, "cat:" + id, on, () => { _category[list] = id; _filtering = false; _focus = list == Outfit ? "cat:" + id : "filter"; Rebuild(); });
        button.AddThemeFontSizeOverride("font_size", UiTheme.HelpSize);
        button.CustomMinimumSize = new Vector2(0, 44);
        return button;
    }

    private static TextKey CategoryName(string id) => new(id switch
    {
        "alles" or "zwem" or "onder" => "wardrobeui.creator.cat." + id,
        _ => "wardrobe.profile." + id,
    });

    private void Outfits()
    {
        var now = creator.Outfit();
        var all = creator.ShownOutfits();
        // one group at a time: all of them together is a wall of pictures
        var filled = Creator.Groups.Where(g => all.Any(o => creator.GroupOf(o.Id) == g)).ToList();
        var chosen = _category.GetValueOrDefault(Outfit) is { } kept && filled.Contains(kept) ? kept : filled[0];
        var filters = Strip();
        if (creator.Filtered(Outfit)) StyleFilter(filters);
        foreach (var group in filled) filters.AddChild(Filter(T($"wardrobeui.creator.group.{group}"), Outfit, group, group == chosen));
        foreach (var group in filled.Where(g => g == chosen))
        {
            var here = all.Where(o => creator.GroupOf(o.Id) == group).ToList();
            var flow = Flow();
            foreach (var (id, worn) in here)
            {
                var name = worn is null ? T("wardrobeui.creator.own")
                    : id.StartsWith("werk:", StringComparison.Ordinal) ? T($"wardrobeui.creator.work.{id[5..]}")
                    : id.StartsWith("set:", StringComparison.Ordinal) ? T(creator.Catalog.Set(id[4..])!.Name)
                    : T($"wardrobeui.creator.look.{id}");
                Dictionary<string, string> Seen() => creator.Appearanced(worn is null ? creator.Catalog.Data.DefaultWorn[creator.Hero.Id()].Where(p => p.Key != "face").ToDictionary() : ClothingRules.EnsureDressed(creator.Catalog, worn, creator.Hero));
                var tile = Tile(name, "outfit:" + id, id == now, Styled(Seen()), Crop.Full, () => Change(() => creator.PickOutfit(id)));
                Peek(tile, Seen);
                flow.AddChild(tile);
            }
        }
    }
}
