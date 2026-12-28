using Gde.Core;

namespace Gde.Economy;

/// <summary>What a level of a trade opens in the game, apart from its title and its pay (#1597).</summary>
public static class CareerGains
{
    public static TextKey? Of(string trade, int level) =>
        trade == "trein" && level == 3 || trade == "landbouw" && level == FarmSystem.ShopLevel || trade == "vracht"
            ? new TextKey("career.gain." + trade) : null;
}
