namespace Gde.World;

/// <summary>What grows on a piece of ground, in the order of what wins where areas overlap.</summary>
public enum GreenKind : byte { None, Bare, Field, Pasture, Orchard, Verge, Bank, Meadow, Lawn, Park, Forest, DogPark, Garden, Cemetery, Blocked }

/// <summary>How a kind of ground grows (game/js/grass.js KINDS): tufts and shrubs per square metre before quality,
/// the share of dry, mossy and worn patches, litter, mowing and wildness.</summary>
public readonly record struct Growth(float Tuft, float Flower, float Shrub, float Dry, float Moss, float Worn, float Litter, float Mow, float Wild);

/// <summary>
/// The vertex colours (0xRRGGBB) the baker paints green ground with. The game reads them back to know what grows there,
/// so both take them from here.
/// </summary>
public static class GreenKinds
{
    public const int Land = 0x939679, FieldColour = 0xa89058, PastureColour = 0x83a250, OrchardColour = 0x749048, VergeColour = 0x5f7a3c,
        BankColour = 0x56663c, MeadowColour = 0x87a04e, LawnColour = 0x6f934a, ParkColour = 0x6f9a46, ForestColour = 0x4f6b34,
        DogParkColour = 0x8a9a5c, GardenColour = 0x7a9a58, CemeteryColour = 0x66804c;

    public static GreenKind Of(int rgb) => rgb switch
    {
        Land => GreenKind.Bare,
        FieldColour => GreenKind.Field,
        PastureColour => GreenKind.Pasture,
        OrchardColour => GreenKind.Orchard,
        VergeColour => GreenKind.Verge,
        BankColour => GreenKind.Bank,
        MeadowColour => GreenKind.Meadow,
        ParkColour => GreenKind.Park,
        ForestColour => GreenKind.Forest,
        DogParkColour => GreenKind.DogPark,
        GardenColour => GreenKind.Garden,
        CemeteryColour => GreenKind.Cemetery,
        _ => GreenKind.Lawn,
    };

    public static Growth Grows(GreenKind kind) => kind switch
    {
        GreenKind.Meadow => new(3.6f, 0.5f, 0.002f, 0.9f, 0.3f, 0.05f, 0, 0, 1),
        GreenKind.Pasture => new(2.6f, 0.15f, 0, 0.7f, 0.3f, 0.1f, 0, 0.1f, 0.6f),
        GreenKind.Orchard => new(1.8f, 0.2f, 0, 0.5f, 0.4f, 0.1f, 0, 0.4f, 0.4f),
        GreenKind.Verge => new(1.8f, 0.08f, 0, 0.55f, 0.4f, 0.2f, 0, 0.35f, 0.5f),
        GreenKind.Bank => new(1.8f, 0.05f, 0.004f, 0.3f, 0.6f, 0.1f, 0, 0, 0.85f),
        GreenKind.Lawn => new(1.8f, 0.08f, 0, 0.55f, 0.5f, 0.2f, 0, 0.6f, 0.2f),
        GreenKind.Park => new(1.3f, 0.05f, 0, 0.45f, 0.6f, 0.3f, 0, 0.8f, 0.08f),
        GreenKind.Forest => new(0.9f, 0, 0.05f, 0.1f, 1, 0.15f, 1, 0, 0.15f),
        GreenKind.DogPark => new(1, 0.03f, 0, 0.8f, 0.3f, 0.75f, 0, 0.2f, 0.1f),
        GreenKind.Garden => new(1.4f, 0.12f, 0.01f, 0.35f, 0.5f, 0.15f, 0, 0.7f, 0.15f),
        GreenKind.Cemetery => new(0.7f, 0.02f, 0.006f, 0.2f, 0.6f, 0.05f, 0.15f, 1, 0),
        // ground no map knows: most city grass (verges, courtyards, park fields) is this, and so are bare yards. Short
        // mown grass that the game shows only where the aerial photo is green (GreenScatter.WhereGreen).
        GreenKind.Bare => new(2.2f, 0, 0, 0.5f, 0.4f, 0.2f, 0, 0.65f, 0.1f),
        _ => default,
    };
}
