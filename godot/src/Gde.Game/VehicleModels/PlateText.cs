namespace Gde.Game.VehicleModels;

/// <summary>
/// Invented licence plates (kenteken.js, #1694): 'EA-123-O' always has at least two vowels, which no real Dutch plate has.
/// A car picks one of sixteen from its id, so every screen shows the same plate without sending anything.
/// </summary>
public static class PlateText
{
    public const int Columns = 4, Rows = 4, Count = Columns * Rows;
    private const string Vowels = "AEIOU", Consonants = "BDFGHJKLNPRSTVXZ";

    public static int IndexOf(long vehicle) => (int)(Hash((ulong)vehicle) % Count);

    public static string Text(int index)
    {
        var h = Hash((ulong)(index % Count) + 97);
        int Next(int n) => (int)((h = h * 1664525 + 1013904223) >> 8) % n;
        var a = Vowels[Next(5)];
        var b = Next(2) == 1 ? Vowels[Next(5)] : Consonants[Next(Consonants.Length)];
        var digits = 100 + Next(900);
        return $"{a}{b}-{digits}-{Vowels[Next(5)]}";
    }

    private static uint Hash(ulong value)
    {
        var h = 0x811c9dc5u;
        for (var i = 0; i < 8; i++) h = (h ^ (byte)(value >> (i * 8))) * 0x01000193u;
        return h;
    }
}
