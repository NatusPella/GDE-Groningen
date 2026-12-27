namespace Gde.Vehicles;

/// <summary>
/// Which model and paint a nameless vehicle of the street gets. Shared by the drawing of the traffic and by a
/// car that is taken out of it or parked, so it looks the same before and after.
/// </summary>
public static class TrafficLooks
{
    public static readonly string[] Cars = ["mug", "knakker", "pienter", "statig", "kanselier", "koopman", "landjonker", "wervelwind", "klusbus", "roestbak", "laadbak", "taxi"];
    public static readonly string[] Bikes = ["stadsfiets", "omafiets", "transportfiets", "stadsfiets", "fatbike", "bakfiets"];

    /// <summary>0xRRGGBB. <see cref="Vehicle.Paint"/> counts from 1 in this list; 0 is the model's own colour.</summary>
    public static readonly int[] Paints = [0xc7c9cc, 0x23262a, 0xe8e6e0, 0x4a4d52, 0x5a7392, 0xa3473f, 0x6e937c, 0xb93a32, 0x1d4f9c, 0xc9a227];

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

    public static string Model(bool bicycle, int variant)
    {
        var v = variant & 0x7fffffff;
        return bicycle ? Bikes[v % Bikes.Length] : Cars[v % Cars.Length];
    }

    public static int Paint(string model, int variant) => model == "taxi" ? 2 : 1 + (variant & 0x7fffffff) / 16 % Paints.Length;
}
