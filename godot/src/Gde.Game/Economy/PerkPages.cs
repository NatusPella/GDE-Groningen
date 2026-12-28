using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Livelihood;

/// <summary>Bezit, the unlock per act; the screen draws cards from the same rows.</summary>
public sealed class PerkPages(ActPerkSystem perks, Func<Gde.Core.TextKey, string> texts) : Pages(texts)
{
    public override string Icon => "ticket";
    public override string Title => T("ui.part.voordelen");
    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        foreach (var perk in ActPerkSystem.All)
        {
            var name = T(perk.Name.Id);
            if (perks.Has(Me, perk.Id)) sheet.Line(name + ": " + T("perk.owned"));
            else if (perks.Act(Me) < perk.Act) sheet.Line(name + ": " + F("perk.act", perk.Act));
            else sheet.Line(name, new Choice(F("perk.buy", perk.Price), new BuyActPerkCommand(Me, perk.Id)));
        }
        return sheet;
    }
}
