using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Feedback;

/// <summary>The cash book of the own player: today, the last week, what to save for and the totals per category.</summary>
public sealed class LedgerPages(LedgerSystem ledger, IWallet wallet, Func<int> today, Func<SavingsGoal?> goal,
    Func<TextKey, string> texts) : Pages(texts)
{
    public override string Icon => "briefcase";
    public override string Title => T("ledger.title");
    public override IReadOnlyList<string> Tabs => [T("ledger.tab.recent"), T("ledger.tab.categories")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (tab == 0)
        {
            sheet.Line(F("ledger.balance", wallet.Balance(Me)));
            var day = ledger.Recent(Me, today(), 1);
            var week = ledger.Recent(Me, today(), LedgerSystem.Week);
            sheet.Line(F("ledger.today", day.In, day.Out));
            sheet.Line(F("ledger.week", week.In, week.Out));
            if (goal() is { } save)
            {
                var money = wallet.Balance(Me);
                sheet.Heading(T("savings.title"));
                sheet.Meter(save.Share(money), F("savings.line", T(save.Name), save.Price, save.Missing(money)));
                sheet.Line(T($"savings.where.{save.Kind}"));
            }
            return sheet;
        }
        var lines = ledger.Totals(Me);
        if (lines.Count == 0) sheet.Line(T("ledger.none"));
        foreach (var l in lines) sheet.Line(F("ledger.line", T($"ledger.cat.{l.Category}"), l.In, l.Out));
        return sheet;
    }
}
