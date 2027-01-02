using Gde.Core;
using Gde.Game.Business;
using Gde.Game.Characters;
using Gde.Wardrobe;
using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>What of the figure a picture shows.</summary>
public enum Crop { Full, Head, Torso, Legs, Feet, Neck, Back, Hands, Shins }

/// <summary>A button of the column beside the mirror.</summary>
public sealed record Place(string Id, string Icon, string Name);

/// <summary>A tile of the rack: the figure wearing it, or a sign. Price 0 has no plate.</summary>
public sealed record Card(string Id, string Name, PersonStyle? Look, Crop Crop, bool Chosen, Action Pick, long Price = 0, bool Mine = false, string Icon = "x");

public sealed record Swatch(string Name, Color Colour, bool Chosen, Action Pick);

public sealed record Deed(string Label, string Icon, Action Press, bool Primary = false, bool Enabled = true);

/// <summary>Something tried on that is not yet paid; pressing it hangs it back.</summary>
public sealed record Bon(string Name, PersonStyle Look, Crop Crop, long Price, Action Remove);

/// <summary>A tab over the rack that shows part of what hangs there.</summary>
public sealed record Filter(string Name, bool Chosen, Action Pick);

public sealed record Rack(IReadOnlyList<Card> Cards, IReadOnlyList<Swatch> Swatches, IReadOnlyList<Deed> Deeds, IReadOnlyList<Bon> Bons, string Note = "")
{
    public IReadOnlyList<Filter> Filters { get; init; } = [];
}

/// <summary>
/// The closet, the clothes shop and the barber: the figure in a mirror, the places on it beside it and what fits
/// there on a rack. Drawn by <see cref="WardrobeView"/>.
/// </summary>
public abstract class FigurePages(WardrobeSystem wardrobe, Func<TextKey, string> texts) : Pages(texts), IFigurePages
{
    /// <summary>The places that are one part of the body; the rest goes together under "Extra".</summary>
    private static readonly string[] Named = ["hat", "glasses", "top", "outer", "bottom", "shoes", "back"];

    protected WardrobeSystem Wardrobe => wardrobe;
    protected WardrobeCatalog Catalog => wardrobe.Catalog;

    public Action<ICommand>? Send { get; set; }

    /// <summary>The chosen tab (<see cref="ClothingRules.Cuts"/>): only what this screen shows, nothing that is saved.</summary>
    protected string Cut { get; private set; } = ClothingRules.Cuts[0];

    protected bool InCut(string piece) => Catalog.Parse(piece) is { } p && ClothingRules.InCut(p.Item, Cut);

    protected IReadOnlyList<Filter> Cuts() =>
        [.. ClothingRules.Cuts.Select(c => new Filter(T("wardrobeui.cut." + c), c == Cut, () => Cut = c))];

    /// <summary>The money in the header, or null where nothing is sold.</summary>
    public virtual long? Money => null;

    public abstract IReadOnlyList<Place> Places { get; }
    public abstract Rack Rack(string place);

    /// <summary>Changes when the rack has to be drawn again.</summary>
    public virtual string Stamp() => string.Join(';', wardrobe.OwnOutfit(Me).OrderBy(p => p.Key, StringComparer.Ordinal).Select(p => p.Value))
        + $"|{wardrobe.Owned(Me).Count}|{Money}|{wardrobe.HeroOf(Me)}";

    /// <summary>The figure as it is dressed now, or tried on.</summary>
    public abstract PersonStyle Figure();

    public string Word(string key) => T(key);
    public string Say(string key, params object[] args) => F(key, args);

    public override IReadOnlyList<string> Tabs => [];
    public override Sheet Build(int tab) => new();

    protected PersonStyle Styled(IReadOnlyDictionary<string, string> worn) => PersonStyle.From(Catalog, wardrobe.HeroOf(Me), worn, wardrobe.AppearanceOf(Me));

    /// <summary>The figure as it is, with these pieces on.</summary>
    protected PersonStyle With(IEnumerable<string> pieces, bool bare = false)
    {
        var worn = new Dictionary<string, string>(wardrobe.EffectiveWorn(Me), StringComparer.Ordinal);
        if (bare) worn.Remove("hat");
        foreach (var piece in pieces)
            if (Catalog.SlotOf(piece) is { } slot) worn[slot] = piece;
        return Styled(worn);
    }

    protected PersonStyle Without(string slot)
    {
        var worn = new Dictionary<string, string>(wardrobe.EffectiveWorn(Me), StringComparer.Ordinal);
        worn.Remove(slot);
        return Styled(worn);
    }

    /// <summary>The part of the figure that shows what is worn in a slot.</summary>
    internal static Crop CropOf(string slot) => slot switch
    {
        "hat" or "glasses" or "face" => Crop.Head,
        "neck" or "jewel" => Crop.Neck,
        "top" or "outer" => Crop.Torso,
        "back" => Crop.Back,
        "wrist" or "hands" => Crop.Hands,
        "legs" or "guard" => Crop.Shins,
        "bottom" => Crop.Legs,
        "shoes" => Crop.Feet,
        _ => Crop.Full,
    };

    protected static string PlaceOf(string slot) => Named.Contains(slot) ? slot : "extra";

    protected IEnumerable<string> SlotsOf(string place) => place == "extra" ? Catalog.Data.Slots.Where(s => !Named.Contains(s)) : [place];

    protected Place PlaceFor(string id) => new(id, id switch
    {
        "outfits" or "sets" => "star", "hair" => "scissors", "hat" => "crown-simple", "glasses" => "sunglasses",
        "top" or "outer" => "t-shirt", "bottom" => "person-simple-walk", "shoes" => "sneaker", "back" => "backpack",
        "body" => "user", _ => "dots-three",
    }, T("wardrobeui.place." + id));

    protected Color ColourOf(string colour) => Catalog.Data.Palette.FirstOrDefault(c => c.Id == colour) is { } c
        ? new Color(((uint)c.Hex << 8) | 0xff) : new Color("9a968a");

    protected string ColourName(string colour) => T(new TextKey($"wardrobe.color.{colour}"));
}
