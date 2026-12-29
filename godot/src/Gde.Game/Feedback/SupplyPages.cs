using Gde.Business;
using Gde.Core;
using Gde.Game.Business;

namespace Gde.Game.Feedback;

/// <summary>The production chains: an overview, and per chain its links, the buildings that fill them and the drivers.</summary>
public sealed class SupplyPages(SupplyChainSystem supply, BusinessModule business, Func<TextKey, string> texts) : Pages(texts)
{
    private const int Offered = 3;
    private SupplyDef _chosen = SupplyChain.All[0];

    public override string Icon => "briefcase";
    public override string Title => T("supply.title");
    public override IReadOnlyList<string> Tabs => [T("supply.tab.overview"), T("supply.tab.chain")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (tab == 0) Overview(sheet);
        else Detail(sheet);
        return sheet;
    }

    private void Overview(Sheet sheet)
    {
        sheet.Line(T("supply.intro"));
        foreach (var def in SupplyChain.All)
        {
            var chain = supply.Of(Me, def);
            var line = F("supply.overview", T(def.Name), supply.Source(Me, def.Raw).Kg);
            if (chain.LastNet is { } net) line += " " + F("supply.last", net);
            sheet.Line(line, new Choice(T(def == _chosen ? "supply.chosen" : "supply.choose"), Local: () => _chosen = def, Enabled: def != _chosen));
        }
    }

    private void Detail(Sheet sheet)
    {
        var def = _chosen;
        var chain = supply.Of(Me, def);
        var distance = supply.Distances(Me, chain);
        bool Bound(string id) => chain.Buildings[Array.FindIndex(def.Links, l => l.Id == id)] != 0;

        sheet.Heading(T(def.Name));
        sheet.Line(F("supply.margin", Math.Round(SupplyChain.ExtraMargin(def, Bound) * 100), supply.Source(Me, def.Raw).Kg));
        if (chain.Last is { } last && SupplyChain.Weakest(def, chain.Stock, last) is var (at, why))
            sheet.Line(F($"supply.weak.{why}", T(def.Links[at].Name)));
        for (var i = 0; i < def.Links.Length; i++)
        {
            var link = def.Links[i];
            sheet.Meter(chain.Stock[i] / link.Cap, F("supply.link", T(link.Name), Math.Floor(chain.Stock[i]), link.Cap, link.PerDay));
            if (link.Ownable) Buildings(sheet, def, link, chain.Buildings[i]);
            if (i == def.Links.Length - 1 || distance[i] <= 0 && chain.Trucks[i] == 0) continue;
            sheet.Line(F("supply.trucks", chain.Trucks[i], distance[i], SupplyChain.DriverWage),
                new Choice(T("supply.hire"), new SupplyTruckCommand(Me, def.Id, link.Id, true), chain.Trucks[i] < SupplyChain.MaxTrucks),
                new Choice(T("supply.fire"), new SupplyTruckCommand(Me, def.Id, link.Id, false), chain.Trucks[i] > 0));
        }
    }

    private void Buildings(Sheet sheet, SupplyDef def, SupplyLink link, long bound)
    {
        string Name(Premises p) => F("businessui.building.name",
            business.Catalog.Premises.Types.FirstOrDefault(t => t.Id == p.Type) is { } type ? T(type.Name) : T($"business.kind.{p.Type}"), p.Town);

        if (business.Premises.Find(Me, bound) is { } own)
        {
            sheet.Line(F("supply.yours", Name(own)), new Choice(T("supply.unbind"), new BindSupplyLinkCommand(Me, def.Id, link.Id, 0)));
            return;
        }
        var fit = business.Premises.Owned(Me).Where(p => link.Fits.Contains(p.Type)).Take(Offered).ToList();
        if (fit.Count == 0) sheet.Line(F("supply.nothing", string.Join(", ", link.Fits.Select(Kind))));
        else sheet.Line(T("supply.open"), [.. fit.Select(p => new Choice(Name(p), new BindSupplyLinkCommand(Me, def.Id, link.Id, p.Id)))]);
    }

    private string Kind(string type) => business.Catalog.Premises.Types.FirstOrDefault(t => t.Id == type) is { } def
        ? T(def.Name) : T($"business.kind.{type}");
}
