namespace Gde.Game.Driving;

/// <summary>How high the camera behind a swimmer has to hang to look over the bank or the quay.</summary>
public static class BankSight
{
    private const float OverGround = 1.2f, OverEdge = 0.25f;

    /// <param name="pivot">What the camera looks at.</param>
    /// <param name="ground">The land height at the camera.</param>
    /// <param name="land">The land heights along the arm, evenly from just behind the pivot to the camera; null over water.</param>
    /// <param name="flat">The length of the arm over the ground: the camera rises at most that far over the pivot.</param>
    public static float Height(float pivot, float ground, IReadOnlyList<float?> land, float flat)
    {
        // the slope of a bank runs on into the water, which the land height does not know: never skim along it
        var height = ground + OverGround;
        for (var i = 0; i < land.Count; i++)
            if (land[i] is { } top)
                height = Math.Max(height, pivot + (top + OverEdge - pivot) * land.Count / (i + 1));
        return Math.Min(height, Math.Max(ground + OverGround, pivot + flat));
    }
}
