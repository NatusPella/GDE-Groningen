namespace Gde.Pedestrians;

/// <summary>What place and hour ask of somebody's clothes.</summary>
public enum StreetDress : byte { Town, Village, Chic, Industry, Sporty, Office, Evening }

/// <summary>
/// The dress code goes along in the bits of the look seed above the random ones, so that every screen reads the same one
/// without a field of its own on the network. A seed made elsewhere is simply <see cref="StreetDress.Town"/>.
/// </summary>
public static class StreetDresses
{
    public const int Bits = 20;

    public static int Seed(int random, StreetDress dress) => random | (int)dress << Bits;

    public static StreetDress Of(int seed)
    {
        var code = seed >>> Bits;
        return code <= (int)StreetDress.Evening ? (StreetDress)code : StreetDress.Town;
    }
}
