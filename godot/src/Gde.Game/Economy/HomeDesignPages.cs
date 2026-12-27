using System.Text.Json;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;
using Godot;

namespace Gde.Game.Livelihood;

/// <summary>Which home is yours, and where the furniture of the flat stands, on a plan of the home.</summary>
public sealed class HomeDesignPages(EconomyModule economy, Func<TextKey, string> texts) : Pages(texts), IPictured
{
    private sealed record Plan(float W, float D, float[][] Walls);

    private static readonly Dictionary<string, Plan> Plans = LoadPlans();
    private static readonly string[] PlanOf = ["flat", "hoeve", "museum"];

    private static Dictionary<string, Plan> LoadPlans() => JsonSerializer.Deserialize<Dictionary<string, Plan>>(
        File.ReadAllText(Path.Combine(GamePaths.DataSource("economy"), "homeplans.json")), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

    public override string Icon => "house-line";
    public override string Title => T("eco.home.title");
    public override IReadOnlyList<string> Tabs => [T("eco.home.tab.where"), T("eco.home.tab.furnish")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var home = economy.Home;
        if (tab == 0)
        {
            foreach (var id in HomeSystem.Homes)
            {
                var active = home.Active(Me) == id;
                var open = home.IsOpen(Me, id);
                sheet.Line(F("eco.home.row", T($"eco.home.name.{id}"), T(open ? $"eco.home.open.{id}" : $"eco.home.closed.{id}")),
                    new Choice(T(active ? "eco.home.isHome" : open ? "eco.home.choose" : "eco.home.locked"), new ChooseHomeCommand(Me, id), open && !active));
            }
            sheet.Line(T("eco.home.multiplayer"));
            return sheet;
        }
        foreach (var piece in HomeSystem.Furniture)
        {
            var spot = home.SpotOf(Me, piece.Id);
            if (spot is null)
            {
                sheet.Line(F("eco.home.piece", T(piece.Name), piece.Price),
                    new Choice(F("businessui.buy", piece.Price), new BuyFurnitureCommand(Me, piece.Id), economy.Wallet.Balance(Me) >= piece.Price));
                continue;
            }
            var choices = piece.Spots.Where(s => s != spot && home.Fits(Me, piece.Id, s))
                .Select(s => new Choice(T($"eco.spot.{s}"), new PlaceFurnitureCommand(Me, piece.Id, s))).ToArray();
            sheet.Line(F("eco.home.stands", T(piece.Name), T($"eco.spot.{spot}")), choices);
            if (piece.Id == "kast" && !home.Assembled(Me))
                sheet.Line(T("eco.home.flatpack"),
                    new Choice(T("eco.home.assembleSelf"), new AssembleBookcaseCommand(Me, true)),
                    new Choice(T("eco.home.assembleOther"), new AssembleBookcaseCommand(Me, false)));
        }
        return sheet;
    }

    public Control? Picture(int tab)
    {
        var id = tab == 0 ? economy.Home.Active(Me) : HomeSystem.Flat;
        var plan = Plans[PlanOf[Array.IndexOf(HomeSystem.Homes, id)]];
        var pieces = new List<(FloorBox, string)>();
        if (id == HomeSystem.Flat)
            foreach (var piece in HomeSystem.Furniture)
                if (economy.Home.SpotOf(Me, piece.Id) is { } spot)
                    foreach (var box in HomeSystem.Boxes(spot)) pieces.Add((box, T(piece.Name)));
        return new PlanView(plan.W, plan.D, plan.Walls, pieces);
    }
}
