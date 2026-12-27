namespace Gde.Vehicles;

/// <summary>What one car of the traffic is made of: the vehicle and, when it pulls one, its trailer.</summary>
public readonly record struct TrafficRig(string Model, string? Trailer, double Length, double TrailerLength, double Axle)
{
    /// <summary>Metres from the middle of the pulling vehicle to its coupling, behind it.</summary>
    public double Hitch => TrafficRigs.Semi(Model) ? 1.6 : Length / 2 + 0.15;

    /// <summary>Metres from the coupling to the point that follows: the axle of the trailer.</summary>
    public double Wheelbase => Axle;

    /// <summary>Metres from the coupling to the middle of the trailer.</summary>
    public double Ahead => TrafficRigs.Semi(Model) ? TrailerLength / 2 - 0.8 : Axle;

    /// <summary>Metres the whole rig reaches behind the middle of the pulling vehicle.</summary>
    public double Rear => Trailer is null ? Length / 2 : Hitch + Ahead + TrailerLength / 2;

    /// <summary>Lorries and rigs with a trailer stay out of narrow streets.</summary>
    public bool Long => Trailer is not null || Length >= 7;
}

/// <summary>
/// Which rig a car of the traffic is (game/js/aanhanger.js, trafficfleet.js): a pure function of its variant
/// number, so every player sees the same and nothing extra goes over the net.
/// </summary>
public static class TrafficRigs
{
    private static readonly string[] Lorries = ["verhuiswagen", "verhuiswagen", "bakwagen", "bakwagen", "tankwagen"];
    private static readonly string[] Tractors = ["vrachttrekker", "vrachttrekker-slaap", "vrachttrekker-drieas"];
    private static readonly (string Id, double Length, double Axle)[] Semis =
        [("oplegger", 11.9, 8.6), ("koeloplegger", 12.8, 9.2), ("zeiloplegger", 13.6, 10.0), ("tankoplegger", 11.9, 8.6), ("dieplader", 11.9, 8.6)];
    // the trailers behind a ball coupling: bagagekar, gesloten, caravan, boot, paard
    private static readonly (string Id, double Length, double Axle)[] Carts =
        [("bagagekar", 2.4, 1.6), ("aanhanger-gesloten", 3.2, 2.1), ("caravan", 4.6, 3.0), ("boottrailer", 4.4, 2.9), ("paardentrailer", 3.6, 2.3)];

    public static bool Semi(string model) => model.StartsWith("vrachttrekker", StringComparison.Ordinal);

    public static TrafficRig Of(int variant)
    {
        // a mix of its own, so the choice of car and paint stays as it was
        var h = (uint)variant * 2654435761u;
        h ^= h >> 15;
        h *= 2246822519u;
        h ^= h >> 13;
        var roll = (int)(h % 1000);
        var pick = (int)((h / 1000) % 1000);
        if (roll < 40) return Lorry(Lorries[pick % Lorries.Length]);
        if (roll < 90)
        {
            var (id, length, axle) = Semis[pick % Semis.Length];
            return new TrafficRig(Tractors[(int)(h / 1000000 % 3)], id, 6.4, length, axle);
        }
        var model = TrafficLooks.Model(false, variant);
        // ladders on the roof of a tradesman's van
        if (model == "klusbus" && pick < 300) model = "klusbus-ladders";
        var (chance, carts) = model switch
        {
            "mug" or "knakker" or "pienter" or "roestbak" => (20, "0"),
            "statig" or "kanselier" => (40, "02"),
            "koopman" => (80, "01234"),
            "landjonker" => (100, "01234"),
            "laadbak" => (200, "0134"),
            "klusbus" or "klusbus-ladders" => (100, "01"),
            _ => (0, ""),
        };
        var size = CarLength(model);
        if ((int)((h >> 7) % 1000) >= chance) return new TrafficRig(model, null, size, 0, 0);
        var cart = Carts[carts[pick % carts.Length] - '0'];
        return new TrafficRig(model, cart.Id, size, cart.Length, cart.Axle);
    }

    private static TrafficRig Lorry(string id) => new(id, null, id == "verhuiswagen" ? 8.8 : 7.2, 0, 0);

    private static double CarLength(string model) => model switch
    {
        "mug" or "knakker" or "pienter" => 3.8,
        "roestbak" => 3.7,
        "statig" or "kanselier" => 4.3,
        "koopman" => 4.5,
        "landjonker" => 4.7,
        "laadbak" => 5.2,
        "wervelwind" => 4.1,
        "taxi" => 4.6,
        _ => 5.0,
    };
}
