using Gde.Core;
using Gde.Economy;
using Gde.Town;

namespace Gde.Anim;

/// <summary>
/// What somebody is seen to eat or drink after it was served (game/js/spelereten.js). Read from the events a host and a
/// guest both get, so every screen shows the same.
/// </summary>
public static class Meals
{
    /// <summary>Long enough for one bite or sip with the hand up and down again.</summary>
    public const float Seconds = 5;

    public static (PlayerId Player, UpperAction Action)? Of(IEvent happened) => happened switch
    {
        // a first aid kit is not a snack
        FoodEaten { Food: "ehbo" } => null,
        FoodEaten e => (e.Player, e.Food is "koffie" or "energie" ? UpperAction.Drink : UpperAction.Eat),
        DrinkServed e => (e.Player, UpperAction.Drink),
        EierbalEaten e => (e.Player, UpperAction.Eat),
        BeppeSoupEaten e => (e.Player, UpperAction.Eat),
        _ => null,
    };
}
