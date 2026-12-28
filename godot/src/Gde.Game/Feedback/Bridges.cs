namespace Gde.Game.Feedback;

/// <summary>
/// The little scenes between two missions (storybridge.js): after a step a short talk of Tammo and Tessa waits for a
/// quiet moment. For the local player only, never needed to go on, and nothing goes over the net. The scenes are in the
/// story's dialogue files under the same names.
/// </summary>
public sealed class Bridges
{
    public const double Calm = 2.5;

    private string? _due;
    private double _quiet;

    public static string? After(string step) => step switch
    {
        "M01" => "O1", "M05" => "O2", "M06" => "O3", "M08" => "O4", "M10" => "O5", "M13" => "O6",
        "M16" => "O7", "M18" => "O8", "M21" => "O9", "M24" => "O10", "M28" => "O11", "M30" => "O12",
        _ => null,
    };

    public void Completed(string step)
    {
        if (After(step) is { } scene) (_due, _quiet) = (scene, 0);
    }

    /// <summary>The scene to play now, or null. <paramref name="busy"/> is a mission, film, talk, menu or police.</summary>
    public string? Take(bool busy, double delta)
    {
        if (_due is null) return null;
        _quiet = busy ? 0 : _quiet + delta;
        if (_quiet < Calm) return null;
        var scene = _due;
        _due = null;
        return scene;
    }
}
