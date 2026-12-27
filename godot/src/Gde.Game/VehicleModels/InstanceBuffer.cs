namespace Gde.Game.VehicleModels;

/// <summary>The instance data of a multimesh when it is given more room.</summary>
public static class InstanceBuffer
{
    /// <summary>
    /// The buffer for twice as many instances, with those of <paramref name="held"/> in front. Null when there is
    /// nothing to carry over: the headless renderer keeps no buffer, and it refuses one of any size but its own.
    /// </summary>
    public static float[]? Doubled(float[] held)
    {
        if (held.Length == 0) return null;
        var grown = new float[held.Length * 2];
        held.CopyTo(grown, 0);
        return grown;
    }
}
