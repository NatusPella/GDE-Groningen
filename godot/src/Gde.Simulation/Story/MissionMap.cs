namespace Gde.Story;

public enum MissionMarkKind : byte { Threat, Pad, Goal, Ring, Rival, Subgoal, Aid }

public readonly record struct MissionMark(MissionMarkKind Kind, double X, double Y);

/// <summary>A circle of the mission that is better stayed out of: a guard's eye, a searchlight, whoever is after you.</summary>
public readonly record struct MissionDisc(double X, double Y, double Radius);

/// <summary>
/// The map layer of one player's running mission (game/js/missionmap.js): what still asks for something, who
/// races or chases, the road being chased along and the nearest garage. Read from what the player already sees,
/// so a guest gets the same and nothing goes over the network. The circle of the stage itself and the points of a
/// route are drawn by the maps already.
/// </summary>
public sealed class MissionMap
{
    public const int MaxMarks = 9;
    private const double AidReach = 600, ThreatRadius = 25, WatchRadius = 8;

    public List<MissionMark> Marks { get; } = [];
    public List<MissionDisc> Danger { get; } = [];
    public IReadOnlyList<PointDef> Road { get; private set; } = [];

    public void Build(StageDef? stage, StoryGuide? guide, IReadOnlyList<PointDef>? road, IEnumerable<PointDef> garages, double x, double y)
    {
        Marks.Clear();
        Danger.Clear();
        Road = stage is null ? [] : road ?? [];
        if (stage is null || stage.Kind == StageKind.Scene) return;
        var signal = stage.Signal?.Split(':')[0];
        if (guide is not null)
        {
            var spot = signal switch { "airgate" => MissionMarkKind.Ring, "landed" => MissionMarkKind.Pad, _ => MissionMarkKind.Subgoal };
            foreach (var s in guide.Spots) Marks.Add(new MissionMark(spot, s.X, s.Y));
            if (guide.Target is { } target) Marks.Add(new MissionMark(MissionMarkKind.Goal, target.X, target.Y));
            foreach (var m in guide.Movers)
                switch (m.Kind)
                {
                    case MoverKind.Rival:
                        Marks.Add(new MissionMark(MissionMarkKind.Rival, m.X, m.Y));
                        break;
                    case MoverKind.Pursuer or MoverKind.Limo:
                        Marks.Add(new MissionMark(MissionMarkKind.Threat, m.X, m.Y));
                        Danger.Add(new MissionDisc(m.X, m.Y, ThreatRadius));
                        break;
                    case MoverKind.Fatbike:
                        Marks.Add(new MissionMark(MissionMarkKind.Threat, m.X, m.Y));
                        break;
                    case MoverKind.Watcher or MoverKind.Light:
                        Danger.Add(new MissionDisc(m.X, m.Y, WatchRadius));
                        break;
                }
        }
        // help on the way, only while something runs
        PointDef? near = null;
        var best = AidReach * AidReach;
        foreach (var g in garages)
        {
            var d = (g.X - x) * (g.X - x) + (g.Y - y) * (g.Y - y);
            if (d < best) (near, best) = (g, d);
        }
        if (near is not null) Marks.Add(new MissionMark(MissionMarkKind.Aid, near.X, near.Y));
        // the most important first, and of one kind the nearest: the small map has room for a few
        Marks.Sort((a, b) => a.Kind != b.Kind ? a.Kind.CompareTo(b.Kind) : Far(a).CompareTo(Far(b)));
        if (Marks.Count > MaxMarks) Marks.RemoveRange(MaxMarks, Marks.Count - MaxMarks);
        double Far(MissionMark m) => (m.X - x) * (m.X - x) + (m.Y - y) * (m.Y - y);
    }
}
