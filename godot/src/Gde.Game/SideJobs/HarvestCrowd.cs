using Gde.Core;
using Gde.Game.Characters;
using Gde.SideJobs;

namespace Gde.Game.SideJobs;

/// <summary>
/// Two weighers and a few colleagues wait at the beet heap (akte2_plan.js): a small ring with an opening to drive in by.
/// Everybody of the shift sees them where the shift delivers.
/// </summary>
public static class HarvestCrowd
{
    private const long Ids = 1L << 44;

    public static void Fill(CharacterRenderer people, SideJobView view, Func<double, double, double> ground)
    {
        if (!view.Job.Contains("bieten", StringComparison.Ordinal) || view.Marker is not { } heap) return;
        for (var i = 0; i < 6; i++)
        {
            // from a third of the circle on: the first part stays open
            var angle = 1.3 + i * 0.75;
            double x = heap.X + Math.Cos(angle) * 8, y = heap.Y + Math.Sin(angle) * 8;
            people.Set(Ids + i, new WorldPos(x, y, ground(x, y)), angle + Math.PI, 0, 41 + i * 7,
                action: i % 3 == 0 ? CharacterAction.Wave : i % 3 == 1 ? CharacterAction.Talk : CharacterAction.Clap);
        }
    }
}
