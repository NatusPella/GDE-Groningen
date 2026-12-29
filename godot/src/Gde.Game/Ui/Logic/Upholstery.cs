namespace Gde.Ui;

/// <summary>What lies about in a car besides its seats.</summary>
public enum Clutter { None, Bag, Coat, Crate }

/// <summary>
/// The seat cover and the clutter of one vehicle (game/js/voertuigbekleding.js). It follows from the vehicle's number
/// alone, so every player sees the same bag and nothing has to be sent.
/// </summary>
public static class Upholstery
{
    public static readonly uint[] Covers = [0x2b2d31, 0x5b6069, 0xb3a68c, 0x7a3d30];

    public static (int Cover, Clutter Clutter) Of(long id)
    {
        var h = 2166136261u;
        foreach (var c in id.ToString(System.Globalization.CultureInfo.InvariantCulture)) h = (h ^ c) * 16777619u;
        var r = h / 4 % 5;
        return ((int)(h % (uint)Covers.Length), r < 2 ? Clutter.None : (Clutter)(r - 1));
    }
}
