using Gde.Core;
using Gde.Game.Business;
using Gde.Wardrobe;

namespace Gde.Game.Wardrobe;

/// <summary>A clothes shop: one tab per kind of garment, a button per colour. Closing it makes the purchase final.</summary>
public sealed class ClothesShopPages(WardrobeSystem wardrobe, IWallet wallet, Func<long> tick, Func<TextKey, string> texts) : Pages(texts)
{
    private const string Shop = "kleding";
    private string[] _slots = [];

    public override string Title => T("economy.shop.kleding.name");

    public override IReadOnlyList<string> Tabs => [.. _slots.Select(s => T($"wardrobe.slot.{s}.name"))];

    public override void Opened()
    {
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
        if (tab >= _slots.Length) return sheet;

        var owned = wardrobe.Owned(Me);
        var worn = wardrobe.OwnOutfit(Me);
        foreach (var item in wardrobe.Stock(Shop)
            .Select(piece => (Piece: piece, Parsed: wardrobe.Catalog.Parse(piece)))
            .Where(p => p.Parsed is not null && wardrobe.Catalog.SlotOf(p.Piece) == _slots[tab])
            .GroupBy(p => p.Parsed!.Value.Item.Name))
        {
            sheet.Line(T(item.Key), [.. item.Select(p =>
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
}
