namespace Gde.Anim;

public enum Company : byte { Alone, Follower, Group, Sitting }

/// <summary>
/// What an ordinary walker does with their hands on the way (dailyrhythm.js walkingUpper): a fixed choice per person per
/// half hour of the game clock, so a host and a guest see the same.
/// </summary>
public static class Habits
{
    private static readonly double[] PartEnd = [5.5, 7, 9.3, 11.5, 13.5, 16.3, 18.5, 22, 24];
    // night, early, morning rush, morning, lunch, afternoon, evening rush, evening, late
    private static readonly double[] Phone = [0.5, 0.35, 0.55, 0.4, 0.35, 0.35, 0.5, 0.3, 0.45];
    private static readonly double[] Talk = [0.7, 0.2, 0.15, 0.5, 0.7, 0.6, 0.4, 0.8, 0.85];

    /// <summary>Whether this passer-by has an umbrella with them when it rains (models3d_people.js: two in five).</summary>
    public static bool HasUmbrella(int seed) => (uint)seed * 2654435761u % 5 < 2;

    /// <summary>What an elderly passer-by walks with (leeftijd.js: 18 in 100 a stick, 7 in 100 a rollator).</summary>
    public static UpperAction AidOf(int seed)
    {
        var roll = (uint)seed * 2246822519u % 100;
        return roll < 18 ? UpperAction.Stick : roll < 25 ? UpperAction.Rollator : UpperAction.None;
    }

    public static UpperAction Of(int seed, double hour, Company company)
    {
        var h = (hour % 24 + 24) % 24;
        var part = 0;
        while (part < PartEnd.Length - 1 && h >= PartEnd[part]) part++;
        var s = Math.Abs(seed % 100_000) * 0.6180339887;
        var window = Math.Floor(h * 2 + s % 1);
        var x = Math.Sin(s * 12.9898 + window * 78.233) * 43758.5453;
        var r = x - Math.Floor(x);
        bool lunch = part == 4, meal = lunch || part == 7;
        switch (company)
        {
            case Company.Sitting: return r < 0.3 ? UpperAction.Drink : r < 0.46 ? UpperAction.Eat : r < 0.6 ? UpperAction.Talk : UpperAction.None;
            case Company.Follower: return r < Talk[part] * 0.75 ? UpperAction.Talk : UpperAction.None;
            case Company.Group: return r < 0.5 ? UpperAction.Talk : r < 0.8 ? UpperAction.Drink : r < 0.85 ? UpperAction.Phone : UpperAction.None;
        }
        double drink = meal ? 0.08 : 0.05, eat = lunch ? 0.06 : 0.025, phone = Phone[part] * 0.4;
        return r < phone ? UpperAction.Phone : r < phone + drink ? UpperAction.Drink : r < phone + drink + eat ? UpperAction.Eat : UpperAction.None;
    }
}
