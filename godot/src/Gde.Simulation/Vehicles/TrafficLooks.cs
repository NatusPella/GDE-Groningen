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

    public static string Model(bool bicycle, int variant)
    {
        var v = variant & 0x7fffffff;
        return bicycle ? Bikes[v % Bikes.Length] : Cars[v % Cars.Length];
    }

    public static int Paint(string model, int variant) => model == "taxi" ? 2 : 1 + (variant & 0x7fffffff) / 16 % Paints.Length;
}
