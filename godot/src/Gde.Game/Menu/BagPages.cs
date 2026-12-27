using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;
using Gde.Wardrobe;

namespace Gde.Game.Menu;

/// <summary>Spullen, Bij je: money, weapons, food to eat now, what is worn and the vehicles (spullen.js).</summary>
public sealed class BagPages(EconomyCatalog catalog, ShopSystem shop, GarageSystem garage, IWallet wallet, WardrobeSystem wardrobe, Func<TextKey, string> texts)
    : Pages(texts)
{
    public override string Icon => "backpack";
    public override string Title => T("ui.part.bij_je");

    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Heading(F("menu.bag.money", wallet.Balance(Me)));

        sheet.Heading(T("menu.bag.weapons"));
        var any = false;
        foreach (var item in catalog.Items.Values)
        {
            if (item.Kind != "weapon" || !shop.HasWeapon(Me, item.Id)) continue;
            any = true;
            sheet.Line(item.Melee ? T(item.Name) : F("menu.bag.weapon", T(item.Name), shop.Ammo(Me, item.Id)),
                new Choice(T("menu.bag.hold"), new SelectWeaponCommand(Me, item.Id)));
        }
        if (!any) sheet.Line(T("menu.bag.none"));

        sheet.Heading(T("menu.bag.food"));
        any = false;
        foreach (var item in catalog.Items.Values)
        {
            if (item.Kind != "food" || shop.Food(Me, item.Id) is not (> 0 and var count)) continue;
            any = true;
            sheet.Line(F("menu.bag.count", T(item.Name), count), new Choice(T("menu.bag.eat"), new EatCommand(Me, item.Id)));
        }
        if (!any) sheet.Line(T("menu.bag.none"));

        sheet.Heading(T("menu.bag.worn"));
        var worn = wardrobe.OwnOutfit(Me);
        foreach (var slot in wardrobe.Catalog.Data.Slots)
            if (worn.GetValueOrDefault(slot) is { } piece && wardrobe.Catalog.Parse(piece) is { } p)
                sheet.Line(F("wardrobeui.slot", T($"wardrobe.slot.{slot}.name"), F("wardrobeui.piece", T(p.Item.Name), T($"wardrobe.color.{p.Color}"))));

        sheet.Heading(T("menu.bag.vehicles"));
        any = false;
        foreach (var def in catalog.Vehicles.Values)
        {
            if (garage.Find(Me, def.Id) is null) continue;
            any = true;
            sheet.Line(T(def.Name));
        }
        if (!any) sheet.Line(T("menu.transport.none"));
        return sheet;
    }
}
