using Gde.Core;
using Gde.Economy;
using Gde.Game.Characters;
using Gde.Wardrobe;

namespace Gde.Game.Wardrobe;

/// <summary>
/// A clothes shop: try on as much as you like, pay once. Walking out without paying leaves everything as it was,
/// because trying is only on the own screen.
/// </summary>
public sealed class ClothesShopPages(WardrobeSystem wardrobe, IWallet wallet, Func<long> tick, Func<TextKey, string> texts) : FigurePages(wardrobe, texts)
{
    /// <summary>"kleding", or "kleding:Wijk" so the shop sells in the style of the neighbourhood it stands in.</summary>
    public string Shop { get; set; } = "kleding";

    /// <summary>The story waits for black clothes of one's own (storyshop.js): the shop says so and puts the set first.</summary>
    public Func<bool> StoryWantsBlack { get; init; } = static () => false;

    // pieces tried on, per slot; nothing is bought by trying
    private readonly Dictionary<string, string> _trying = [];
    // set when a whole set was tried on: it is then sold as one, for the pieces still missing
    private SetDef? _set;

    public override string Icon => "t-shirt";
    public override string Title => T("economy.shop.kleding.name");
    public override long? Money => wallet.Balance(Me);

    public override IReadOnlyList<Place> Places
    {
        get
        {
            var sold = Wardrobe.Stock(Shop).Select(p => PlaceOf(Catalog.SlotOf(p)!)).ToHashSet();
            return [.. new[] { "hat", "glasses", "top", "outer", "bottom", "shoes", "back", "extra" }.Where(sold.Contains).Append("sets").Select(PlaceFor)];
        }
    }

    public override void Opened()
    {
        _trying.Clear();
        _set = null;
    }

    public override string Stamp() => base.Stamp() + $"|{string.Join(';', _trying.Values)}|{Left}|{StoryWantsBlack()}|{Cut}";

    private int Left => (int)Math.Ceiling(Wardrobe.UndoSecondsLeft(Me, tick()));

    public override PersonStyle Figure() => With(_trying.Values);

    public override ICommand Closing() => new CloseShopCommand(Me);

    private void Try(string piece)
    {
        _set = null;
        _trying[Catalog.SlotOf(piece)!] = piece;
    }

    public override Rack Rack(string place)
    {
        var owned = Wardrobe.Owned(Me);
        var worn = Wardrobe.OwnOutfit(Me);
        var cards = new List<Card>();
        var swatches = new List<Swatch>();
        if (place == "sets") Sets(cards, owned);
        else
        {
            var stock = Wardrobe.Stock(Shop).Where(p => PlaceOf(Catalog.SlotOf(p)!) == place && InCut(p));
            foreach (var kind in stock.GroupBy(p => Catalog.Parse(p)!.Value.Item))
            {
                var tried = kind.FirstOrDefault(p => _trying.ContainsValue(p));
                var piece = tried ?? kind.FirstOrDefault(p => worn.Values.Contains(p)) ?? kind.First();
                cards.Add(new Card("item:" + kind.Key.Id, T(kind.Key.Name), With([piece]), CropOf(kind.Key.Slot), tried is not null,
                    () => Try(piece), owned.Contains(piece) ? 0 : Wardrobe.Price(piece, Shop), kind.Any(owned.Contains)));
                if (tried is null) continue;
                swatches.AddRange(kind.Select(p =>
                {
                    var colour = Catalog.Parse(p)!.Value.Color;
                    return new Swatch(ColourName(colour), ColourOf(colour), p == tried, () => Try(p));
                }));
            }
        }

        var unpaid = _trying.Values.Where(p => !owned.Contains(p)).ToList();
        var price = unpaid.Count == 0 ? 0 : _set is { } whole ? Wardrobe.SetPrice(Me, whole) : unpaid.Sum(p => (long)Wardrobe.Price(p, Shop));
        var money = wallet.Balance(Me);
        var deeds = new List<Deed>();
        if (Left > 0) deeds.Add(new Deed(F("wardrobeui.undo_short", Left), "arrow-counter-clockwise", () => Send?.Invoke(new UndoPurchaseCommand(Me))));
        if (_trying.Count > 0) deeds.Add(new Deed(T("wardrobeui.own_clothes"), "x", Opened));
        if (unpaid.Count > 0) deeds.Add(new Deed(F("wardrobeui.buy", price), "coins", () => Pay(unpaid), true, money >= price));
        else if (_trying.Values.Any(p => !worn.Values.Contains(p))) deeds.Add(new Deed(T("wardrobeui.wear"), "check", () => Pay(unpaid), true));

        var bons = unpaid.Select(p => new Bon(T(Catalog.Parse(p)!.Value.Item.Name), With([p]), CropOf(Catalog.SlotOf(p)!), Wardrobe.Price(p, Shop), () =>
        {
            _set = null;
            _trying.Remove(Catalog.SlotOf(p)!);
        })).ToList();
        var note = unpaid.Count > 0 && money < price ? F("wardrobeui.save_up", price - money)
            : _trying.Count > 0 ? ""
            : StoryWantsBlack() ? T("wardrobeui.story_black")
            : cards.Count == 0 ? T("wardrobeui.rack.none_here")
            : $"{T("wardrobeui.try_freely")} {Styles()}";
        return new Rack(cards, swatches, deeds, bons, note) { Filters = place == "sets" ? [] : Cuts() };
    }

    // what this shop mostly sells, and what is cheaper today
    private string Styles()
    {
        var profiles = Wardrobe.ShopStyles(Shop);
        var names = profiles.Select(p => T($"wardrobe.profile.{p}").ToLowerInvariant()).ToList();
        var line = names.Count > 1 ? F("wardrobeui.shop.styles", names[0], names[1]) : F("wardrobeui.shop.style", names[0]);
        return Wardrobe.SaleToday(Shop) is { } sale
            ? $"{line} {F("wardrobeui.shop.sale", T($"wardrobe.profile.{sale}").ToLowerInvariant(), (int)Math.Round(Catalog.Rules.SaleDiscount * 100))}"
            : line;
    }

    // pays for what is not yet owned and puts on all that was tried
    private void Pay(List<string> unpaid)
    {
        var mine = _trying.Values.Where(p => !unpaid.Contains(p)).ToList();
        if (_set is { } set && unpaid.Count > 0) Send?.Invoke(new BuySetCommand(Me, set.Id));
        else
        {
            if (unpaid.Count > 0) Send?.Invoke(new BuyClothesCommand(Me, Shop, unpaid));
            foreach (var piece in mine) Send?.Invoke(new WearPieceCommand(Me, piece));
        }
        Opened();
    }

    // whole looks for this character: what is owned already is not paid again
    private void Sets(List<Card> cards, IReadOnlyCollection<string> owned)
    {
        var hero = Wardrobe.HeroOf(Me).Id();
        var wanted = StoryWantsBlack();
        foreach (var set in Catalog.Data.Sets.OrderByDescending(s => wanted && s.Key == "incognito"))
        {
            if (set.Story || set.Price is null || set.Character is not null && set.Character != hero) continue;
            var have = set.Pieces.All(owned.Contains);
            var name = wanted && set.Key == "incognito" ? F("wardrobeui.story_needed", T(set.Name)) : T(set.Name);
            cards.Add(new Card("set:" + set.Id, name, With(set.Pieces), Crop.Full, _set == set, () =>
            {
                _trying.Clear();
                foreach (var piece in set.Pieces) _trying[Catalog.SlotOf(piece)!] = piece;
                _set = set;
            }, have ? 0 : Wardrobe.SetPrice(Me, set), have));
        }
    }
}
