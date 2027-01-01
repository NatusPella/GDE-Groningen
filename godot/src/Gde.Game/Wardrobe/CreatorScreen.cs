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
    private static readonly string[] Clothing = ["hat", "glasses", "top", "outer", "bottom", "shoes"];
    private static readonly string[] Parts = [Body, Hair, Face, .. Creator.Slots, Outfit];
    // a picture and its name under it
    private const int TileWide = 156, TileHigh = 244, PictureHigh = 130, OutfitHigh = 190;

    private readonly Dictionary<string, Button> _keys = [];
    private string _part = Body;
    private string _focus = "part:" + Body;
    private HBoxContainer _who = null!;
    private VBoxContainer _nav = null!, _choices = null!;
    private FigurePreview _preview = null!;
    private ScrollContainer _scroll = null!;
    private Portraits? _studio;
    // what the pointer or the focus is on, shown on the figure without choosing it
    private Dictionary<string, string>? _peek;
    private readonly Dictionary<string, string> _category = [];
    private string _shown = "";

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
        UiTheme.Panel(this, UiTheme.Sheet(UiTheme.Paper, 5));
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
        _scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        right.AddChild(_scroll);
        _choices = UiTheme.Column(10);
        _choices.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _scroll.AddChild(_choices);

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
        // a choice on the same page keeps the list where it was
        var page = $"{_part}|{creator.Hero}|{_category.GetValueOrDefault(_part)}";
        var at = page == _shown ? _scroll.ScrollVertical : 0;
        _shown = page;
        _peek = null;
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
        var accessories = false;
        foreach (var part in Parts)
        {
            if (!accessories && Creator.Slots.Contains(part) && !Clothing.Contains(part))
            {
                accessories = true;
                _nav.AddChild(UiTheme.Label(T("wardrobeui.creator.accessories"), UiTheme.HelpSize, true, UiTheme.Green));
            }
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
                Field("haarkleur");
                Pictured("haarstijl");
                break;
            case Face: Pictured("gezicht"); break;
            case Outfit: Outfits(); break;
            default: Slot(_part); break;
        }

        // wait for the layout, then put the focus back where it was
        Callable.From(() =>
        {
            if (!IsInsideTree()) return;
            var button = _keys.GetValueOrDefault(_focus) is { } kept && IsInstanceValid(kept) && kept.IsInsideTree() ? kept : _keys.GetValueOrDefault("part:" + _part);
            button?.GrabFocus();
            _scroll.SetDeferred(ScrollContainer.PropertyName.ScrollVertical, at);
        }).CallDeferred();
    }

    private HFlowContainer Group(string heading)
    {
        _choices.AddChild(UiTheme.Label(heading, UiTheme.ButtonSize, true, UiTheme.Green));
        return Flow();
    }

    private HFlowContainer Flow()
    {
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

    // the hair styles and the beards, each as a picture of the head
    private void Pictured(string field)
    {
        var flow = Group(T($"wardrobe.appearance.field.{field}"));
        var now = creator.Value(field);
        foreach (var option in creator.Options(field))
        {
            var worn = creator.Sample("top", "tshirt");
            if (field == "haarstijl") worn[ClothingRules.Hair] = $"{option.Id}.{creator.Look()["haarkleur"]}";
            else if (option.Piece is { } piece) worn["face"] = piece;
            else worn.Remove("face");
            var key = $"{field}:{option.Id}";
            var tile = Tile(T($"wardrobe.appearance.{field}.{option.Id}"), key, option.Id == now, Styled(worn), Crop.Head, () => { creator.Set(field, option.Id); Rebuild(); });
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
        var tall = crop == Crop.Full ? OutfitHigh : PictureHigh;
        button.CustomMinimumSize = new Vector2(TileWide, TileHigh + tall - PictureHigh);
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
        label.MaxLinesVisible = 3;
        label.TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis;
        label.MouseFilter = MouseFilterEnum.Ignore;
        inside.AddChild(label);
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
        // the colours of what is on above the long list, where they are in reach
        if (worn is { } piece)
        {
            var colors = Group(T("wardrobeui.creator.color"));
            foreach (var id in piece.Item.Colors)
            {
                var def = catalog.Data.Palette.First(c => c.Id == id);
                colors.AddChild(Swatch(def.Hex, T(def.Name), $"{slot}.{id}", id == piece.Color, () => { creator.PickColor(slot, id); Rebuild(); }));
            }
            _choices.AddChild(UiTheme.Label(T($"wardrobe.color.{piece.Color}"), UiTheme.HelpSize));
        }
        var categories = creator.Categories(slot);
        var category = _category.GetValueOrDefault(slot, "alles");
        if (!categories.Contains(category)) category = "alles";
        if (categories.Count > 2)
        {
            var tabs = Flow();
            foreach (var id in categories)
                tabs.AddChild(Small(T(CategoryName(id)), "cat:" + id, id == category, () => { _category[slot] = id; Rebuild(); }));
        }
        var items = Group(T($"wardrobe.slot.{slot}.name"));
        foreach (var item in creator.Items(slot))
        {
            if (item != "" && !creator.In(catalog.Item(item)!, category)) continue;
            var name = item == "" ? T($"wardrobe.slot.{slot}.empty") : T(catalog.Item(item)!.Name);
            var tile = Tile(name, $"{slot}:{item}", (worn?.Item.Id ?? "") == item,
                item == "" ? null : Styled(creator.Sample(slot, item)), FigurePages.CropOf(slot), () => { creator.PickItem(slot, item); Rebuild(); });
            Peek(tile, () => creator.Appearanced(creator.With(slot, item)));
            items.AddChild(tile);
        }
    }

    private static TextKey CategoryName(string id) => new(id switch
    {
        "alles" or "zwem" or "onder" => "wardrobeui.creator.cat." + id,
        _ => "wardrobe.profile." + id,
    });

    private void Outfits()
    {
        var now = creator.Outfit();
        var all = creator.Outfits();
        var number = 0;
        var numbers = all.Where(o => creator.GroupOf(o.Id) == "start" && o.Worn is not null).ToDictionary(o => o.Id, _ => ++number);
        foreach (var group in Creator.Groups)
        {
            var here = all.Where(o => creator.GroupOf(o.Id) == group).ToList();
            if (here.Count == 0) continue;
            var flow = Group(T($"wardrobeui.creator.group.{group}"));
            foreach (var (id, worn) in here)
            {
                var name = worn is null ? T("wardrobeui.creator.own")
                    : id.StartsWith("werk:", StringComparison.Ordinal) ? T($"wardrobeui.creator.work.{id[5..]}")
                    : id.StartsWith("set:", StringComparison.Ordinal) ? T(creator.Catalog.Set(id[4..])!.Name)
                    : string.Format(T("wardrobeui.creator.look"), numbers[id], T(creator.Catalog.Parse(worn["top"])!.Value.Item.Name));
                Dictionary<string, string> Seen() => creator.Appearanced(worn is null ? creator.Catalog.Data.DefaultWorn[creator.Hero.Id()].Where(p => p.Key != "face").ToDictionary() : ClothingRules.EnsureDressed(creator.Catalog, worn, creator.Hero));
                var tile = Tile(name, "outfit:" + id, id == now, Styled(Seen()), Crop.Full, () => { creator.PickOutfit(id); Rebuild(); });
                Peek(tile, Seen);
                flow.AddChild(tile);
            }
        }
    }
}
