using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;
using Godot;

namespace Gde.Game.Livelihood;

/// <summary>The freight exchange and the ride: contracts, loading, and a map of the run.</summary>
public sealed class FreightPages(FreightSystem freight, Func<(double X, double Y)> at, Func<TextKey, string> texts) : Pages(texts), IPictured
{
    public override string Icon => "truck";
    public override string Title => T("eco.freight.title");
    public override IReadOnlyList<string> Tabs => [T("eco.freight.tab.market"), T("eco.freight.tab.ride")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var run = freight.Run(Me);
        if (tab == 0)
        {
            sheet.Line(F("eco.freight.rank", freight.Rank(Me), freight.Delivered(Me)));
            if (run is not null)
            {
                sheet.Line(T("eco.freight.busy"));
                return sheet;
            }
            var board = freight.Board(Me);
            for (var i = 0; i < board.Count; i++)
            {
                var o = board[i];
                sheet.Line(F("eco.freight.offer", T(o.TypeName), T(o.CargoName), T(o.To.Name), o.Km.ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")), o.Pay, o.Costs),
                    o.MinRank > freight.Rank(Me)
                        ? new Choice(F("eco.freight.needsRank", o.MinRank), Enabled: false)
                        : new Choice(T("eco.freight.take"), new AcceptFreightCommand(Me, i)));
            }
            sheet.Line(T("eco.freight.how"), new Choice(T("eco.freight.refresh"), new RefreshFreightCommand(Me)));
            return sheet;
        }
        if (run is null)
        {
            sheet.Line(T("eco.freight.noRun"));
            return sheet;
        }
        var offer = run.Offer;
        sheet.Heading(F("eco.freight.heading", T(offer.CargoName), T(offer.To.Name)));
        sheet.Line(run.Phase switch
        {
            FreightPhase.Loading => F("eco.freight.loading", (int)Math.Ceiling(run.Left)),
            FreightPhase.Unloading => F("eco.freight.unloading", (int)Math.Ceiling(run.Left)),
            _ => F("eco.freight.driving", Distance(run)),
        });
        sheet.Line(F("eco.freight.convoy", (int)run.Together, FreightSystem.Bonus(offer.Pay, run.Together, run.Driven)),
            new Choice(T("eco.freight.drop"), new DropFreightCommand(Me)));
        return sheet;
    }

    private string Distance(FreightRunState run)
    {
        var (x, y) = at();
        var (tx, ty) = freight.Target(run);
        return (Math.Sqrt((tx - x) * (tx - x) + (ty - y) * (ty - y)) / 1000).ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("nl-NL"));
    }

    public Control? Picture(int tab)
    {
        var pins = new List<(double, double, Color, string?)> { (FreightSystem.DepotX, FreightSystem.DepotY, new Color(0.2f, 0.45f, 0.8f), T("eco.freight.depot")) };
        if (freight.Run(Me) is { } run) pins.Add((run.Offer.To.X, run.Offer.To.Y, new Color(0.85f, 0.25f, 0.2f), T(run.Offer.To.Name)));
        else
            foreach (var o in freight.Board(Me)) pins.Add((o.To.X, o.To.Y, new Color(0.95f, 0.75f, 0.1f), T(o.To.Name)));
        return new PinMap(pins, at());
    }
}
