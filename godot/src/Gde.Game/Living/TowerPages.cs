using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Living;

/// <summary>
/// The buttons of the lift of House of Groningen, and the card at a front door in its corridors: look or rent. Each
/// player looks for himself; renting is a command of that player, so it works the same in a game together.
/// </summary>
public sealed class TowerPages(GameSession session, Func<TextKey, string> texts) : Pages(texts)
{
    /// <summary>The front door one stands at; null when the lift was called.</summary>
    public TowerFlat? Door { get; set; }
    /// <summary>The level of the lift, and the floor the player lives on.</summary>
    public int Level { get; set; }
    public int Home { get; set; }

    /// <summary>Through a front door; the flag says it is the player's own.</summary>
    public Action<TowerFlat, bool>? Go { get; init; }
    public Action<int>? Ride { get; init; }

    public override string Title => Door is null ? T("living.tower.title") : F("living.tower.name", Door.Number);
    public override IReadOnlyList<string> Tabs => [T("living.tower.tab")];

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
        if (Door is { } flat)
        {
            var own = Mine(flat);
            var look = new Choice(T(own ? "living.tower.enter" : "living.tower.view"), Local: () => Go?.Invoke(flat, own));
            sheet.Line(F(own ? "living.tower.flatMine" : "living.tower.flat", flat.Number, T($"living.tower.layout.{flat.Layout.ToString().ToLowerInvariant()}"), flat.M2, flat.RentPerDay),
                own ? [look] : [look, new Choice(T("living.board.takeRent"), new RentHomeCommand(Me, flat.Key), session.Economy.Wallet.Balance(Me) >= flat.RentPerDay)]);
            return sheet;
        }
        // the buttons from the top down, as beside the doors of a lift
        for (var floor = Tower.Floors; floor >= 0; floor--)
        {
            var level = floor;
            var name = floor == 0 ? T("living.tower.ground") : F(floor == Home ? "living.tower.floorHome" : "living.tower.floor", floor);
            sheet.Line(name, new Choice(T(floor == Level ? "living.tower.here" : "living.tower.choose"), Local: () => Ride?.Invoke(level), Enabled: floor != Level));
        }
        return sheet;
    }
}
