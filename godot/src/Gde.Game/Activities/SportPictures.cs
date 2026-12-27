using Gde.Activities;
using Godot;

namespace Gde.Game.Activities;

/// <summary>The drawings of the vault and the arrow towards the runaway cow.</summary>
internal static class SportPictures
{
    private static readonly Color Grass = new(0.18f, 0.4f, 0.2f, 0.92f), Water = new(0.1f, 0.3f, 0.5f, 0.92f),
        Accent = new(1f, 0.78f, 0.15f), Red = new(0.85f, 0.2f, 0.15f);

    public static void Fierljep(Painter p, FierljepRun run)
    {
        p.Back(new Color(0.45f, 0.65f, 0.85f, 0.92f));
        p.Rect(0, 0.75, 0.25, 0.25, Grass);
        p.Rect(0.25, 0.8, 0.5, 0.2, Water);
        p.Rect(0.75, 0.75, 0.25, 0.25, Grass);
        var at = run.Phase switch { VaultPhase.Run => 0.12, VaultPhase.Grab => 0.24, VaultPhase.Climb => 0.45, _ => 0.8 };
        p.Line(0.45, 0.85, at, 0.45, new Color(0.45f, 0.3f, 0.15f), 6);
        p.Dot(at, 0.45, 10, Red);
        // the sweet spot is the middle
        p.Bar(0.3, 0.15, 0.4, run.Needle, Accent);
        p.Line(0.5, 0.13, 0.5, 0.21, Colors.White);
    }

    public static void Arrow(Painter p, double dx, double dy)
    {
        var length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 1) return;
        var (ux, uy) = (dx / length, dy / length);
        p.Line(0.5 - ux * 0.08, 0.1 + uy * 0.08, 0.5 + ux * 0.08, 0.1 - uy * 0.08, Accent, 8);
        p.Dot(0.5 + ux * 0.08, 0.1 - uy * 0.08, 9, Accent);
    }
}
