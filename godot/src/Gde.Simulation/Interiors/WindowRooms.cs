using Gde.CityLife;

namespace Gde.Interiors;

/// <summary>The room the facade shader draws behind a window (ADR 0122). The numbers are those of interior.gdshaderinc.</summary>
public enum WindowRoom { Unknown, Home, Shop, Office, Cafe, Hall }

/// <summary>What stands on the shelves of a shop, or what kind of hall: also the numbers of the shader.</summary>
public enum WindowStyle { Goods, Food, Clothes, Screens, Salon, Flowers, Books }

/// <summary>The light in the building: as the hour has it, all off, or on.</summary>
public enum WindowLight { Hour, Off, On }

/// <summary>What is seen behind the windows of one building. Colours are 0xRRGGBB; zero keeps the shader's own.</summary>
public readonly record struct WindowFront(WindowRoom Room, WindowStyle Style, WindowLight Light, int Wall = 0, int Accent = 0, bool Whole = true)
{
    public int Code => (int)Room + 8 * (int)Style;
}

/// <summary>
/// One rule for the rooms behind the glass and the rooms walked into: both follow from the same kind, variant, seed,
/// palette and clock (#1975). Pure and the same for every player.
/// </summary>
public static class WindowRooms
{
    public static (WindowRoom Room, WindowStyle Style) Of(string kind, string? variant) => kind switch
    {
        "woning" => (WindowRoom.Home, WindowStyle.Goods),
        "horeca" => (WindowRoom.Cafe, WindowStyle.Goods),
        "winkel" => (WindowRoom.Shop, variant switch
        {
            "bakker" or "slager" or "snackbar" => WindowStyle.Food,
            "kleding" or "tweedehands" => WindowStyle.Clothes,
            "elektronica" => WindowStyle.Screens,
            "kapper" => WindowStyle.Salon,
            "bloemist" => WindowStyle.Flowers,
            _ => WindowStyle.Goods,
        }),
        "kantoor" => (WindowRoom.Office, WindowStyle.Goods),
        "bibliotheek" => (WindowRoom.Shop, WindowStyle.Books),
        "publiek" => variant switch
        {
            "hotel" => (WindowRoom.Home, WindowStyle.Goods),
            "apotheek" => (WindowRoom.Shop, WindowStyle.Goods),
            "museum" or "borg" or "bios" + "coop" or "sportschool" or "brandweer" => (WindowRoom.Hall, WindowStyle.Goods),
            _ => (WindowRoom.Office, WindowStyle.Goods),
        },
        "kerk" or "station" or "garage" => (WindowRoom.Hall, WindowStyle.Goods),
        _ => (WindowRoom.Unknown, WindowStyle.Goods),
    };

    /// <summary>A home of one household, whose resident the burglary rules know.</summary>
    private static bool OneHousehold(string kind, string? variant) => kind == "woning" && variant is null;

    /// <summary>
    /// A lit window means somebody is awake and the business is open: the single home follows its resident, a business
    /// its hours, a building with many households the share of the hour.
    /// </summary>
    public static WindowLight Light(string kind, string? variant, ulong seed, double hour, bool open, BurglaryRules rules)
    {
        if (OneHousehold(kind, variant)) return rules.NewResident(seed, hour).State == ResidentState.Awake ? WindowLight.On : WindowLight.Off;
        if (kind == "woning" || variant == "hotel") return WindowLight.Hour;
        return open ? WindowLight.On : WindowLight.Off;
    }

    /// <summary>Shops and cafes have homes above them; an office, a church or a library is its whole building.</summary>
    public static bool WholeBuilding(WindowRoom room, WindowStyle style) =>
        room is not (WindowRoom.Shop or WindowRoom.Cafe) || style == WindowStyle.Books;
}
