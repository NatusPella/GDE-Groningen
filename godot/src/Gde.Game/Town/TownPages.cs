using System.Globalization;
using Gde.Business;
using Gde.Core;
using Gde.Game.Business;
using Gde.Town;

namespace Gde.Game.Town;

/// <summary>"Stad en land": what changed in the city, the news of the land, the regional market and what customers think.</summary>
public sealed class TownPages(GameSession session, Func<TextKey, string> texts, Func<string> district) : Pages(texts)
{
    private static readonly string[] Products = ["aardappelen", "bieten", "graan", "gras", "uien", "fruit"];

    public override string Title => T("town.title");
    public override string Icon => "info";
    public override IReadOnlyList<string> Tabs => [T("town.tab.city"), T("town.tab.land"), T("town.tab.market"), T("town.tab.shops"), T("town.tab.evening")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        switch (tab)
        {
            case 0: City(sheet); break;
            case 1: Land(sheet); break;
            case 2: Market(sheet); break;
            case 3: Shops(sheet); break;
            default: Evening(sheet); break;
        }
        return sheet;
    }

    private void Evening(Sheet sheet)
    {
        var evening = session.Evening;
        if (!evening.Anything)
        {
            sheet.Line(T("town.evening.none"));
            return;
        }
        var top = evening.Done.GroupBy(d => d.Name).OrderByDescending(g => g.Count()).Take(3).ToList();
        sheet.Line(F("town.evening.together", evening.Minutes, string.Join(", ", top.Select(g => NameOf(g.Key)))));
        foreach (var group in top) sheet.Line(F("town.evening.activity", NameOf(group.Key), group.Count()));
        var winner = evening.Done.Where(d => d.Winner.Length > 0).GroupBy(d => d.Winner).OrderByDescending(g => g.Count()).FirstOrDefault();
        if (winner is not null) sheet.Line(F("town.evening.winner", winner.Key, winner.Count()));
        if (evening.Agreed > 0) sheet.Line(F("town.evening.agreed", evening.Agreed));
        if (evening.Rejected > 0) sheet.Line(F("town.evening.rejected", evening.Rejected));
    }

    private string NameOf(string name) => name switch
    {
        "job" => T("town.evening.job"),
        "step" => T("town.evening.step"),
        "friendly" => T("together.evening.friendly"),
        _ => T("activities." + name["activity:".Length..] + ".title"),
    };

    private void City(Sheet sheet)
    {
        var any = false;
        foreach (var change in session.CityState.Changes)
        {
            if (session.CityState.Visible(Me, change.Id)) sheet.Line(T(change.Diary));
            else if (session.CityState.Announced(Me, change.Id)) sheet.Line(F("town.city.coming", T(change.Announce)));
            else continue;
            any = true;
        }
        if (!any) sheet.Line(T("town.city.none"));
    }

    private void Land(Sheet sheet)
    {
        if (session.Land.Scene(Me) is { } scene)
        {
            sheet.Line(T(scene.Text), [.. scene.Choices.Select(c => new Choice(T(c.Label), new AnswerNeighborCommand(Me, c.Id),
                session.Economy.Wallet.Balance(Me) >= c.Cost))]);
        }
        if (session.Land.Goodwill(Me) != 0) sheet.Line(F("town.land.goodwill", session.Land.Goodwill(Me)));
        var news = session.Land.News(Me);
        foreach (var line in news) sheet.Line(F("town.land.line", line.Day, Story(line.Key, line.District, line.Value)));
        if (news.Count == 0) sheet.Line(T("town.land.none"));
    }

    /// <summary>A line of news with its district or amount filled in.</summary>
    public string Story(string key, string? districtId, long value) => F(key, districtId is null ? value : T("land.district." + districtId));

    private void Market(Sheet sheet)
    {
        sheet.Line(T("town.market.intro"));
        var here = district();
        foreach (var product in Products)
        {
            if (session.Economy.Catalog.Farm.Crops.FirstOrDefault(c => c.Id == product) is not { } crop) continue;
            var best = LandStreken().MaxBy(s => session.Land.PriceFactor(s, product))!;
            sheet.Line(F("town.market.line", T(crop.Name), Today(crop) * session.Land.PriceFactor(best, product), T("land.district." + best),
                Today(crop) * session.Land.PriceFactor(here, product)));
        }
    }

    // the price of the day, the same as the delivery is paid with
    private double Today(Gde.Economy.CropDef crop) => session.Economy.Farm.Price(crop.Id, session.Simulation.TickCount);

    private static string[] LandStreken() =>
        ["eemsdelta", "veenkolonien", "oldambt", "westerkwartier", "hogeland", "westerwolde", "lauwerskust", "hunsingo"];

    private void Shops(Sheet sheet)
    {
        var any = false;
        var number = 0;
        foreach (var shop in session.Business.Premises.Owned(Me))
        {
            if (shop.Class != PremisesClass.Shop) continue;
            any = true;
            var score = session.Land.Happiness(Me, shop.Id);
            var word = score >= 70 ? "town.shops.happy" : score >= 45 ? "town.shops.fair" : "town.shops.unhappy";
            sheet.Meter(score / 100, F("town.shops.line", ++number, T(word), score.ToString("0", CultureInfo.InvariantCulture)));
            var (queue, shelves, price, upkeep) = session.Business.Premises.Mood(shop);
            // the weakest point, when one is weak
            var (worst, why) = new[] { (queue, "wait"), (shelves, "stock"), (price, "price"), (upkeep, "clean") }.MinBy(p => p.Item1);
            if (worst < 0.75) sheet.Line(T("town.shops.reason." + why));
        }
        if (!any) sheet.Line(T("town.shops.none"));
    }
}
