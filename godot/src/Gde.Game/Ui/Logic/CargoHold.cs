namespace Gde.Ui;

public enum HoldKind { None, Van, CashVan, FoodVan, Ambulance, Truck, Trunk }

/// <summary>A thing in the load space as seen from behind: across (to the right), up, how far it sticks out and its size.</summary>
public readonly record struct HoldBox(float X, float Y, float Depth, float Wide, float High, uint Colour);

/// <summary>What one sees in the open back of a vehicle (game/js/vrachtruimte.js); the same for everyone.</summary>
public static class CargoHold
{
    public static HoldKind KindOf(string id, bool truck, bool car) =>
        id is "klusbus" or "pakezel" or "bezorgbus" or "wendbus" or "klusbus-ladders" ? HoldKind.Van
        : id == "poen" ? HoldKind.CashVan : id == "fjordfrituur" ? HoldKind.FoodVan : id == "ambulance" ? HoldKind.Ambulance
        : truck && !id.StartsWith("vrachttrekker", StringComparison.Ordinal) && id != "tankwagen" ? HoldKind.Truck
        : car && id is not ("quad" or "laadbak" or "akkerbaas" or "trekkerlimo") ? HoldKind.Trunk : HoldKind.None;

    /// <summary>The floor of the opening and its height above the ground.</summary>
    public static (float Sill, float High) Opening(HoldKind kind) => kind switch
    {
        HoldKind.Truck => (0.95f, 2.5f), HoldKind.Trunk => (0.62f, 0.55f), _ => (0.6f, 1.35f),
    };

    public static List<HoldBox> Boxes(HoldKind kind, float width, long seed)
    {
        var list = new List<HoldBox>();
        if (kind == HoldKind.None) return list;
        var (sill, high) = Opening(kind);
        var half = width / 2 - 0.12f;
        var h = (uint)seed * 2654435761u | 1;
        float Next() => ((h = h * 1664525u + 1013904223u) >> 8 & 0xff) / 255f;
        uint[] colours = kind switch
        {
            HoldKind.CashVan => [0x66707c, 0x66707c, 0xd9b23a], HoldKind.FoodVan => [0xaaa9a2, 0xe8eef2, 0xc4483a],
            HoldKind.Ambulance => [0xe2ded2, 0x4f8494, 0xa8453a], HoldKind.Trunk => [0x7d6048, 0xa8825a, 0x878b72],
            _ => [0xa8825a, 0xc0a071, 0x7f8f68, 0x8a6844],
        };
        var rows = kind == HoldKind.Truck ? 3 : kind == HoldKind.Trunk ? 1 : 2;
        for (var row = 0; row < rows; row++)
            for (var x = -half; x < half - 0.2f;)
            {
                var wide = Math.Min(0.28f + Next() * 0.3f, half - x);
                var tall = Math.Min(high / rows * (0.45f + Next() * 0.45f), high / rows - 0.02f);
                // not every spot is filled, the floor row always
                if (row == 0 || Next() > 0.3f) list.Add(new(x + wide / 2, sill + row * high / rows + tall / 2, 0.06f + Next() * 0.16f, wide - 0.04f, tall, colours[(int)(Next() * (colours.Length - 0.01f))]));
                x += wide;
            }
        return list;
    }
}
