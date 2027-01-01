using System.Globalization;

namespace Gde.Economy;

public enum TowerLayout { Studio, TwoRoom, Corner, Penthouse }

/// <summary>One apartment of the home tower. The number is the floor times 100 plus the door on that floor.</summary>
public sealed record TowerFlat(int Number, int Floor, TowerLayout Layout)
{
    public string Key => Tower.KeyPrefix + Number.ToString(CultureInfo.InvariantCulture);
    public int Rooms => Layout switch { TowerLayout.Studio => 1, TowerLayout.Penthouse => 2, _ => 3 };
    public int M2 => Layout switch { TowerLayout.Studio => 35, TowerLayout.TwoRoom => 65, TowerLayout.Corner => 85, _ => 110 };
    public int RentPerDay => 29 + Floor + (Layout == TowerLayout.Studio ? -5 : Layout == TowerLayout.Penthouse ? 3 : 0);
}

/// <summary>
/// The apartments of House of Groningen, the tower where the game starts (#1556, after game/js/flatbuilding.js):
/// twenty two floors of eight flats (owner, 31-12). The same list for every player, so nothing of it is saved.
/// </summary>
public static class Tower
{
    public const string KeyPrefix = "tower:";
    public const int Floors = 22, PerFloor = 8;
    /// <summary>The lobby door, in world metres.</summary>
    public const double LobbyX = -1286.48, LobbyY = -1068.6;

    public static IReadOnlyList<TowerFlat> All { get; } = Make();

    public static IEnumerable<TowerFlat> OnFloor(int floor) => All.Where(f => f.Floor == floor);

    public static TowerFlat? Find(int number) => All.FirstOrDefault(f => f.Number == number);

    public static TowerFlat? Parse(string key) =>
        key.StartsWith(KeyPrefix, StringComparison.Ordinal) && int.TryParse(key.AsSpan(KeyPrefix.Length), CultureInfo.InvariantCulture, out var n) ? Find(n) : null;

    /// <summary>Which apartment one of the four flats of the start is.</summary>
    public static int NumberOfStart(string startHome) => startHome switch { "galerij" => 301, "hoek" => 703, "dak" => 1203, _ => 1103 };

    public static HomeOffer Offer(TowerFlat flat) =>
        new(flat.Key, true, "apartments", "Paddepoel", flat.M2, flat.Rooms, flat.RentPerDay * 1000, flat.RentPerDay, LobbyX, LobbyY);

    private static TowerFlat[] Make()
    {
        var flats = new List<TowerFlat>();
        for (var floor = 1; floor <= Floors; floor++)
        {
            for (var door = 0; door < PerFloor; door++)
            {
                var number = floor * 100 + door + 1;
                var layout = number == NumberOfStart("dak") ? TowerLayout.Penthouse
                    : number == NumberOfStart("hoek") || number != NumberOfStart("toren") && door % 4 == 3 ? TowerLayout.Corner
                    : number == NumberOfStart("toren") || number == NumberOfStart("galerij") || (floor * 7 + door * 3) % 5 > 1 ? TowerLayout.TwoRoom
                    : TowerLayout.Studio;
                flats.Add(new TowerFlat(number, floor, layout));
            }
        }
        return [.. flats];
    }
}
