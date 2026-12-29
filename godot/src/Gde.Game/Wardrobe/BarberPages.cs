using Gde.Core;
using Gde.Economy;
using Gde.Game.Characters;
using Gde.Wardrobe;

namespace Gde.Game.Wardrobe;

/// <summary>
/// The barber: pick a style and a colour, then pay. Open it at a barber's chair; nothing is cut before "Knippen".
/// </summary>
public sealed class BarberPages(WardrobeSystem wardrobe, IWallet wallet, Func<long> tick, Func<TextKey, string> texts) : FigurePages(wardrobe, texts)
{
    private string? _style, _color;

    public override string Icon => "scissors";
    public override string Title => T("wardrobeui.barber.title");
    public override long? Money => wallet.Balance(Me);
    public override IReadOnlyList<Place> Places => [PlaceFor("hair")];

    public override void Opened() => _style = _color = null;

    public override string Stamp() => base.Stamp() + $"|{_style}|{_color}|{Left}";

    private int Left => (int)Math.Ceiling(Wardrobe.UndoSecondsLeft(Me, tick()));

    private string[] Now => Wardrobe.OwnOutfit(Me)[ClothingRules.Hair].Split('.');

    // the figure wears what is picked, before it is paid for
    public override PersonStyle Figure() => Trying(_style ?? Now[0], _color ?? Now[1]);

    private PersonStyle Trying(string style, string color)
    {
        var worn = new Dictionary<string, string>(Wardrobe.EffectiveWorn(Me), StringComparer.Ordinal) { [ClothingRules.Hair] = $"{style}.{color}" };
        worn.Remove("hat");
        return Styled(worn);
    }

    public override ICommand Closing() => new CloseShopCommand(Me);

    public override Rack Rack(string place)
    {
        var now = Now;
        var style = _style ?? now[0];
        var color = _color ?? now[1];
        var cards = Catalog.Appearance.HairStyles.Select(s => new Card("hair:" + s, T($"wardrobe.hair.style.{s}"), Trying(s, color), Crop.Head, s == style,
            () => _style = s, s == now[0] ? 0 : Catalog.HairStylePrice(s), s == now[0])).ToList();
        var swatches = Catalog.Appearance.HairColors.Select(c => new Swatch(
            c.Id == now[1] || c.Price == 0 ? T(c.Name) : F("wardrobeui.priced", T(c.Name), c.Price),
            new Godot.Color(((uint)(c.Hex ?? PersonStyle.NaturalHair) << 8) | 0xff), c.Id == color, () => _color = c.Id)).ToList();

        var price = (style != now[0] ? Catalog.HairStylePrice(style) : 0) + (color != now[1] ? Catalog.HairColor(color)!.Price : 0);
        var changed = style != now[0] || color != now[1];
        var bald = style == "bald" && color != now[1];
        var money = wallet.Balance(Me);
        var deeds = new List<Deed>();
        if (Left > 0)
            deeds.Add(new Deed(F("wardrobeui.undo_short", Left), "arrow-counter-clockwise", () =>
            {
                Send?.Invoke(new UndoPurchaseCommand(Me));
                _style = _color = null;
            }));
        if (changed && !bald)
            deeds.Add(new Deed(F("wardrobeui.barber.cut", price), "scissors", () =>
            {
                Send?.Invoke(new CutHairCommand(Me, style, color));
                _style = _color = null;
            }, true, money >= price));
        var note = bald ? T("wardrobe.no.bald") : changed && money < price ? F("wardrobeui.save_up", price - money) : "";
        return new Rack(cards, swatches, deeds, [], note);
    }
}
