namespace Gde.Wardrobe;

public sealed record BillLine(string Piece, int Price);

/// <summary>
/// The fitting room and the previews of a menu: trying on changes nothing until a BuyClothesCommand. Local to the player
/// who is trying on; only the command goes to the host.
/// </summary>
public sealed record FittingRoom(Hero Hero, string Shop, IReadOnlyDictionary<string, string> Own, IReadOnlyDictionary<string, string> Worn)
{
    public static FittingRoom Open(Hero hero, string shop, IReadOnlyDictionary<string, string> worn) => new(hero, shop, worn, worn);

    public FittingRoom TryOn(WardrobeCatalog catalog, string piece) =>
        catalog.SlotOf(piece) is { } slot ? this with { Worn = new Dictionary<string, string>(Worn) { [slot] = piece } } : this;

    /// <summary>In the fitting room everything may come off.</summary>
    public FittingRoom TakeOff(string slot)
    {
        var worn = new Dictionary<string, string>(Worn);
        return worn.Remove(slot) ? this with { Worn = worn } : this;
    }

    /// <summary>What is tried on and not owned yet, with prices.</summary>
    public IReadOnlyList<BillLine> Bill(WardrobeCatalog catalog, IReadOnlyCollection<string> owned, int day, string? neighbourhood = null) =>
        catalog.Data.Slots.Select(s => Worn.GetValueOrDefault(s)).OfType<string>().Where(p => !owned.Contains(p))
            .Select(p => new BillLine(p, ShopStock.Price(catalog, p, Shop, day, neighbourhood))).ToList();

    public FittingRoom Back() => this with { Worn = Own };
}
