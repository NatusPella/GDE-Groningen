using Gde.Core;
using Gde.Game.Business;
using Gde.Game.Characters;
using Gde.Wardrobe;

namespace Gde.Game.Wardrobe;

/// <summary>
/// The barber: pick a style and a colour, then pay. Open it at a barber's chair; closing it makes the purchase final.
/// </summary>
public sealed class BarberPages(WardrobeSystem wardrobe, IWallet wallet, Func<long> tick, Func<TextKey, string> texts) : Pages(texts), IFigurePages
{
    private string? _style, _color;

    public override string Icon => "t-shirt";
    public override string Title => T("wardrobeui.barber.title");

    public override IReadOnlyList<string> Tabs => [];

    public override void Opened() => _style = _color = null;

    // the figure wears what is picked, before it is paid for
    public PersonStyle Figure()
    {
        var worn = new Dictionary<string, string>(wardrobe.EffectiveWorn(Me), StringComparer.Ordinal);
        var now = wardrobe.OwnOutfit(Me)[ClothingRules.Hair].Split('.');
        worn[ClothingRules.Hair] = $"{_style ?? now[0]}.{_color ?? now[1]}";
        worn.Remove("hat");
        return PersonStyle.From(wardrobe.Catalog, wardrobe.HeroOf(Me), worn, wardrobe.AppearanceOf(Me));
    }

    public override ICommand Closing() => new CloseShopCommand(Me);

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var catalog = wardrobe.Catalog;
        var now = wardrobe.OwnOutfit(Me)[ClothingRules.Hair].Split('.');
        var style = _style ?? now[0];
        var color = _color ?? now[1];

        sheet.Line(T("wardrobeui.hair.style"), [.. catalog.Appearance.HairStyles.Select(s =>
            new Choice(s == style ? F("businessui.selected", T($"wardrobe.hair.style.{s}")) : F("wardrobeui.priced", T($"wardrobe.hair.style.{s}"),
                s == now[0] ? 0 : catalog.HairStylePrice(s)), Local: () => _style = s))]);
        sheet.Line(T("wardrobeui.hair.color"), [.. catalog.Appearance.HairColors.Select(c =>
            new Choice(c.Id == color ? F("businessui.selected", T(c.Name)) : F("wardrobeui.priced", T(c.Name), c.Id == now[1] ? 0 : c.Price),
                Local: () => _color = c.Id))]);

        var price = (style != now[0] ? catalog.HairStylePrice(style) : 0) + (color != now[1] ? catalog.HairColor(color)!.Price : 0);
        var changed = style != now[0] || color != now[1];
        var bald = style == "bald" && color != now[1];
        sheet.Line(bald ? T("wardrobe.no.bald") : F("wardrobeui.barber.balance", wallet.Balance(Me)),
            new Choice(F("wardrobeui.barber.cut", price), new CutHairCommand(Me, style, color), changed && !bald && wallet.Balance(Me) >= price));
        var left = (int)Math.Ceiling(wardrobe.UndoSecondsLeft(Me, tick()));
        if (left > 0) sheet.Line(F("wardrobeui.barber.undo_left", left), new Choice(T("wardrobeui.barber.undo"), new UndoPurchaseCommand(Me), Local: () => _style = _color = null));
        return sheet;
    }
}
