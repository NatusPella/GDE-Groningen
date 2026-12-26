using Gde.Activities;

namespace Gde.Game.Activities;

internal enum Line { Idle, Out, Bite }

internal enum Pan { Empty, Cooking, Burnt }

/// <summary>What the rules keep to themselves but the drawing needs, rebuilt from their cues.</summary>
internal sealed class CueState
{
    public Line Line;
    public readonly Pan[] Pans = new Pan[PancakeRun.Pans];
    public int Plate;

    public void Reset()
    {
        Line = Line.Idle;
        Array.Clear(Pans);
        Plate = 0;
    }

    public void Apply(string name, double value)
    {
        var pan = (int)value;
        switch (name)
        {
            case "cast": Line = Line.Out; break;
            case "bite": Line = Line.Bite; break;
            case "early" or "lost" or "catch": Line = Line.Idle; break;
            case "pour": Pans[pan] = Pan.Cooking; break;
            case "scrape" or "raw": Pans[pan] = Pan.Empty; break;
            case "burnt": Pans[pan] = Pan.Burnt; break;
            case "plate" or "golden": Pans[pan] = Pan.Empty; Plate++; break;
            case "served": Plate--; break;
        }
    }
}
