using Gde.Core;
using Gde.Economy;

namespace Gde.Game.Feedback;

/// <summary>
/// Says once that a field of one player became ripe (harvestnotice.js): one field gets its own line, several at once one summary.
/// What is ripe at the first look stays quiet, so loading a game announces nothing.
/// </summary>
public sealed class HarvestWatch(FarmSystem farm, PropertySystem property, string startField, PlayerId player)
{
    private readonly HashSet<string> _ripe = new(StringComparer.Ordinal);
    private bool _seen;

    /// <returns>The crops that became ripe since the last look.</returns>
    public List<string> Look(long tick)
    {
        var fresh = new List<string>();
        Check(startField, tick, fresh);
        foreach (var field in property.ParcelsOf(player)) Check(field, tick, fresh);
        if (!_seen)
        {
            _seen = true;
            fresh.Clear();
        }
        return fresh;
    }

    private void Check(string field, long tick, List<string> fresh)
    {
        if (farm.Phase(player, field, tick) != FieldPhase.Ripe) _ripe.Remove(field);
        else if (_ripe.Add(field) && farm.CropOn(player, field) is { } crop) fresh.Add(crop);
    }
}
