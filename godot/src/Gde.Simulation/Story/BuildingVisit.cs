namespace Gde.Story;

/// <summary>What has to happen inside: be there, stay a while, or stand by a piece of the furnishing.</summary>
public enum VisitAim { Inside, Stay, Near }

/// <summary>
/// A task that plays inside a building (game/js/pandopdracht.js): go in, do the thing, and walk out again when asked.
/// Pure: the story world says where the player is.
/// </summary>
public sealed class BuildingVisit
{
    public const double InsideSeconds = 0.6, StaySeconds = 8, NearSeconds = 1, NearRadius = 1.6;

    private bool _done;
    private double _held;

    public bool Leaving => _done;

    /// <summary>One step; true when the task is finished.</summary>
    public bool Step(VisitAim aim, double seconds, bool leave, bool inside, bool near, double delta)
    {
        if (_done) return !inside;
        if (!inside)
        {
            _held = 0;
            return false;
        }
        var counts = aim != VisitAim.Near || near;
        _held = counts ? _held + delta : Math.Max(0, _held - delta * 0.5);
        var needed = aim switch { VisitAim.Stay => seconds > 0 ? seconds : StaySeconds, VisitAim.Near => seconds > 0 ? seconds : NearSeconds, _ => InsideSeconds };
        if (_held < needed) return false;
        _done = true;
        return !leave;
    }
}
