namespace Gde.Economy;

/// <summary>What "eat something" on the action wheel takes from the bag (game/js/bijterij.js).</summary>
public static class QuickEat
{
    public const string FirstAid = "ehbo";
    public const double Urgent = 55, Cooldown = 1.2;

    /// <summary>
    /// Badly hurt: the first aid kit, else the best food. A bit hurt: the smallest that covers it, else the
    /// largest. Unhurt: the smallest. Null when the bag holds nothing to eat.
    /// </summary>
    /// <param name="health">Percent, 0..100.</param>
    public static string? Pick(IEnumerable<(string Id, int Health, int Count)> bag, double health)
    {
        var missing = 100 - health;
        (string? Id, int Health) covering = (null, int.MaxValue), largest = (null, -1), smallest = (null, int.MaxValue);
        var kit = false;
        foreach (var (id, gives, count) in bag)
        {
            if (count <= 0) continue;
            if (id == FirstAid) { kit = true; continue; }
            if (gives >= missing && gives < covering.Health) covering = (id, gives);
            if (gives > largest.Health) largest = (id, gives);
            if (gives < smallest.Health) smallest = (id, gives);
        }
        var food = health < Urgent ? largest.Id : missing > 0 ? covering.Id ?? largest.Id : smallest.Id;
        return kit && (health < Urgent || food is null) ? FirstAid : food;
    }
}
