using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Story;

namespace Gde.Game.Feedback;

/// <summary>
/// The small pushes in the back of the JavaScript game, engine free and for the local player only: the clock that is
/// nearly out (tijdwaarschuwing), the reminder of a goal left lying (storyremind.js), the milestones of the van
/// (storymilestones.js) and the farm rules of Tessa (tessarules.js). Nothing goes over the net: each game works these
/// out for its own player from the events and the story state it already has.
/// </summary>
public sealed class Nudges
{
    private static readonly double[] WarnAt = [30, 10];
    private static readonly double[] RemindAt = [300, 900, 1800];

    private double? _clock;
    private string? _step;
    private double _idle;
    private int _reminded;

    public PlayerId Me { get; set; }

    /// <summary>The threshold (30 or 10 seconds) the clock just passed, else 0. Null is no clock.</summary>
    public int TimeWarning(double? left)
    {
        var before = _clock;
        _clock = left;
        if (before is not { } prev || left is not { } now || now <= 0 || now >= prev || !double.IsFinite(prev)) return 0;
        for (var i = WarnAt.Length - 1; i >= 0; i--)
            if (prev > WarnAt[i] && now <= WarnAt[i]) return (int)WarnAt[i];
        return 0;
    }

    /// <summary>
    /// The number (0 to 2) of the reminder that is due for the step that lies, else -1. The count starts again when the
    /// step changes and stands still while the player is busy with it.
    /// </summary>
    public int Remind(string? step, bool busy, double delta)
    {
        if (step != _step) (_step, _idle, _reminded) = (step, 0, 0);
        if (step is null || busy) return -1;
        _idle += delta;
        if (_reminded >= RemindAt.Length || _idle <= RemindAt[_reminded]) return -1;
        return _reminded++;
    }

    /// <summary>A distance as a reminder says it: whole metres up to a kilometre, then kilometres with one decimal.</summary>
    public static string Distance(double metres) => metres < 1000 ? $"{Math.Round(metres / 10) * 10:0} meter"
        : (metres / 1000).ToString("0.#", DutchCulture.Culture) + " kilometer";

    /// <summary>The text of the milestone of the van that comes with a finished step, or null.</summary>
    public static TextKey? Milestone(string step) => step switch
    {
        // the idea of the van waits for the first mission: the opening itself is no milestone
        "M01" => new("nudges.van.idea"),
        "M08" => new("nudges.van.menu"),
        "M13" => new("nudges.van.spot"),
        "M20" => new("nudges.van.team"),
        "M22" => new("nudges.van.name"),
        "M26" => new("nudges.van.pitch"),
        "F4" => new("nudges.van.gerda"),
        "M30" => new("nudges.van.chain"),
        _ => null,
    };

    /// <summary>
    /// The rule Tessa thinks of at this moment, as the id of a first time (said once per player and device), or null.
    /// </summary>
    public string? FarmRule(IEvent happened, bool tessa) => !tessa ? null : happened switch
    {
        ParcelBought e when e.Player == Me => "tessa-perceel",
        CropDelivered e when e.Player == Me => "tessa-oogst",
        _ => null,
    };
}
