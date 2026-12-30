namespace Gde.Cutscenes;

/// <summary>How somebody in a film holds a thing.</summary>
public enum CarryHold
{
    /// <summary>A load in both hands before the chest.</summary>
    Both,
    /// <summary>A bag, a case or a bucket hanging from a lowered hand.</summary>
    Hanging,
    /// <summary>A small thing in one raised hand.</summary>
    Hand,
}

public static class Carrying
{
    public static CarryHold Of(string kind) => kind switch
    {
        "tas" or "aktetas" or "koffer" or "jerrycan" or "emmer" or "koeienbel" or "gitaarkoffer" or "melkbus" => CarryHold.Hanging,
        "klembord" or "briefje" or "map" or "stempel" or "tablet" or "theekop" or "wijnglas" or "bierglas" or "pinpas"
            or "bierviltje" or "kaars" or "zakhorloge" or "handschoen" or "klomp" or "mosterdpot" => CarryHold.Hand,
        _ => CarryHold.Both,
    };
}
