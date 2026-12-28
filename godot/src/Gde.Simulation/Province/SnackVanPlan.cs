namespace Gde.Province;

public enum VanOwner : byte { Own, Employee, Rival }

/// <summary>A wagon standing on a pitch.</summary>
public readonly record struct VanSite(string Spot, VanOwner Owner, double X, double Y);

/// <summary>Which snack wagons are drawn (game/js/snackvanplan.js): the nearest five, with some slack at the edge.</summary>
public static class SnackVanPlan
{
    public const double SpawnReach = 260, DropReach = 340;
    public const int Most = 5;

    public static void Pick(IReadOnlyList<VanSite> sites, double x, double y, IReadOnlyCollection<VanSite> shown, List<VanSite> into)
    {
        into.Clear();
        foreach (var s in sites)
            if (Distance(s, x, y) <= (shown.Contains(s) ? DropReach : SpawnReach)) into.Add(s);
        into.Sort((a, b) => Distance(a, x, y).CompareTo(Distance(b, x, y)) is var c && c != 0 ? c : string.CompareOrdinal(a.Spot, b.Spot));
        if (into.Count > Most) into.RemoveRange(Most, into.Count - Most);
    }

    private static double Distance(VanSite s, double x, double y) => Math.Sqrt((s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y));

    /// <summary>A fixed quarter turn per pitch.</summary>
    public static double Heading(string spot) => Pedestrians.Crowds.Seed(spot) % 4 * (Math.PI / 2);
}
