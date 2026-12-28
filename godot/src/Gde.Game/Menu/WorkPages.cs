using Gde.Atlas;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;
using Gde.SideJobs;

namespace Gde.Game.Menu;

/// <summary>Spelen, Werk: the careers with their level, and the side jobs with where to sign up (loopbaan.js).</summary>
public sealed class WorkPages(EconomyCatalog catalog, CareerSystem career, SideJobSystem jobs, Func<TextKey, string> texts, Action marked,
    CareerChoiceSystem choices, Gde.Progress.StoryGate gate, Gde.Places.PlaceCatalog? places = null, Func<PlayerId, WorldPos>? where = null)
    : Pages(texts)
{
    public override string Icon => "briefcase";
    public override string Title => T("ui.part.werk");

    public override IReadOnlyList<string> Tabs => [];

    private TextKey? District(WorldPos at) => places?.AreaAt(Gde.Places.AreaLevel.District, at.X, at.Y)?.Name;

    /// <summary>
    /// The board per district (game/js/wijkklussen.js): the district the player stands in first (also when it has
    /// nothing), then the others by their nearest job, each sorted by distance and at most six long.
    /// </summary>
    public static List<(TextKey? District, bool Here, List<SideJobDef> Jobs)> ByDistrict(
        IEnumerable<SideJobDef> all, Func<SideJobDef, TextKey?> districtOf, WorldPos at, TextKey? mine, int most = 6)
    {
        var rows = all.GroupBy(job => districtOf(job)?.Id ?? "")
            .Select(g => (District: districtOf(g.First()), Jobs: g.OrderBy(j => at.DistanceTo(j.Start)).ThenBy(j => j.Id, StringComparer.Ordinal).ToList()))
            .ToList();
        if (mine is { } own && rows.All(r => r.District?.Id != own.Id)) rows.Add((own, []));
        return [.. rows.OrderByDescending(r => mine is not null && r.District?.Id == mine.Value.Id)
            .ThenBy(r => r.Jobs.Count == 0 ? double.MaxValue : at.DistanceTo(r.Jobs[0].Start))
            .Select(r => (r.District, mine is not null && r.District?.Id == mine.Value.Id, r.Jobs.Take(most).ToList()))];
    }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        foreach (var moment in choices.Open(Me))
        {
            var trade = catalog.Career.Trades.First(t => t.Id == moment.Trade);
            sheet.Line(F(moment.Rank > 0 ? "menu.work.choice.rank" : "menu.work.choice.intro", T(trade.Name), T(trade.FirstJob)),
                new Choice(F("menu.work.choice.now", T(trade.Name)), new ChooseCareerCommand(Me, moment.Id, true)));
        }
        foreach (var offer in Gde.Progress.StoryGate.EarlyOffers.Keys)
            if (gate.CanStartEarly(Me, offer))
                sheet.Line(T($"unlock.early.{offer}"), new Choice(T($"unlock.early.{offer}.button"), new Gde.Progress.StartEarlyCommand(Me, offer)));
        sheet.Heading(T("menu.work.side"));
        foreach (var (district, here, list) in ByDistrict(jobs.Data.Jobs.Values, job => District(job.Start), where?.Invoke(Me) ?? default, District(where?.Invoke(Me) ?? default)))
        {
            if (places is not null)
                sheet.Line(F(list.Count == 0 ? "menu.work.district.empty" : here ? "menu.work.district.here" : "menu.work.district",
                    district is { } named ? T(named) : T("menu.work.district.out")));
            foreach (var job in list)
            {
                var known = catalog.Jobs.TryGetValue(job.Id, out var def);
                var line = known ? F("menu.work.job", T(def!.Name), T(catalog.Career.JobTitles[Math.Clamp(career.JobLevel(Me, job.Id), 1, catalog.Career.JobTitles.Length) - 1]))
                    : T($"economy.job.{job.Id}.name");
                if (jobs.Closed(Me, job.Id) is { } why) line += " · " + T(why);
                sheet.Line(line, new Choice(T("menu.mark"), new SetWaypoint(Me, job.Spot[0], job.Spot[1]), Local: marked));
            }
        }
        foreach (var group in catalog.Career.Groups)
        {
            sheet.Heading(T(group.Name));
            foreach (var trade in catalog.Career.Trades)
            {
                if (trade.Group != group.Id) continue;
                var level = career.Level(Me, trade.Id);
                var thresholds = catalog.Career.XpThresholds;
                var xp = career.Xp(Me, trade.Id);
                // the ring is the way to the next level
                var from = level > 1 ? thresholds[level - 1] : 0;
                var look = Ui.Looks.Job(trade.Id);
                sheet.Line(T(look.Name) + ". " + T(look.Line));
                if (xp == 0) sheet.Meter(0, F("menu.work.unstarted", T(trade.Name), T(trade.FirstJob)));
                else if (level < thresholds.Length)
                    sheet.Meter((double)(xp - from) / Math.Max(1, thresholds[level] - from), F("menu.work.trade", T(trade.Name), T(trade.Titles[level - 1]), level));
                else sheet.Meter(1, F("menu.work.master", T(trade.Name), T(trade.Titles[level - 1]), level));
                // what you reached, what the trade pays and what comes next (loopbaanui.js)
                if (xp == 0) continue;
                var pay = (int)Math.Round((career.PayFactor(Me, trade.Id) - 1) * 100);
                sheet.Line(level < thresholds.Length
                    ? F("menu.work.detail", pay, thresholds[level] - xp, T(trade.Titles[level]))
                    : F("menu.work.detail.top", pay));
                if (level < thresholds.Length) sheet.Line(NextLevel(catalog.Career, trade, level));
            }
        }
        // the tour along all trades (careertimeline.js): where you have been, what comes now and what is still shut
        sheet.Heading(T("menu.work.tour"));
        var next = true;
        var number = 0;
        foreach (var trade in catalog.Career.Trades)
        {
            var begun = career.Xp(Me, trade.Id) > 0;
            var free = begun || gate.Open(Me, trade.Id);
            var state = begun ? "done" : !free ? "shut" : next ? "now" : "next";
            if (state == "now") next = false;
            sheet.Line(F("menu.work.tour." + state, ++number, free ? T(trade.Name) : "?"));
        }
        return sheet;
    }

    // what a level brings (#1597): its title, its pay and, where the game holds something back until then, that
    private string NextLevel(CareerDef career, TradeDef trade, int level)
    {
        var next = level + 1;
        var line = F("menu.work.next", T(trade.Titles[next - 1]), (int)Math.Round((career.PayFactors[next - 1] - 1) * 100));
        return CareerGains.Of(trade.Id, next) is { } gain ? line + " " + T(gain) : line;
    }
}
