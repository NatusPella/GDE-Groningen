namespace Gde.Vehicles;

/// <summary>What a nameless vehicle of the street is: the kind of the JavaScript game, its model and its paint.</summary>
public readonly record struct TrafficLook(string Kind, string Model, int Paint);

/// <summary>
/// Which model and paint a nameless vehicle of the street gets (game/js/trafficfleet.js, vehicle_fleet.js). Shared by
/// the drawing of the traffic and by a car that is taken out of it or parked, so it looks the same before and after.
/// The neighbourhood profile and the hour it appeared are bits of the variant number, so every player sees the same
/// vehicle and nothing extra goes over the net.
/// </summary>
public static class TrafficLooks
{
    /// <summary>The first paints of the list: the ones a paint shop and a model without a colour of its own pick from.</summary>
    public const int Standard = 10;

    /// <summary>0xRRGGBB. <see cref="Vehicle.Paint"/> counts from 1 in this list; 0 is the model's own colour. Only append.</summary>
    public static readonly int[] Paints =
        [0xc7c9cc, 0x23262a, 0xe8e6e0, 0x4a4d52, 0x5a7392, 0xa3473f, 0x6e937c, 0xb93a32, 0x1d4f9c, 0xc9a227,
            .. FleetData.Paints.Except([0xc7c9cc, 0x23262a, 0xe8e6e0, 0x4a4d52, 0x5a7392]),
            // standing bicycles and scooters that are taken keep their colour
            .. StandingBikes.Paints.Concat(StandingBikes.ScooterPaints).Distinct().Except(FleetData.Paints)];

    private static readonly string[] Lorries = ["bakwagen", "sjouwer", "tankwagen"];
    private static readonly string[] Bikes = ["stadsfiets", "omafiets", "stadsfiets", "transportfiets", "herenfiets"];

    // a kind with paints of its own (game/js/trafficfleet.js, carModel)
    private static readonly int[]
        Parcel = [0xe0701e, 0xe8c93a], Armoured = [0x5b625d], News = [0xf2f0ea], Ambulance = [0xf1d21c], Fire = [0xb8201f],
        Refuse = [0x3f8a5a, 0x3f8a5a, 0x3f8a5a, 0xc9541e, 0xc9541e], Containers = [0xa8432f, 0x2f6f8f, 0x3f7a52, 0xc98a22],
        Loud = [0xe8c93a, 0x1f6fd0, 0xb01c1c, 0x23262a, 0x7a2fa0, 0xe0701e], Freight = [0xe8e6e0, 0xd9d9d9, 0xc9541e, 0x2f5a8f, 0xe8e6e0, 0x6b6e70];

    public static IReadOnlyList<string> Profiles => FleetData.Profiles;

    /// <summary>The colour the JavaScript game gives a model of its own, or null.</summary>
    public static int? OwnColour(string model) => FleetData.OwnColours.TryGetValue(model, out var colour) ? colour : null;

    /// <summary>The profile of a district or neighbourhood of the city, or null where it has none of its own.</summary>
    public static int? ProfileOfArea(string area) => FleetData.Areas.TryGetValue(area, out var profile) ? profile : null;

    /// <summary>A variant number that remembers where and when the vehicle appeared.</summary>
    /// <summary>The profile of an industrial estate: many vans, lorries and trailers.</summary>
    public static readonly int Industrial = Math.Max(0, Array.IndexOf(FleetData.Profiles, "industrie"));

    public static int Variant(int random, int profile, int hour) => (random & 0x7fffff00) | (profile & 7) | ((hour % 24) << 3);

    private static int ProfileOf(int variant) => (variant & 7) % FleetData.Profiles.Length;
    private static int HourOf(int variant) => ((variant >> 3) & 31) % 24;

    public static TrafficLook Of(bool bicycle, int variant, bool parked = false)
    {
        var random = new Rolls((uint)(variant & 0x7fffffff));
        var profile = ProfileOf(variant);
        if (bicycle)
        {
            var bike = Bike(ref random, profile, HourOf(variant));
            return new TrafficLook("bike", bike, 1 + (int)(random.Next() * Standard));
        }
        // a few of those under way ride a motorbike or a tuned moped (motortraffic.js): they keep to the road like cars
        if (!parked && Mixed(variant) < MotorShare) return Motor(variant);
        var kind = Kind(ref random, profile, parked ? -1 : HourOf(variant));
        var model = Model(ref random, kind, profile);
        return new TrafficLook(kind, model, Paint(ref random, kind, profile));
    }

    private const int MotorShare = 10; // of 256
    private static readonly string[] Motors = ["pruttelaar", "pruttelaar", "klassieker", "knetter", "dwarsligger", "landloper", "stormvogel"];

    private static uint Mixed(int variant) => unchecked((uint)variant * 2654435761u) >> 24;

    private static TrafficLook Motor(int variant)
    {
        var random = new Rolls(unchecked((uint)variant * 2246822519u));
        var model = Motors[random.Index(Motors.Length)];
        return new TrafficLook("motor", model, Paint(ref random, "hatch", ProfileOf(variant)));
    }

    private static string Model(ref Rolls random, string kind, int profile)
    {
        var catalogued = kind switch
        {
            "hatch" => Pick(ref random, FleetData.Hatches[profile]),
            "wagon" => "stationwagen",
            "sedan" or "suv" or "elektrisch" or "taxi" => kind,
            "van" => "bestel",
            _ => null,
        };
        // the ladders of a tradesman
        if (kind == "van" && random.Next() < 0.3) return "klusbus-ladders";
        if (catalogued is not null)
        {
            var models = FleetData.Classes[catalogued];
            var m = models[random.Index(models.Length)];
            var year = Math.Max(1998, Year(ref random));
            if (m.Electric) year = Math.Max(year, m.From - 2);
            return year < m.From + 4 ? m.Old : m.New;
        }
        return kind switch
        {
            "pickup" => random.Next() < 0.5 ? "laadbak" : "akkerbaas",
            "sport" => random.Next() < 0.5 ? "wervelwind" : "raket",
            "delivery" => "bezorgbus",
            "cashvan" => "poen",
            "newsvan" => "nieuwsbus",
            "truck" => Lorries[random.Index(Lorries.Length)],
            "verhuis" => "verhuiswagen",
            "vuilnis" => "truck-vuilnis",
            "brandweer" => "truck-brandweer",
            "container" => "truck-container",
            // a tractor unit; which trailer it pulls follows from the kind (TrafficRigs)
            "oplegger" or "koeloplegger" or "zeiloplegger" or "tankoplegger" or "dieplader" =>
                random.Index(3) switch { 0 => "vrachttrekker", 1 => "vrachttrekker-slaap", _ => "vrachttrekker-drieas" },
            _ => kind,
        };
    }

    private static int Year(ref Rolls random)
    {
        var roll = random.Next();
        var from = 0;
        foreach (var (upto, share) in FleetData.Ages)
        {
            if (roll <= share) return FleetData.Year - (from + random.Index(upto - from + 1));
            roll -= share;
            from = upto + 1;
        }
        return FleetData.Year - 10;
    }

    private static int Paint(ref Rolls random, string kind, int profile)
    {
        var fixedColours = kind switch
        {
            "delivery" => Parcel,
            "cashvan" => Armoured,
            "newsvan" => News,
            "ambulance" => Ambulance,
            "brandweer" => Fire,
            "vuilnis" => Refuse,
            "container" => Containers,
            "tokkie" => Loud,
            "truck" or "verhuis" or "oplegger" or "koeloplegger" or "zeiloplegger" or "tankoplegger" or "dieplader" => Freight,
            _ => null,
        };
        if (fixedColours is not null) return 1 + Array.IndexOf(Paints, fixedColours[random.Index(fixedColours.Length)]);
        var own = FleetData.ColoursOfKind.TryGetValue(kind, out var table);
        table ??= FleetData.Colours;
        var leaning = FleetData.Leanings[profile];
        var sum = 0.0;
        foreach (var (family, weight) in table) sum += weight * (own ? 1 : leaning.GetValueOrDefault(family, 1));
        var roll = random.Next() * sum;
        var chosen = table[0].Family;
        foreach (var (family, weight) in table)
        {
            roll -= weight * (own ? 1 : leaning.GetValueOrDefault(family, 1));
            if (roll > 0) continue;
            chosen = family;
            break;
        }
        var tints = FleetData.Tints[chosen];
        return 1 + Array.IndexOf(Paints, tints[random.Index(tints.Length)]);
    }

    /// <summary>The colours of the paint shop (shops.js PAINTS); they count on after <see cref="Paints"/>.</summary>
    public static readonly (string Id, int Colour)[] ShopPaints =
    [
        ("rood", 0xa11f1f), ("groen", 0x1e9e56), ("zwart", 0x1b1c1f), ("wit", 0xe8e6e0), ("geel", 0xd9b21b),
        ("oranje", 0xd8641c), ("blauw", 0x2e5f9e), ("paars", 0x6a2e8a),
        // only with what collecting yields (collectrewards.js)
        ("eierbalgoud", 0xf2b134), ("wierdegroen", 0x14582f), ("wadgrijs", 0xa9a69b),
    ];

    /// <summary>The number <see cref="Vehicle.Paint"/> takes for a colour of the paint shop; 0 when unknown.</summary>
    public static int ShopPaint(string id)
    {
        for (var i = 0; i < ShopPaints.Length; i++)
            if (ShopPaints[i].Id == id) return Paints.Length + 1 + i;
        return 0;
    }

    /// <summary>0xRRGGBB of a <see cref="Vehicle.Paint"/> above 0.</summary>
    public static int Colour(int paint) => paint <= Paints.Length ? Paints[paint - 1] : ShopPaints[Math.Min(paint - Paints.Length, ShopPaints.Length) - 1].Colour;

    private static string Kind(ref Rolls random, int profile, int hour)
    {
        var table = FleetData.Kinds[profile];
        // the JavaScript game keeps one ambulance and one news van about besides the weights
        double ambulance = hour < 0 ? 0 : 0.06, news = hour < 0 ? 0 : 0.03;
        var sum = ambulance + news;
        foreach (var (kind, weight) in table) sum += Weight(kind, weight, hour);
        var roll = random.Next() * sum;
        foreach (var (kind, weight) in table)
        {
            roll -= Weight(kind, weight, hour);
            if (roll < 0) return kind;
        }
        return roll < ambulance ? "ambulance" : news > 0 ? "newsvan" : "hatch";
    }

    // a negative hour is a parked vehicle: no taxis, deliveries or lorries
    private static double Weight(string kind, double weight, int hour) =>
        hour < 0 ? (Array.IndexOf(FleetData.NotParked, kind) < 0 ? weight : 0) : weight * HourFactor(kind, hour);

    /// <summary>Who drives when (game/js/trafficfleet.js).</summary>
    public static double HourFactor(string kind, int hour)
    {
        bool Between(int from, int to) => from <= to ? hour >= from && hour < to : hour >= from || hour < to;
        return kind switch
        {
            "delivery" => Between(17, 21) ? 2.2 : Between(9, 17) ? 1.2 : Between(23, 6) ? 0.2 : 1,
            "taxi" => Between(22, 5) ? 3 : Between(6, 9) ? 1.3 : Between(10, 16) ? 0.8 : 1,
            "vuilnis" => Between(6, 12) ? 3 : Between(12, 16) ? 0.6 : 0.05,
            "van" or "truck" or "container" or "oplegger" or "verhuis" or "tankoplegger" or "dieplader" or "koeloplegger" or "zeiloplegger" =>
                Between(6, 17) ? 1.6 : Between(22, 5) ? 0.25 : 0.8,
            "tokkie" => Between(20, 3) ? 2.5 : Between(5, 12) ? 0.4 : 1,
            "sport" => Between(18, 24) ? 1.5 : 1,
            "cashvan" => Between(8, 16) ? 1 : 0.1,
            "hatch" or "wagon" => Between(7, 9) || Between(16, 18) ? 1.3 : 1,
            _ => 1,
        };
    }

    private static string Bike(ref Rolls random, int profile, int hour)
    {
        var (bakfiets, old) = FleetData.BikeShares[profile];
        // delivery riders come out at dinner time
        if (random.Next() < (hour is >= 17 and < 21 ? 0.12 : 0.04)) return "bezorgfiets";
        if (random.Next() < bakfiets) return "bakfiets";
        if (random.Next() < old) return "barrel";
        var roll = random.Next();
        if (roll < 0.12) return "fatbike";
        if (roll < 0.15) return "racefiets";
        if (roll < 0.18) return "mtb";
        return Bikes[random.Index(Bikes.Length)];
    }

    private static string Pick(ref Rolls random, (string Name, double Weight)[] table)
    {
        var sum = 0.0;
        foreach (var (_, weight) in table) sum += weight;
        var roll = random.Next() * sum;
        foreach (var (name, weight) in table)
        {
            roll -= weight;
            if (roll < 0) return name;
        }
        return table[0].Name;
    }

    // mulberry32, as the JavaScript game rolls its fleet
    private struct Rolls(uint seed)
    {
        private uint _state = seed;

        public double Next()
        {
            unchecked
            {
                _state += 0x6d2b79f5;
                var t = _state;
                t = (t ^ (t >> 15)) * (t | 1);
                t ^= t + (t ^ (t >> 7)) * (t | 61);
                return (t ^ (t >> 14)) / 4294967296.0;
            }
        }

        public int Index(int length) => Math.Min(length - 1, (int)(Next() * length));
    }
}
