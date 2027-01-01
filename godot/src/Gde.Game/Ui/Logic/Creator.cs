using Gde.Core;
using Gde.Wardrobe;

namespace Gde.Ui;

/// <summary>
/// The character creator at the start of a game (game/js/karaktermaker.js, stand 'begin'): body, skin, hair, face and
/// clothes of Tammo and Tessa, everything the wardrobe knows without price or unlock: what is on when the creator is
/// closed is theirs, nothing else (shops and wardrobe keep working on ownership). Nothing reaches the game until <see cref="Commands"/>; per player, so in
/// multiplayer everyone makes their own.
/// </summary>
public sealed class Creator(WardrobeCatalog catalog)
{
    /// <summary>The clothing slots that can be picked; the face follows the appearance (beard and moustache).</summary>
    public static readonly string[] Slots = ["hat", "glasses", "top", "outer", "bottom", "shoes", "neck", "back", "jewel", "wrist", "hands", "legs", "guard", "prop"];

    /// <summary>Without these nobody goes out; a shirt stays too, a jacket over bare skin is not offered.</summary>
    private static readonly string[] Kept = ["top", "bottom", "shoes"];

    private sealed class Draft
    {
        public readonly Dictionary<string, string> Values = new(StringComparer.Ordinal);
        /// <summary>Null while the start clothes are the character's own.</summary>
        public Dictionary<string, string>? Clothes;
        /// <summary>The filter that was picked; null for the character's own.</summary>
        public string? Style;

        public bool Touched => Values.Count > 0 || Clothes is not null;
    }

    private readonly Draft[] _drafts = [new(), new()];
    private int _seed = 1;

    /// <summary>The characters the screen offers: both, or only the one being made (a creator per character).</summary>
    public IReadOnlyList<Hero> Who(bool single) => single ? [Hero] : [Hero.Tammo, Hero.Anita];

    public WardrobeCatalog Catalog => catalog;
    public Hero Hero { get; set; }
    private Draft Now => _drafts[(int)Hero];

    /// <summary>What the filter can show: men's, women's or everything; what is nobody's in particular is in all three.</summary>
    public static readonly string[] Styles = ["m", "v", "alles"];

    /// <summary>The filter of the character being made: his or her own until another is picked.</summary>
    public string Style
    {
        get => Now.Style ?? (Hero == Hero.Tammo ? "m" : "v");
        set => Now.Style = value;
    }

    private bool Fits(string? style) => Style == "alles" || style is null || style == Style;

    /// <summary>The options of a field that the filter shows.</summary>
    public AppearanceOption[] Shown(AppearanceOption[] options, string field) =>
        [.. options.Where(o => Fits(catalog.StyleOf(field, o.Id))).OrderBy(o => First(catalog.StyleOf(field, o.Id)))];

    /// <summary>The pieces of a slot that the filter shows.</summary>
    public IReadOnlyList<string> Shown(string slot) =>
        [.. Items(slot).Where(i => i == "" || Fits(catalog.StyleOf("items", i))).OrderBy(i => i == "" ? 0 : First(catalog.StyleOf("items", i)))];

    // what is typically of the chosen filter comes before what is everybody's
    private int First(string? style) => style == Style ? 1 : 2;

    /// <summary>The whole outfits that the filter shows: one is a man's or a woman's when its pieces say only that.</summary>
    public IReadOnlyList<(string Id, IReadOnlyDictionary<string, string>? Worn)> ShownOutfits() =>
        [.. Outfits().Where(o => o.Worn is null || Fits(StyleOfOutfit(o.Id, o.Worn))).OrderBy(o => o.Worn is null ? 0 : First(StyleOfOutfit(o.Id, o.Worn)))];

    // work clothes are everybody's, whatever is in them
    private string? StyleOfOutfit(string id, IReadOnlyDictionary<string, string> worn) => GroupOf(id) == "werk" ? null : OutfitStyle(worn);

    private string? OutfitStyle(IReadOnlyDictionary<string, string> worn)
    {
        var styles = worn.Values.Select(p => catalog.Parse(p)?.Item.Id).OfType<string>().Select(i => catalog.StyleOf("items", i)).OfType<string>().Distinct().ToList();
        return styles.Count == 1 ? styles[0] : null;
    }

    /// <summary>Whether the filter makes a difference for these: a slot, "haarstijl", "gezicht" or the outfits ("outfit").</summary>
    public bool Filtered(string what) => what switch
    {
        "outfit" => Outfits().Any(o => o.Worn is not null && StyleOfOutfit(o.Id, o.Worn) is not null),
        "haarstijl" or "gezicht" => Options(what).Any(o => catalog.StyleOf(what, o.Id) is not null),
        _ => Items(what).Any(i => catalog.StyleOf("items", i) is not null),
    };

    public string Value(string field) => Now.Values.GetValueOrDefault(field) ?? catalog.Appearance.Defaults[Hero.Id()][field];

    /// <summary>The options of a field that are drawn.</summary>
    public AppearanceOption[] Options(string field) => [.. catalog.Appearance.Fields.First(f => f.Id == field).Options.Where(o => o.Drawn)];

    private (Hero Hero, Dictionary<string, string> Values, Dictionary<string, string>? Clothes)? _before;

    /// <summary>Remembers the figure as it is, before a change.</summary>
    public void Mark() => _before = (Hero, new(Now.Values), Now.Clothes is null ? null : new(Now.Clothes));

    public bool CanUndo => _before is not null;

    /// <summary>One step back.</summary>
    public void Undo()
    {
        if (_before is not { } before) return;
        Hero = before.Hero;
        Now.Values.Clear();
        foreach (var (field, value) in before.Values) Now.Values[field] = value;
        Now.Clothes = before.Clothes;
        _before = null;
    }

    /// <summary>Whether anything was changed that leaving would throw away.</summary>
    public bool Changed => _drafts.Any(d => d.Touched);

    /// <summary>The kind of thing a piece is one of, where there are many of them: they share a tile.</summary>
    public static string? Family(string item) => item.StartsWith("voetbalshirt_", StringComparison.Ordinal) ? "voetbalshirt"
        : item.StartsWith("noppen_", StringComparison.Ordinal) ? "noppen" : null;

    public void Set(string field, string option)
    {
        if (!Options(field).Any(o => o.Id == option)) return;
        if (option == catalog.Appearance.Defaults[Hero.Id()][field]) Now.Values.Remove(field);
        else Now.Values[field] = option;
    }

    /// <summary>One step through the options of a field, around.</summary>
    public void Next(string field, int step = 1)
    {
        var options = Options(field);
        var at = Array.FindIndex(options, o => o.Id == Value(field));
        Set(field, options[((at + step) % options.Length + options.Length) % options.Length].Id);
    }

    public Appearance Look() => Appearance.Clean(catalog, Hero, Now.Values);

    /// <summary>The clothes chosen for the start, without the face piece.</summary>
    public IReadOnlyDictionary<string, string> Clothes() => Now.Clothes ?? Own(Hero);

    private Dictionary<string, string> Own(Hero hero)
    {
        var worn = new Dictionary<string, string>(catalog.Data.DefaultWorn[hero.Id()], StringComparer.Ordinal);
        worn.Remove("face");
        return worn;
    }

    /// <summary>What the preview wears: the clothes with the hair, body and face of the appearance.</summary>
    public Dictionary<string, string> Worn() => Appearanced(Clothes());

    /// <summary>The groups of the whole outfits, in the order of the screen.</summary>
    public static readonly string[] Groups = ["start", "werk", "zwem", "sport", "student", "ouder", "overig"];

    /// <summary>The trades of the work clothes that no set of the wardrobe covers (the clothes of a shift).</summary>
    private static readonly string[] WorkSets = ["werkpak", "agent", "brandweer", "ambulance", "gemeente", "bouwvakker", "schipper", "loonwerker", "horeca", "kantoordag", "schoonmaakpak"];

    /// <summary>
    /// The whole outfits: the own clothes (null), the start looks (one per combination of top and bottom), the sets of
    /// the wardrobe (those of the other character left out) and the work clothes of every trade.
    /// </summary>
    public IReadOnlyList<(string Id, IReadOnlyDictionary<string, string>? Worn)> Outfits()
    {
        var list = new List<(string, IReadOnlyDictionary<string, string>?)> { ("eigen", null) };
        list.AddRange(StartLooks());
        foreach (var set in catalog.Data.Sets)
            if (set.Character is null || set.Character == Hero.Id()) list.Add(("set:" + set.Id, Map(set.Pieces)));
        foreach (var (trade, pieces) in catalog.Data.Workwear) list.Add(("werk:" + trade, Map(pieces)));
        return list;
    }

    private Dictionary<string, string> Map(IEnumerable<string> pieces)
    {
        var worn = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var piece in pieces)
            if (catalog.SlotOf(piece) is { } slot && slot != "face") worn[slot] = piece;
        return worn;
    }

    // the looks a character would most likely wear come first; one that is not named here comes after them
    private static readonly string[] LookOrder =
    [
        "tammo_start_7", "tammo_start_8", "tammo_start_3", "tammo_start_4", "tammo_start_6", "tammo_start_2", "tammo_start_5", "tammo_start_1",
        "anita_start_4", "anita_start_6", "anita_start_2", "anita_start_1", "anita_start_3", "anita_start_5", "anita_start_7", "anita_start_8",
    ];

    private static int Rank(string look) => Array.IndexOf(LookOrder, look) is var at && at < 0 ? LookOrder.Length : at;

    private IEnumerable<(string Id, IReadOnlyDictionary<string, string>? Worn)> StartLooks()
    {
        var seen = new HashSet<(string?, string?)>();
        foreach (var look in (catalog.Appearance.StartOutfits.GetValueOrDefault(Hero.Id()) ?? []).OrderBy(l => Rank(l.Id)))
        {
            var top = catalog.Parse(look.Worn.GetValueOrDefault("top"))?.Item.Id;
            if (top is null || !seen.Add((top, catalog.Parse(look.Worn.GetValueOrDefault("bottom"))?.Item.Id))) continue;
            yield return (look.Id, look.Worn);
        }
    }

    /// <summary>Under which heading an outfit of <see cref="Outfits"/> hangs.</summary>
    public string GroupOf(string outfit)
    {
        if (outfit.StartsWith("werk:", StringComparison.Ordinal)) return "werk";
        if (!outfit.StartsWith("set:", StringComparison.Ordinal)) return "start";
        var id = outfit[4..];
        if (WorkSets.Contains(id)) return "werk";
        if (id.StartsWith("bad_", StringComparison.Ordinal)) return "zwem";
        if (id.StartsWith("sport", StringComparison.Ordinal) || id == "wielrenner") return "sport";
        if (id.StartsWith("stud", StringComparison.Ordinal)) return "student";
        return id.StartsWith("oud_", StringComparison.Ordinal) ? "ouder" : "overig";
    }

    /// <summary>The outfit that is on; "" for an own mix.</summary>
    public string Outfit() => Now.Clothes is not { } clothes
        ? "eigen"
        : Outfits().FirstOrDefault(o => o.Worn is not null && Dressed(o.Worn) is var whole && Slots.All(s => whole.GetValueOrDefault(s) == clothes.GetValueOrDefault(s))).Id ?? "";

    private Dictionary<string, string> Dressed(IReadOnlyDictionary<string, string> outfit)
    {
        var worn = ClothingRules.EnsureDressed(catalog, outfit, Hero);
        worn.Remove("face");
        return worn;
    }

    public void PickOutfit(string id)
    {
        var outfit = Outfits().FirstOrDefault(o => o.Id == id);
        if (outfit.Id is null) return;
        Now.Clothes = outfit.Worn is null ? null : Dressed(outfit.Worn);
    }

    // colours that look the same on a swatch: only one of each is offered
    private static readonly string[][] Alike =
    [
        ["wit", "ecru", "creme"], ["zwart", "diepzwart", "inktzwart", "schoenzwart"], ["donkerbruin", "espresso", "bruin"], ["cognac", "natuur"],
    ];

    /// <summary>What a colour is called in the creator: one of those that look alike ("ecru" shoes are white).</summary>
    public static string ColourKind(string colour) => Alike.FirstOrDefault(a => a.Contains(colour))?[0] ?? colour;

    /// <summary>The colours to offer for a piece: of those that look alike only the one that is on, else the first.</summary>
    public static IReadOnlyList<string> Swatches(ItemDef item, string now)
    {
        return [.. item.Colors.GroupBy(ColourKind).Select(g => g.Contains(now) ? now : g.First())];
    }

    /// <summary>Every garment for a slot; "" is nothing.</summary>
    public IReadOnlyList<string> Items(string slot)
    {
        var items = catalog.Data.Items.Where(i => i.Slot == slot).Select(i => i.Id);
        return Kept.Contains(slot) ? [.. items] : ["", .. items];
    }

    /// <summary>The kinds the pieces of a slot can be narrowed to, only those that hold something.</summary>
    public IReadOnlyList<string> Categories(string slot)
    {
        var items = Shown(slot).Where(i => i != "").Select(i => catalog.Item(i)!).ToList();
        return ["alles", .. CategoryOrder.Where(c => items.Any(i => In(i, c)) && !items.All(i => In(i, c)))];
    }

    private static readonly string[] CategoryOrder = ["zwem", "onder", "werk", "sport", "straat", "chic", "buiten", "feest", "strand"];

    /// <summary>Whether a garment is of this category (<see cref="Categories"/>).</summary>
    public bool In(ItemDef item, string category) => category switch
    {
        "alles" => true,
        "zwem" => SwimWear.Any(s => item.Id.StartsWith(s, StringComparison.Ordinal)),
        "onder" => Underwear.Contains(item.Id),
        "werk" => item.Profiles.Contains("werk") || item.Npc || catalog.Data.Workwear.Values.Any(w => w.Any(p => Is(p, item)))
            || catalog.Data.Sets.Any(s => WorkSets.Contains(s.Id) && s.Pieces.Any(p => Is(p, item))),
        _ => item.Profiles.Contains(category),
    };

    private static readonly string[] SwimWear = ["zwembroek", "bikini", "badpak", "zwembril", "handdoek"];
    private static readonly string[] Underwear = ["boxershort", "slip", "hipster", "bh_katoen", "bandeau_top"];

    private static bool Is(string piece, ItemDef item) => piece.Length > item.Id.Length && piece[item.Id.Length] == '.' && piece.StartsWith(item.Id, StringComparison.Ordinal);

    /// <summary>A dress covers the bottom too.</summary>
    public bool Dress() => catalog.Parse(Clothes().GetValueOrDefault("top"))?.Item.Kind == "dress";

    public void PickItem(string slot, string item)
    {
        if (!Slots.Contains(slot) || !Items(slot).Contains(item)) return;
        Now.Clothes = With(slot, item);
    }

    /// <summary>The clothes as they would be with this garment ("" for nothing) in the slot.</summary>
    public Dictionary<string, string> With(string slot, string item)
    {
        var worn = new Dictionary<string, string>(Clothes(), StringComparer.Ordinal);
        if (item == "") worn.Remove(slot);
        else
        {
            var def = catalog.Item(item)!;
            var colour = catalog.Parse(worn.GetValueOrDefault(slot))?.Color;
            worn[slot] = $"{item}.{(colour is not null && def.Colors.Contains(colour) ? colour : def.Colors[0])}";
            if (def.Kind == "dress") worn.Remove("bottom");
            // a swimsuit goes on the bare skin; a shirt picked afterwards goes over it
            else if (item == "badpak") worn.Remove("top");
            else if (slot == "top" && !worn.ContainsKey("bottom")) worn["bottom"] = catalog.Data.DefaultWorn[Hero.Id()]["bottom"];
        }
        // never less on than the game would let someone leave with
        return ClothingRules.EnsureDressed(catalog, worn, Hero);
    }

    /// <summary>
    /// A plain figure with only this garment on, for its picture: the same for every choice made elsewhere, so a
    /// picture is taken once. The colour is the one worn now, else the first.
    /// </summary>
    public Dictionary<string, string> Sample(string slot, string item)
    {
        var plain = catalog.Data.DefaultWorn[Hero.Id()];
        var worn = new Dictionary<string, string>(StringComparer.Ordinal) { ["top"] = plain["top"], ["bottom"] = plain["bottom"], ["shoes"] = plain["shoes"] };
        // bare legs, so that socks, shin guards and shoes are seen
        if (slot is "shoes" or "legs" or "guard") worn["bottom"] = "korte_broek.antraciet";
        if (item != "")
        {
            var def = catalog.Item(item)!;
            // in the colour that is on where the piece has it, so the tiles agree with the chosen swatch
            var colour = catalog.Parse(Clothes().GetValueOrDefault(slot)) is { } now && def.Colors.Contains(now.Color) ? now.Color : def.Colors[0];
            worn[slot] = $"{item}.{colour}";
            if (def.Kind == "dress") worn.Remove("bottom");
            if (item == "badpak") worn.Remove("top");
        }
        return Appearanced(worn);
    }

    /// <summary>These clothes with the hair and body of the appearance and, unless covered, its face.</summary>
    public Dictionary<string, string> Appearanced(IReadOnlyDictionary<string, string> clothes)
    {
        var look = Look();
        var worn = new Dictionary<string, string>(clothes, StringComparer.Ordinal)
        {
            [ClothingRules.Hair] = look.HairPiece,
            [ClothingRules.Body] = look["bouw"],
        };
        if (catalog.Appearance.Fields.First(f => f.Id == "gezicht").Options.First(o => o.Id == look["gezicht"]).Piece is { } face) worn["face"] = face;
        return worn;
    }

    public void PickColor(string slot, string colour)
    {
        if (catalog.Parse(Clothes().GetValueOrDefault(slot)) is not { } piece || !piece.Item.Colors.Contains(colour)) return;
        Now.Clothes = new Dictionary<string, string>(Clothes(), StringComparer.Ordinal) { [slot] = $"{piece.Item.Id}.{colour}" };
    }

    /// <summary>"Verras me": a whole other person, the same one for the same number of presses.</summary>
    public void Random()
    {
        var seed = ++_seed;
        var drawn = Appearance.Random(catalog, Hero, seed);
        foreach (var (field, value) in drawn.Values) Set(field, value);
        // the hair and the beard out of what the filter shows
        foreach (var field in (string[])["haarstijl", "gezicht"])
        {
            var shown = Shown(Options(field), field);
            if (shown.Length > 0 && !shown.Any(o => o.Id == Value(field))) Set(field, shown[seed % shown.Length].Id);
        }
        // a surprise is somebody of the street, not in a uniform
        var fitting = ShownOutfits().Select(o => o.Id).ToHashSet();
        List<string> outfits = ["eigen", .. StartLooks().Select(l => l.Id).Where(fitting.Contains)];
        PickOutfit(outfits[seed % outfits.Count]);
    }

    /// <summary>Back to how the character was.</summary>
    public void Reset()
    {
        Now.Values.Clear();
        Now.Clothes = null;
    }

    /// <summary>"Overslaan": the standard look for everybody, and who is played stays as chosen.</summary>
    public void Skip()
    {
        foreach (var draft in _drafts)
        {
            draft.Values.Clear();
            draft.Clothes = null;
        }
    }

    /// <summary>
    /// What has to go to the simulation; an untouched character sends nothing, as when the creator is skipped.
    /// <paramref name="playing"/> is who the player is now.
    /// </summary>
    public IEnumerable<ICommand> Commands(PlayerId player, Hero playing = Hero.Tammo)
    {
        // the story has to follow: who is played decides the voices and who comes along
        if (Hero != playing)
        {
            yield return new ChooseHeroCommand(player, Hero);
            yield return new Gde.Story.SwitchCharacter(player);
        }
        foreach (var hero in new[] { Hero.Tammo, Hero.Anita })
        {
            var draft = _drafts[(int)hero];
            if (draft.Touched)
                yield return new CreateCharacterCommand(player, hero, new Dictionary<string, string>(draft.Values),
                    Clothes: draft.Clothes is null ? null : new Dictionary<string, string>(draft.Clothes));
        }
    }
}

/// <summary>What the game knows of somebody who joined another game, for <see cref="JoinerGate"/>.</summary>
public readonly record struct JoinerMoment(bool Guest, bool Busy, bool Created, bool History);

/// <summary>
/// When somebody who joins gets the creator: on their own screen, once per visit, after the films and whatever else
/// is up, and never over a story that is under way (the creator replaces the clothes that are worn). Nobody waits.
/// </summary>
public sealed class JoinerGate
{
    /// <summary>So long nothing else has the screen: the scenes of the opening follow each other with small gaps.</summary>
    public const double Calm = 3;

    /// <summary>After this long without the seat having arrived it is mid-play: the moment for a creator has gone.</summary>
    public const double TooLate = 30;

    private double _calm, _waited;
    private bool _asked;

    /// <param name="arrived">Whether the seat holds the joiner's own game by now; asked only when all else is ready.</param>
    public bool Due(in JoinerMoment moment, Func<bool> arrived, double delta)
    {
        if (!moment.Guest) (_asked, _calm, _waited) = (false, 0, 0);
        if (!moment.Guest || _asked) return false;
        if (moment.Busy)
        {
            _calm = 0;
            return false;
        }
        _waited += delta;
        if (_waited > TooLate) _asked = true;
        if (_asked || (_calm += delta) < Calm) return false;
        _calm = 0;
        // until then the seat is a fresh one, which says nothing about this player
        if (!arrived()) return false;
        _asked = true;
        return !moment.Created && !moment.History;
    }
}
