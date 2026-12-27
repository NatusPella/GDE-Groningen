using Gde.Core;
using Gde.Game.Business;
using Gde.Game.Characters;
using Gde.Wardrobe;

namespace Gde.Game.Wardrobe;

/// <summary>A clothes shop: one tab per kind of garment, a button per colour. Closing it makes the purchase final.</summary>
public sealed class ClothesShopPages(WardrobeSystem wardrobe, IWallet wallet, Func<long> tick, Func<TextKey, string> texts) : Pages(texts), IFigurePages
{
    private const string Shop = "kleding";
    private string[] _slots = [];
    // pieces tried on, per slot; nothing is bought by trying
    private readonly Dictionary<string, string> _trying = [];

    public override string Icon => "t-shirt";
    public override string Title => T("economy.shop.kleding.name");

    public override IReadOnlyList<string> Tabs => [.. _slots.Select(s => T($"wardrobe.slot.{s}.name")), T("wardrobeui.tab.sets")];

    public PersonStyle Figure()
    {
        var worn = new Dictionary<string, string>(wardrobe.EffectiveWorn(Me), StringComparer.Ordinal);
        foreach (var (slot, piece) in _trying) worn[slot] = piece;
        return PersonStyle.From(wardrobe.Catalog, wardrobe.HeroOf(Me), worn, wardrobe.AppearanceOf(Me));
    }

    public override void Opened()
    {
        _trying.Clear();
        var sold = wardrobe.Stock(Shop).Select(wardrobe.Catalog.SlotOf).ToHashSet();
        _slots = [.. wardrobe.Catalog.Data.Slots.Where(sold.Contains)];
    }

    public override ICommand Closing() => new CloseShopCommand(Me);

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Line(F("wardrobeui.barber.balance", wallet.Balance(Me)));
        var left = (int)Math.Ceiling(wardrobe.UndoSecondsLeft(Me, tick()));
        if (left > 0) sheet.Line(F("wardrobeui.barber.undo_left", left), new Choice(T("wardrobeui.barber.undo"), new UndoPurchaseCommand(Me)));
        if (tab >= _slots.Length)
        {
            Sets(sheet);
            return sheet;
        }

        var owned = wardrobe.Owned(Me);
        var worn = wardrobe.OwnOutfit(Me);
        foreach (var item in wardrobe.Stock(Shop)
            .Select(piece => (Piece: piece, Parsed: wardrobe.Catalog.Parse(piece)))
            .Where(p => p.Parsed is not null && wardrobe.Catalog.SlotOf(p.Piece) == _slots[tab])
            .GroupBy(p => p.Parsed!.Value.Item.Name))
        {
            sheet.Line(F("wardrobeui.try_line", T(item.Key)), [.. item.Select(p => new Choice(F("wardrobeui.try", T($"wardrobe.color.{p.Parsed!.Value.Color}")),
                Local: () => _trying[wardrobe.Catalog.SlotOf(p.Piece)!] = p.Piece))]);
            sheet.Line("", [.. item.Select(p =>
            {
                var colour = T($"wardrobe.color.{p.Parsed!.Value.Color}");
                if (worn.Values.Contains(p.Piece)) return new Choice(F("businessui.selected", colour), Enabled: false);
                if (owned.Contains(p.Piece)) return new Choice(F("menu.shop.wear", colour), new WearPieceCommand(Me, p.Piece));
                var price = wardrobe.Price(p.Piece, Shop);
                return new Choice(F("wardrobeui.priced", colour, price), new BuyClothesCommand(Me, Shop, [p.Piece]), wallet.Balance(Me) >= price);
            })]);
        }
        return sheet;
    }

    // whole looks for this character: what is owned already is not paid again
    private void Sets(Sheet sheet)
    {
        var hero = wardrobe.HeroOf(Me).Id();
        var owned = wardrobe.Owned(Me);
        foreach (var set in wardrobe.Catalog.Data.Sets)
        {
            if (set.Story || set.Price is null || set.Character is not null && set.Character != hero) continue;
            var have = set.Pieces.All(owned.Contains);
            var price = have ? 0 : wardrobe.SetPrice(Me, set);
            sheet.Line(F("wardrobeui.set", T(set.Name), T(set.Description)),
                new Choice(T("wardrobeui.try_set"), Local: () =>
                {
                    _trying.Clear();
                    foreach (var piece in set.Pieces) _trying[wardrobe.Catalog.SlotOf(piece)!] = piece;
                }),
                have ? new Choice(T("wardrobeui.wear"), new WearSetCommand(Me, set.Id))
                    : new Choice(F("wardrobeui.priced", T("wardrobeui.buy_set"), price), new BuySetCommand(Me, set.Id), wallet.Balance(Me) >= price));
        }
    }
}
