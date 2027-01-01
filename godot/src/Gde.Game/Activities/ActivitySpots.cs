using Gde.Activities;

namespace Gde.Game.Activities;

public sealed record ActivitySpot(ActivityDefinition Definition, double X, double Y, double Reach);

/// <summary>
/// Where each activity starts. Definitions with a spot use it; the rest comes from game/js
/// (penalty.js, voetbal.js, skatepark.js, zwembad.js, klimtoren.js, waterski.js, hengelen.js, pannenkoek.js,
/// kermis.js, reuzenrad.js, regattaplas.js, wrakduiken.js, wijkintocht.js).
/// </summary>
public static class ActivitySpots
{
    private static readonly (string Id, double X, double Y, double Reach)[] Extra =
    [
        ("penalty", 1804.3, 1549.5, 12), ("voetbal", 1797.3, 1549.5, 6),
        // padel: the middle court of the Suikerfabriekterrein (#1973: at Paddepoel it lay across two courts and parked cars)
        ("voetbaltraining", 1797.3, 1537, 6), ("padel", -1794.01, 933.19, 20),
        ("skatepark", -1142.3, 1737.5, 8), ("skatefiets", -1142.3, 1737.5, 8), ("kermis", 160.5, 109.2, 6),
        ("hoogvlieger", 146.6, 62.6, 6), ("regatta", -300, 4360, 60), ("zwembad", 415, 1794.5, 8),
        ("klimtoren", -1837.5, -1844, 8), ("waterski", 1941.9, -581.7, 10), ("hengelen", 6146, -1188.3, 25),
        ("hengelen-vrij", 6146, -1188.3, 25), ("pannenkoek", 1135.9, 59.5, 10),
        // on the paving before a shop in the centre of Uithuizen (#1973: it stood in a meadow by a ditch)
        ("sjoel", 6970.5, -21018.5, 30),
        // Ome Jan's farm outside Ten Boer (pg_koe.js) and the quay of the Oosterhaven (pg_skutsje.js)
        ("koe", 8032.8, -5370.5, 20), ("skutsje", 747.3, 394.5, 25),
        ("duiken", -22744.8, -14141.8, 60), ("duiken", -24210.3, -20486.6, 60), ("duiken", 23587.8, -12194.8, 60),
    ];

    /// <summary>Activities without a spot in the game data or the table (vliegschool) get none.</summary>
    public static List<ActivitySpot> All(ActivityData data)
    {
        var spots = new List<ActivitySpot>();
        foreach (var def in data.All)
        {
            if (!double.IsNaN(def.X)) spots.Add(new ActivitySpot(def, def.X, def.Y, def.Reach));
            else
                foreach (var e in Extra)
                    if (e.Id == def.Id) spots.Add(new ActivitySpot(def, e.X, e.Y, e.Reach));
        }
        if (data.Find("duiken") is { } dive)
            foreach (var s in data.DiveSpots) spots.Add(new ActivitySpot(dive, s.X, s.Y, 45));
        return spots;
    }
}
