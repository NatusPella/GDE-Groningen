using System.Globalization;
using Gde.Business;
using Gde.Core;

namespace Gde.Game.Business;

/// <summary>
/// The own businesses: buildings, snack bar chain, snack wagon and loan. The host sets Building (the building
/// the player stands at) and Bar (the counter the player stands at); both must be registered with AddBuilding/AddBar.
/// </summary>
public sealed class BusinessPages(BusinessModule business, IWallet wallet, Func<TextKey, string> texts) : Pages(texts)
{
    public long? Building { get; set; }
    public string? Bar { get; set; }
    /// <summary>Opens the baking round over the screen.</summary>
    public Action? Bake { get; set; }
    /// <summary>The players in the game by name, for the standing of the wagons.</summary>
    public Func<IEnumerable<(PlayerId Id, string Name)>>? Rivals { get; set; }

    // whose wagon took in most yesterday (game/js/snackhandel.js)
    private void Contest(Sheet sheet)
    {
        var standing = (Rivals?.Invoke() ?? [])
            .Select(p => (p.Name, Takings: business.Wagons.Of(p.Id)?.Yesterday.Sum(d => d.Revenue) ?? 0))
            .Where(p => p.Takings > 0).OrderByDescending(p => p.Takings).ToList();
        if (standing.Count < 2) return;
        sheet.Heading(T("business.contest"));
        for (var i = 0; i < standing.Count; i++) sheet.Line(F("business.contest.line", i + 1, standing[i].Name, standing[i].Takings));
    }
    /// <summary>Is this story step behind the player? The wagon grows with the story.</summary>
    public Func<PlayerId, string, bool>? StepDone { get; set; }

    // the story moments of the wagon (game/js/storymilestones.js, snackstory.js)
    private static readonly (string Flag, string Step)[] Milestones =
        [("idee", "M00"), ("menu", "M08"), ("stek", "M13"), ("team", "M20"), ("naam", "M22"), ("standplaats", "M26"), ("gerda", "F4"), ("keten", "M30")];

    private void StoryOfTheWagon(Sheet sheet)
    {
        if (StepDone is null) return;
        var reached = Array.FindLastIndex(Milestones, m => StepDone(Me, m.Step));
        if (reached >= 0) sheet.Line(T($"business.story.{Milestones[reached].Flag}"));
        if (reached >= 0 && reached + 1 < Milestones.Length) sheet.Line(F("business.story.next", T($"business.story.{Milestones[reached + 1].Flag}")));
    }

    /// <summary>The name of another player who owns a building, or null.</summary>
    public Func<long, string?>? OtherOwner { get; set; }

    public override string Icon => "briefcase";
    public override string Title => T("businessui.title");

    public override IReadOnlyList<string> Tabs =>
        [T("businessui.tab.buildings"), T("businessui.tab.bars"), T("businessui.tab.wagon"), T("businessui.tab.loan")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        switch (tab)
        {
            case 0: Buildings(sheet); break;
            case 1: Bars(sheet); break;
            case 2:
                StoryOfTheWagon(sheet);
                Wagon(sheet);
                if (business.Wagons.Of(Me) is { Bake: var baked } && Bake is not null)
                    sheet.Line(F("business.bake", Math.Round(baked * 100)), new Choice(T("business.bake.start"), Local: Bake));
                Contest(sheet);
                break;
            default: Loan(sheet); break;
        }
        return sheet;
    }

    private bool Can(long price) => wallet.Balance(Me) >= price;
    private Choice Pay(string key, long price, ICommand command) => new(F(key, price), command, Can(price));

    // your name and the last day of all your businesses: on top of the buildings, and with the loan (the money)
    private void State(Sheet sheet)
    {
        sheet.Line(F("businessui.balance", wallet.Balance(Me)));
        sheet.Line(F("businessui.reputation", T(business.Reputation.Tier(Me)), Math.Round(business.Reputation.Score(Me))));
        sheet.Heading(T("businessui.report"));
        if (business.Daily.LastReport(Me) is not { } r)
        {
            sheet.Line(T("businessui.report.none"));
            return;
        }
        sheet.Line(F("businessui.report.day", r.Day, r.Net));
        sheet.Line(F("businessui.report.parts", r.Premises, r.Herds, r.Fleet, r.OwnWagon));
        sheet.Line(F("businessui.report.costs", r.Fees, r.Interest));
    }

    /// <summary>Only the shops (true), only the rest (false) or every building (null).</summary>
    public bool? Shops { get; set; }

    private void Buildings(Sheet sheet)
    {
        State(sheet);
        sheet.Heading(T("businessui.tab.buildings"));
        var premises = business.Premises;
        if (Building is { } there && OtherOwner?.Invoke(there) is { } owner) sheet.Line(F("businessui.building.theirs", owner));
        else if (Building is { } here && premises.Find(Me, here) is null && premises.PriceFor(Me, here) is var price and > 0)
            sheet.Line(T("businessui.building.here"), Pay("businessui.buy", price, new BuyBuildingCommand(Me, here)));
        var owned = premises.Owned(Me).Where(p => Shops is not { } shops || p.Class == PremisesClass.Shop == shops).ToList();
        if (owned.Count == 0) sheet.Line(T("businessui.building.none"));
        // the one you stand in comes first, to manage it from inside
        foreach (var p in owned.OrderBy(o => o.Id == Building ? 0 : 1))
        {
            var type = business.Catalog.Premises.Types.FirstOrDefault(t => t.Id == p.Type);
            var name = type is null ? T($"business.kind.{p.Type}") : T(type.Name);
            sheet.Heading(F(p.Id == Building ? "businessui.building.inside" : "businessui.building.name", name, p.Town));
            sheet.Meter(p.Condition / 100, F("businessui.building.state", Math.Round(p.M2)));
            foreach (var day in premises.LastDay(Me))
                if (day.Building == p.Id) sheet.Line(F("businessui.building.day", day.Net, T(day.Reason)));
            var renovation = premises.RenovationCost(p);
            sheet.Line("",
                new Choice(F("businessui.renovate", renovation), new RenovateBuildingCommand(Me, p.Id), renovation > 0 && Can(renovation)),
                new Choice(F("businessui.sell", premises.SellValue(p)), new SellBuildingCommand(Me, p.Id)));
            if (p.Class == PremisesClass.Shop) Shop(sheet, p);
        }
    }

    private void Shop(Sheet sheet, Premises p)
    {
        Knob(sheet, T("businessui.shop.price"), p.Id, ShopKnob.Price, p.Price, 0.05, 0.6, 1.6);
        Knob(sheet, T("businessui.shop.stock"), p.Id, ShopKnob.Stock, p.Stock, 0.1, 0, 1.5);
        Knob(sheet, F("businessui.shop.hours", p.Hours), p.Id, ShopKnob.Hours, p.Hours, 1, 0, 16);
        foreach (var s in p.Staff)
            sheet.Line(F("businessui.staff.member", StaffName(s), s.Skill, business.Premises.Wage(s.Skill, p.Hours)),
                new Choice(T("businessui.staff.fire"), new FireStaffCommand(Me, p.Id, s.Id)));
        var full = p.Staff.Count >= business.Catalog.Staff.Max;
        foreach (var c in business.Premises.Candidates(Me, p.Id))
            if (p.Staff.All(s => s.Id != c.Id))
                sheet.Line(F("businessui.staff.applicant", StaffName(c), c.Skill, business.Premises.Wage(c.Skill, p.Hours)),
                    new Choice(T("businessui.staff.hire"), new HireStaffCommand(Me, p.Id, c.Id), !full));
    }

    // somebody from a side story is named by a text key
    private string StaffName(StaffMember member) =>
        member.Id.StartsWith(PremisesSystem.AcquaintedId, StringComparison.Ordinal) ? T(member.Name) : member.Name;

    private void Knob(Sheet sheet, string text, long building, ShopKnob knob, double value, double step, double min, double max) =>
        sheet.Meter((value - min) / (max - min), text,
            new Choice(T("businessui.less"), new SetShopKnobCommand(Me, building, knob, value - step), value > min + 1e-9),
            new Choice(T("businessui.more"), new SetShopKnobCommand(Me, building, knob, value + step), value < max - 1e-9));

    private void Bars(Sheet sheet)
    {
        var chain = business.Chain;
        var rules = business.Catalog.Chain;
        sheet.Line(F("businessui.bar.income", T(rules.Name), chain.IncomePerMinute(Me).ToString("0", CultureInfo.InvariantCulture)));
        var owned = chain.Owned(Me);
        if (Bar is { } here && chain.Find(Me, here) is null)
            sheet.Line(T("businessui.bar.here"),
                new Choice(F("businessui.buy", chain.NextPrice(Me)), new BuySnackBarCommand(Me, here), Can(chain.NextPrice(Me)) && owned.Count < rules.MaxOutlets));
        if (owned.Count == 0) sheet.Line(T("businessui.bar.none"));
        for (var i = 0; i < owned.Count; i++)
        {
            var bar = owned[i];
            var atCounter = bar.Id == Bar;
            sheet.Heading(F("businessui.bar.name", i + 1, T(rules.Levels[bar.Level])));
            sheet.Line(F(atCounter ? "businessui.bar.till" : "businessui.bar.till_away", (long)bar.Till));
            var max = bar.Level >= rules.MaxLevel;
            var upgrade = chain.UpgradeCost(bar.Level);
            sheet.Line("",
                new Choice(T("businessui.bar.collect"), new CollectTillCommand(Me, bar.Id), atCounter && bar.Till >= 1),
                new Choice(max ? T("businessui.max") : F("businessui.upgrade", upgrade), new UpgradeSnackBarCommand(Me, bar.Id), atCounter && !max && Can(upgrade)),
                new Choice(T("businessui.bar.sell"), new SellSnackBarCommand(Me, bar.Id)));
        }
    }

    private void Wagon(Sheet sheet)
    {
        var wagons = business.Wagons;
        var rules = business.Catalog.Wagon;
        var mine = wagons.Of(Me);
        if (mine?.Own is null)
            sheet.Line(T("businessui.wagon.none"), Pay("businessui.buy", rules.Price, new BuyWagonCommand(Me)));
        else
        {
            Own(sheet, mine, mine.Own);
            Career(sheet, mine);
        }

        sheet.Heading(T("businessui.wagon.spots"));
        foreach (var spot in rules.Spots)
        {
            var held = mine is not null && mine.Spots.TryGetValue(spot.Id, out var permit) && permit.Until >= mine.Day;
            var choices = new List<Choice>();
            if (!held && wagons.RivalHolds(Me, spot.Id)) choices.Add(Pay("businessui.wagon.takeover", wagons.TakeoverPrice(spot.Id), new BidForSpotCommand(Me, spot.Id)));
            else if (!held) choices.Add(Pay("businessui.wagon.permit", wagons.PermitPrice(Me, spot.Id), new BuyPermitCommand(Me, spot.Id)));
            else
            {
                var taken = mine!.Own?.Spot == spot.Id || mine.FleetWagons.Any(w => w.Spot == spot.Id);
                if (mine.Own is not null) choices.Add(new Choice(T("businessui.wagon.drive"), new PlaceWagonCommand(Me, 0, spot.Id), mine.Own.Spot != spot.Id && !taken));
                var free = !taken && mine.FleetWagons.Count < rules.MaxFleet && Can(wagons.FleetPrice(Me));
                choices.Add(new Choice(F("businessui.fleet.buy_wage", wagons.FleetPrice(Me)), new BuyFleetWagonCommand(Me, spot.Id, false), free));
                choices.Add(new Choice(T("businessui.fleet.buy_share"), new BuyFleetWagonCommand(Me, spot.Id, true), free));
                foreach (var w in mine.FleetWagons)
                    if (w.Spot != spot.Id)
                        choices.Add(new Choice(F("businessui.fleet.move", w.Id, rules.MoveFee), new PlaceWagonCommand(Me, w.Id, spot.Id), !taken && Can(rules.MoveFee)));
            }
            var text = held ? F("businessui.wagon.held", T(spot.Name), mine!.Spots[spot.Id].Until - mine.Day + 1) : T(spot.Name);
            sheet.Line(text, [.. choices]);
        }

        if (mine is null) return;
        Rival(sheet, mine);
        sheet.Heading(T("businessui.goodwill.title"));
        sheet.Line(F("businessui.goodwill.state", Math.Round(mine.Satisfaction), Math.Round(mine.Goodwill)));
        foreach (var spot in rules.Spots)
            if (mine.Spots.ContainsKey(spot.Id))
                sheet.Line(F("businessui.goodwill.spot", T(spot.Name), Math.Round(mine.LoyalAt(spot.Id))),
                    [.. SnackWagonSystem.Help.Select(h => Pay("businessui.goodwill." + h.Id, h.Cost, new HelpNeighbourhoodCommand(Me, spot.Id, h.Id)))]);
        foreach (var w in mine.FleetWagons)
        {
            sheet.Heading(F("businessui.fleet.name", w.Id, w.Employee!.Name, T(rules.Tiers[w.Tier].Name)));
            sheet.Line(SpotName(w.Spot));
            sheet.Line(T(w.OnShare ? "businessui.fleet.on_share" : "businessui.fleet.on_wage"),
                new Choice(T(w.OnShare ? "businessui.fleet.to_wage" : "businessui.fleet.to_share"), new SetFleetPayCommand(Me, w.Id, !w.OnShare)),
                Enlarge(w),
                new Choice(T("businessui.fleet.sell"), new SellFleetWagonCommand(Me, w.Id)));
        }
        if (mine.Yesterday.Count == 0) return;
        sheet.Heading(T("businessui.wagon.yesterday"));
        foreach (var d in mine.Yesterday)
            sheet.Line(F("businessui.wagon.day", SpotName(d.Spot), d.Sold, d.Demand, d.Net));
    }

    // Jelle's tricks and what you can do about them
    private void Rival(Sheet sheet, SnackBusiness mine)
    {
        var wagons = business.Wagons;
        sheet.Heading(T("businessui.rival.title"));
        sheet.Line(F("businessui.rival.state", wagons.RivalCount(Me), mine.RivalPremises, Math.Round(mine.RivalRep), mine.DisputesWon,
            mine.DisputesWon + mine.DisputesLost));
        var allies = wagons.Allies(Me);
        sheet.Line(allies.Count == 0 ? T("businessui.rival.noallies")
            : F("businessui.rival.allies", string.Join(", ", allies.Select(a => T("businessui.rival.ally." + a)))));
        if (mine.War is { } war && war.Until >= mine.Day) sheet.Line(F("businessui.rival.war", war.Until - mine.Day + 1));
        if (mine.Move is not { } move) return;
        sheet.Line(T(SnackWagonSystem.QuoteOf(move).Id));
        sheet.Line(F("businessui.rival.days", Math.Max(0, move.Deadline - mine.Day) + 1),
            [.. SnackWagonSystem.ChoicesOf(move.Kind).Select(c => new Choice(
                move.Kind == "bod" && c.Id == "verkoop" ? F("businessui.rival.bidprice", move.Price)
                    : c.Cost > 0 ? F("businessui.rival.cost", T("businessui.rival." + c.Id), c.Cost) : T("businessui.rival." + c.Id),
                new AnswerRivalCommand(Me, c.Id), (c.Cost == 0 || Can(c.Cost)) && (c.Id != "bondgenoten" || allies.Count > 0)))]);
    }

    private void Career(Sheet sheet, SnackBusiness mine)
    {
        sheet.Line(F("businessui.wagon.rank", mine.Rank, T($"business.snack.rank.{mine.Rank}")));
        if (mine.Rank < SnackWagonSystem.MaxRank) sheet.Line(F("businessui.wagon.next_rank", T($"business.snack.rank.{mine.Rank + 1}.goal")));
        sheet.Heading(T("businessui.catering"));
        var any = false;
        foreach (var o in mine.Parties)
        {
            any = true;
            sheet.Line(F("businessui.catering.order", T($"business.catering.{o.Feast}"), o.Kg, T($"economy.crop.{o.Good}"), o.Until - mine.Day, o.Pay),
                new Choice(T("businessui.catering.deliver"), new DeliverCateringCommand(Me, o.Id), mine.Goods.GetValueOrDefault(o.Good) >= o.Kg));
        }
        foreach (var o in business.Wagons.OpenCatering(Me))
        {
            any = true;
            sheet.Line(F("businessui.catering.offer", T($"business.catering.{o.Feast}"), o.Kg, T($"economy.crop.{o.Good}"), o.Days, o.Pay),
                new Choice(T("businessui.catering.accept"), new AcceptCateringCommand(Me, o.Id), mine.Parties.Count < business.Catalog.Catering.MaxActive));
        }
        if (!any) sheet.Line(T("businessui.catering.none"));
    }

    private string SpotName(string? spot) =>
        business.Catalog.Wagon.Spots.FirstOrDefault(s => s.Id == spot) is { } def ? T(def.Name) : T("businessui.wagon.parked");

    private Choice Enlarge(Wagon w)
    {
        var tiers = business.Catalog.Wagon.Tiers;
        if (w.Tier + 1 >= tiers.Length) return new Choice(T("businessui.max"), Enabled: false);
        return Pay("businessui.wagon.enlarge", tiers[w.Tier + 1].Price, new EnlargeWagonCommand(Me, w.Id));
    }

    private void Own(Sheet sheet, SnackBusiness mine, Wagon own)
    {
        var rules = business.Catalog.Wagon;
        sheet.Heading(F("businessui.wagon.own", T(rules.Tiers[own.Tier].Name)));
        sheet.Line(SpotName(own.Spot),
            new Choice(T("businessui.wagon.park"), new PlaceWagonCommand(Me, 0, null), own.Spot is not null), Enlarge(own));
        sheet.Line(F("businessui.wagon.stock", mine.StockDays, rules.StockMax),
            new Choice(F("businessui.wagon.restock", rules.RestockFee), new RestockWagonCommand(Me), mine.StockDays < rules.StockMax && Can(rules.RestockFee)));
        sheet.Line(F("businessui.wagon.hours", mine.From, (mine.From + mine.Hours) % 24),
            new Choice(T("businessui.wagon.earlier"), new SetWagonHoursCommand(Me, (mine.From + 23) % 24, mine.Hours)),
            new Choice(T("businessui.wagon.later"), new SetWagonHoursCommand(Me, (mine.From + 1) % 24, mine.Hours)),
            new Choice(T("businessui.wagon.shorter"), new SetWagonHoursCommand(Me, mine.From, mine.Hours - 1), mine.Hours > 4),
            new Choice(T("businessui.wagon.longer"), new SetWagonHoursCommand(Me, mine.From, mine.Hours + 1), mine.Hours < 14));
        sheet.Meter((mine.PriceLevel - 0.7) / 0.7, T("businessui.shop.price"),
            new Choice(T("businessui.less"), new SetWagonPriceCommand(Me, mine.PriceLevel - 0.05), mine.PriceLevel > 0.7 + 1e-9),
            new Choice(T("businessui.more"), new SetWagonPriceCommand(Me, mine.PriceLevel + 0.05), mine.PriceLevel < 1.4 - 1e-9));
        foreach (var (good, kg) in mine.Goods) sheet.Line(F("businessui.wagon.goods", T($"economy.crop.{good}"), Math.Round(kg)));

        sheet.Line(F("businessui.wagon.menu", mine.Offered.Count, rules.Tiers[own.Tier].Slots),
            [.. rules.Items.Select(item =>
            {
                var on = mine.Offered.Contains(item.Id);
                var allowed = on ? mine.Offered.Count > 1
                    : business.Wagons.Unlocked(Me, item.Id) && mine.Offered.Count < rules.Tiers[own.Tier].Slots;
                return new Choice(on ? F("businessui.selected", T(item.Name)) : T(item.Name), new ToggleMenuItemCommand(Me, item.Id), allowed);
            })]);
        foreach (var u in rules.Upgrades)
        {
            var has = mine.Bought.Contains(u.Id);
            sheet.Line(F("businessui.wagon.upgrade", T(u.Name), T(u.Desc)), has
                ? new Choice(T("businessui.owned"), Enabled: false)
                : Pay("businessui.buy", u.Price, new BuyWagonUpgradeCommand(Me, u.Id)));
        }
    }

    private void Loan(Sheet sheet)
    {
        State(sheet);
        var loans = business.Loans;
        var rules = business.Catalog.Rules.Loan;
        var debt = loans.Debt(Me);
        sheet.Heading(T(loans.Lender));
        sheet.Line(F("businessui.loan.debt", debt, loans.Room(Me), (rules.RatePerDay * 100).ToString("0.##", Gde.Core.DutchCulture.Culture)));
        sheet.Line(T("businessui.loan.borrow"),
            [.. new long[] { rules.Min, rules.Max / 4, rules.Max / 2 }.Distinct().Select(a =>
                new Choice(F("businessui.amount", a), new BorrowCommand(Me, a), a <= loans.Room(Me)))]);
        if (debt <= 0) return;
        var all = Math.Min(debt, wallet.Balance(Me));
        sheet.Line(T("businessui.loan.repay"),
            [.. new long[] { Math.Min(rules.Min, all), all }.Where(a => a > 0).Distinct().Select(a =>
                new Choice(F("businessui.amount", a), new RepayCommand(Me, a)))]);
    }
}
