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
    private static readonly string[] Parts = [Body, Hair, Face, .. Creator.Slots.Where(s => s != "face"), Outfit];

    private readonly Dictionary<string, Button> _keys = [];
    private string _part = Body;
    private string _focus = "part:" + Body;
    private HBoxContainer _who = null!;
    private VBoxContainer _nav = null!, _choices = null!;
    private FigurePreview _preview = null!;

    /// <summary>Only the character being made, without the choice who to play.</summary>
    public bool Single { get; init; }
    /// <summary>False where there is nothing to go back to: then only "Overslaan" and "Klaar".</summary>
    public bool CanGoBack { get; init; } = true;
    /// <summary>Instead of "Klaar": one button per character to say who is played.</summary>
    public bool ChoosesWho { get; init; }

    public event Action? Done;
    public event Action? Skipped;
    public event Action? Cancelled;

    private string T(string key) => texts[new(key)];
    private string T(TextKey key) => texts[key];

    /// <summary>It lies over a film that waits for it.</summary>
    public bool OverFilm { get; init; }

    public PersonStyle Figure() => PersonStyle.From(creator.Catalog, creator.Hero, creator.Worn(), creator.Look());

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect, LayoutPresetMode.KeepSize, 24);
        var sheet = UiTheme.Sheet(UiTheme.Paper, 5);
        // over a film on a wide screen the picture it was asked in stays in view beside it (#2015)
        if (OverFilm && GetViewportRect().Size.X >= 1100)
        {
            AnchorLeft = ChoosesWho ? 0.12f : 0.3f;
            sheet.BgColor = new Color(sheet.BgColor, 0.95f);
        }
        UiTheme.Panel(this, sheet);
        var column = UiTheme.Column(8);
        AddChild(column);
        column.AddChild(UiTheme.Title("t-shirt", T(Single ? $"wardrobeui.creator.title.{creator.Hero.Id()}" : "wardrobeui.creator.title")));

        var body = UiTheme.Row(16);
        body.SizeFlagsVertical = SizeFlags.ExpandFill;
        column.AddChild(body);

        var mirror = UiTheme.Column(8);
        mirror.CustomMinimumSize = new Vector2(280, 0);
        body.AddChild(mirror);
        _who = UiTheme.Row(8);
        mirror.AddChild(_who);
        _preview = FigurePreview.Inline(this);
        _preview.Sways = true;
        mirror.AddChild(_preview);
        var turn = UiTheme.Row(8);
        turn.Alignment = BoxContainer.AlignmentMode.Center;
        mirror.AddChild(turn);
        turn.AddChild(Sign("caret-left", "wardrobeui.creator.left", () => _preview.Turn(-Math.PI / 4)));
        turn.AddChild(Sign("dice-five", "wardrobeui.creator.random", () => { creator.Random(); Rebuild(); }, "random"));
        turn.AddChild(Sign("person-simple-walk", "wardrobeui.creator.walk", () => _preview.Walking = !_preview.Walking));
        turn.AddChild(Sign("caret-right", "wardrobeui.creator.right", () => _preview.Turn(Math.PI / 4)));
        var reset = Small(T("wardrobeui.creator.reset"), "reset", false, () => { creator.Reset(); Rebuild(); });
        reset.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        mirror.AddChild(reset);

        // in a small window the parts scroll, so the buttons along the bottom stay on screen
        var parts = new ScrollContainer { FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, CustomMinimumSize = new Vector2(150, 0) };
        body.AddChild(parts);
        _nav = UiTheme.Column(3);
        _nav.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        parts.AddChild(_nav);

        var right = UiTheme.Column(8);
        right.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        body.AddChild(right);
        var scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        right.AddChild(scroll);
        _choices = UiTheme.Column(10);
        _choices.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        scroll.AddChild(_choices);

        var foot = UiTheme.Row(10);
        right.AddChild(foot);
        if (CanGoBack) foot.AddChild(UiTheme.Button(T("ui.back"), () => Cancelled?.Invoke()));
        foot.AddChild(UiTheme.Button(T("wardrobeui.creator.skip"), () => Skipped?.Invoke()));
        foot.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill });
        foot.AddChild(_hints = UiTheme.Row(18));
        Hints();
        if (!ChoosesWho) foot.AddChild(UiTheme.Button(T("wardrobeui.creator.done"), () => Done?.Invoke(), true));
        else foreach (var hero in new[] { Hero.Tammo, Hero.Anita })
            foot.AddChild(UiTheme.Button(T($"wardrobeui.creator.play.{hero.Id()}"), () => Play(hero), true));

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
        foreach (var (actions, text) in new[] { (new[] { "menu_prev", "menu_next" }, "wardrobeui.hint.place"), (new[] { "menu_part_prev", "menu_part_next" }, "wardrobeui.hint.turn"), (new[] { "pause" }, "wardrobeui.creator.done") })
        {
            if (ChoosesWho && actions[0] == "pause") continue;
            var row = UiTheme.Row(6);
            foreach (var action in actions) row.AddChild(UiTheme.KeyCap(GameInput.Cap(action, "", k => texts[new(k)])));
            row.AddChild(UiTheme.Label(T(text), UiTheme.HelpSize, true));
            _hints.AddChild(row);
        }
    }

    // Q/E and the shoulders walk the parts, before the buttons see them; Start is done
    public override void _Input(InputEvent happened)
    {
        if (!IsVisibleInTree() || GameInput.Shared is not { } input) return;
        if (!ChoosesWho && happened is InputEventJoypadButton { Pressed: true } && input.Pressed(happened, "pause"))
        {
            GetViewport().SetInputAsHandled();
            Done?.Invoke();
            return;
        }
        var step = input.Pressed(happened, "menu_prev") ? -1 : input.Pressed(happened, "menu_next") ? 1 : 0;
        if (step == 0) return;
        GetViewport().SetInputAsHandled();
        _part = Parts[(Array.IndexOf(Parts, _part) + step + Parts.Length) % Parts.Length];
        _focus = "part:" + _part;
        Rebuild();
    }

    private Button Sign(string icon, string tip, Action pressed, string? key = null)
    {
        var button = UiTheme.Button("", pressed);
        button.Icon = Icons.Get(icon, 24);
        button.TooltipText = T(tip);
        button.CustomMinimumSize = new Vector2(56, 44);
        Keep(button, key ?? icon);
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

    private static void Chosen(Button button)
    {
        foreach (var state in new[] { "normal", "hover", "pressed" }) UiTheme.State(button, state, UiTheme.Sheet(UiTheme.Green, 0));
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
        Clear(_who);
        Clear(_nav);
        Clear(_choices);

        if (Single) _who.AddChild(UiTheme.Label(T(creator.Hero.Name()), UiTheme.ButtonSize, true, UiTheme.Green));
        else foreach (var hero in creator.Who(false))
        {
            var button = Small(T(hero.Name()), "who:" + hero, creator.Hero == hero, () => { creator.Hero = hero; Rebuild(); });
            button.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            _who.AddChild(button);
        }
        foreach (var part in Parts)
        {
            var name = Creator.Slots.Contains(part) ? T($"wardrobe.slot.{part}.name") : T($"wardrobeui.creator.part.{part}");
            var button = Small(name, "part:" + part, _part == part, () => { _part = part; Rebuild(); });
            button.SizeFlagsHorizontal = SizeFlags.Fill;
            _nav.AddChild(button);
        }

        switch (_part)
        {
            case Body:
                // every drawn field that is not hair or face belongs to the body
                foreach (var field in creator.Catalog.Appearance.Fields)
                    if (field.Id is not ("haarstijl" or "haarkleur" or "gezicht") && creator.Options(field.Id).Length > 1) Field(field.Id);
                break;
            case Hair:
                Field("haarstijl");
                Field("haarkleur");
                break;
            case Face: Field("gezicht"); break;
            case Outfit: Outfits(); break;
            default: Slot(_part); break;
        }

        // wait for the layout, then put the focus back where it was
        Callable.From(() =>
        {
            if (!IsInsideTree()) return;
            var button = _keys.GetValueOrDefault(_focus) is { } kept && IsInstanceValid(kept) && kept.IsInsideTree() ? kept : _keys.GetValueOrDefault("part:" + _part);
            button?.GrabFocus();
        }).CallDeferred();
    }

    private HFlowContainer Group(string heading)
    {
        _choices.AddChild(UiTheme.Label(heading, UiTheme.ButtonSize, true, UiTheme.Green));
        var flow = new HFlowContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        flow.AddThemeConstantOverride("h_separation", 8);
        flow.AddThemeConstantOverride("v_separation", 8);
        _choices.AddChild(flow);
        return flow;
    }

    // a round of colour; the chosen one has a thick ring and a tick
    private Button Swatch(int rgb, string name, string key, bool on, Action pressed)
    {
        var color = new Color((uint)rgb << 8 | 0xff);
        var button = UiTheme.Button("", pressed);
        button.CustomMinimumSize = new Vector2(52, 52);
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
            Action pick = () => { creator.Set(field, option.Id); Rebuild(); };
            var hex = field == "haarkleur" ? option.Id == "naturel" ? PersonStyle.NaturalHair : creator.Catalog.Appearance.HairColors.FirstOrDefault(c => c.Id == option.Id)?.Hex ?? option.Hex : option.Hex;
            flow.AddChild(hex is { } rgb ? Swatch(rgb, name, key, option.Id == now, pick) : Small(name, key, option.Id == now, pick));
        }
        // the name of the chosen colour, so it is not told by colour alone
        if (field is "huid" or "haarkleur" or "ogen") _choices.AddChild(UiTheme.Label(T($"wardrobe.appearance.{field}.{now}"), UiTheme.HelpSize));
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
        var items = Group(T($"wardrobe.slot.{slot}.name"));
        foreach (var item in creator.Items(slot))
        {
            var name = item == "" ? T($"wardrobe.slot.{slot}.empty") : T(catalog.Item(item)!.Name);
            items.AddChild(Small(name, $"{slot}:{item}", (worn?.Item.Id ?? "") == item, () => { creator.PickItem(slot, item); Rebuild(); }));
        }
        if (worn is not { } piece) return;
        var colors = Group(T("wardrobeui.creator.color"));
        foreach (var id in piece.Item.Colors)
        {
            var def = catalog.Data.Palette.First(c => c.Id == id);
            colors.AddChild(Swatch(def.Hex, T(def.Name), $"{slot}.{id}", id == piece.Color, () => { creator.PickColor(slot, id); Rebuild(); }));
        }
        _choices.AddChild(UiTheme.Label(T($"wardrobe.color.{piece.Color}"), UiTheme.HelpSize));
    }

    private void Outfits()
    {
        var now = creator.Outfit();
        var flow = Group(T("wardrobeui.creator.part.outfit"));
        var number = 0;
        foreach (var (id, worn) in creator.Outfits())
        {
            var name = worn is null ? T("wardrobeui.creator.own")
                : string.Format(T("wardrobeui.creator.look"), ++number, T(creator.Catalog.Parse(worn["top"])!.Value.Item.Name));
            flow.AddChild(Small(name, "outfit:" + id, id == now, () => { creator.PickOutfit(id); Rebuild(); }));
        }
    }
}
