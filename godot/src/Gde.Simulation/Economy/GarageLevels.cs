namespace Gde.Economy;

/// <summary>
/// Not every workshop has everything (tuningoffer.js): a level from 1 to 3 per workshop, fixed by where it stands, and a
/// tier per part, from its price. A part above the level of the workshop is shown but locked.
/// </summary>
public static class GarageLevels
{
    public const int Most = 3;

    public static int Of(double x, double y)
    {
        var mix = unchecked((uint)((int)Math.Round(x) * 374761393 + (int)Math.Round(y) * 668265263));
        mix = unchecked((mix ^ (mix >> 13)) * 1274126177);
        var h = (mix ^ (mix >> 16)) % 100;
        return h < 35 ? 1 : h < 80 ? 2 : 3;
    }

    public static int Tier(int price) => price >= 60 ? 2 : price >= 35 ? 1 : 0;

    /// <summary>Colours and the standard part are done everywhere.</summary>
    public static bool Offers(int level, LookCatalog catalog, string field, string value) =>
        catalog.IsStock(field, value) || !catalog.Options.ContainsKey(field) || Tier(catalog.PriceOf(field, value)) + 1 <= level;
}
