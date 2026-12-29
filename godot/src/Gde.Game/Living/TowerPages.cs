using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Living;

/// <summary>
/// The lift of House of Groningen (#1556): every floor, every apartment with its rent, to look at or to rent. Each
/// player looks for himself; renting is a command of that player, so it works the same in a game together.
/// </summary>
public sealed class TowerPages(GameSession session, Func<TextKey, string> texts) : Pages(texts)
{
    /// <summary>The floor whose apartments are listed, 0 for the list of floors.</summary>
    public int Floor { get; set; }

    /// <summary>Takes the lift to an apartment; the flag says it is the player's own.</summary>
    public Action<TowerFlat, bool>? Go { get; init; }

    public override string Title => T("living.tower.title");
    public override IReadOnlyList<string> Tabs => [T("living.tower.tab")];

    public override void Opened() => Floor = 0;

    private bool Mine(TowerFlat flat)
    {
        var mine = session.Housing.Of(Me);
        var start = session.Profile.HomeOf(Me);
        return mine.ContainsKey(flat.Key) || Tower.NumberOfStart(start) == flat.Number
            || session.HomeData.StartHomes.Any(h => Tower.NumberOfStart(h.Id) == flat.Number && mine.ContainsKey(HomeOffers.StartPrefix + h.Id));
    }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (Floor == 0)
        {
            for (var floor = Tower.Floors; floor >= 1; floor--)
            {
                var flats = Tower.OnFloor(floor).ToList();
                var level = floor;
                var lives = flats.Any(Mine);
                sheet.Line(F(lives ? "living.tower.floorMine" : "living.tower.floor", floor, flats.Count, flats.Min(f => f.RentPerDay)),
                    new Choice(T("living.tower.choose"), Local: () => Floor = level));
            }
            return sheet;
        }
        sheet.Heading(F("living.tower.heading", Floor));
        sheet.Line("", new Choice(T("living.tower.back"), Local: () => Floor = 0));
        var money = session.Economy.Wallet.Balance(Me);
        foreach (var flat in Tower.OnFloor(Floor))
        {
            var own = Mine(flat);
            var look = new Choice(T(own ? "living.tower.enter" : "living.tower.view"), Local: () => Go?.Invoke(flat, own));
            sheet.Line(F(own ? "living.tower.flatMine" : "living.tower.flat", flat.Number, T($"living.tower.layout.{flat.Layout.ToString().ToLowerInvariant()}"), flat.M2, flat.RentPerDay),
                own ? [look] : [look, new Choice(T("living.board.takeRent"), new RentHomeCommand(Me, flat.Key), money >= flat.RentPerDay)]);
        }
        return sheet;
    }
}
