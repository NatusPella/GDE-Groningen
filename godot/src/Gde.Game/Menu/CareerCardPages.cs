using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Menu;

/// <summary>The card of a career moment (game/js/career_choice_ui.js): start now, or later from the work menu.</summary>
public sealed class CareerCardPages(EconomyCatalog catalog, CareerChoiceSystem choices, Func<TextKey, string> texts, Action close)
    : Pages(texts)
{
    /// <summary>The choice on the card.</summary>
    public string Choice { get; set; } = "";

    public override string Icon => "briefcase";
    public override string Title => T("career.card.title");
    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (choices.Open(Me).FirstOrDefault(c => c.Id == Choice) is not { } moment) return sheet;
        var trade = catalog.Career.Trades.First(t => t.Id == moment.Trade);
        sheet.Line(F(moment.Rank > 0 ? "menu.work.choice.rank" : "menu.work.choice.intro", T(trade.Name), T(trade.FirstJob)));
        sheet.Line("", new Choice(F("menu.work.choice.now", T(trade.Name)), new ChooseCareerCommand(Me, moment.Id, true), Local: close));
        sheet.Line(T("career.card.later.explain"), new Choice(T("career.card.later"), Local: close));
        return sheet;
    }
}
