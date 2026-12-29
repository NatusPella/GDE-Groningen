using Gde.Activities;

namespace Gde.Ui;

public enum PlanDot : byte { Own, Mate, Other, Keeper, Ball, Me }

/// <summary>
/// The floor plan the minimap shows instead of the world inside a match or on the kart track (game/js/localmap.js
/// and localmapvelden.js): metres, x to the right and y down, the middle at zero, the own side attacking upwards.
/// Built from the <see cref="SceneFrame"/>, so a guest sees the same; one instance is filled again every frame.
/// </summary>
public sealed class FieldPlan
{
    public float HalfWidth { get; private set; }
    public float HalfHeight { get; private set; }
    public List<(float X1, float Y1, float X2, float Y2)> Lines { get; } = new(64);
    public List<(float X, float Y, PlanDot Kind)> Dots { get; } = new(32);
    /// <summary>A radius of a centre circle, zero for none.</summary>
    public float Circle { get; private set; }

    private float _turn = 1, _x, _y;

    /// <summary>False when the scene has no floor plan and the world map stays.</summary>
    public bool Build(SceneFrame? frame, double atX, double atY)
    {
        Lines.Clear();
        Dots.Clear();
        (_turn, _x, _y, Circle) = (1, 0, 0, 0);
        if (frame is null) return false;
        switch (frame.Kind)
        {
            case SceneKind.Padel: Padel(frame); return true;
            case SceneKind.Football when frame.Marks.Count > 0: Football(frame); return true;
            case SceneKind.Race when frame.Activity.StartsWith("kart", StringComparison.Ordinal) && frame.Marks.Count > 2: Track(frame, atX, atY); return true;
            default: return false;
        }
    }

    // the court: glass walls, the net across the middle, the two service lines and the line between the boxes
    private void Padel(SceneFrame frame)
    {
        const float w = 5, l = 10, service = 6.95f;
        (HalfWidth, HalfHeight) = (w + 0.6f, l + 0.6f);
        // team 0 plays below zero and attacks upwards
        foreach (var a in frame.Actors)
            if ((a.Flags & SceneFlags.Mine) != 0) _turn = a.Team == 0 ? 1 : -1;
        Box(-w, -l, w, l);
        Line(-w, 0, w, 0);
        Line(-w, service, w, service);
        Line(-w, -service, w, -service);
        Line(0, -service, 0, service);
        People(frame);
        Dots.Add((_turn * frame.BallX, -_turn * frame.BallY, PlanDot.Ball));
    }

    private void Football(SceneFrame frame)
    {
        var mark = frame.Marks[0];
        float w = mark.X / 2, l = mark.Y / 2, goal = mark.Z / 2;
        (HalfWidth, HalfHeight) = (w + 2, l + 2.5f);
        // the own keeper stands at the bottom of the plan
        var mine = -1;
        foreach (var a in frame.Actors)
            if ((a.Flags & SceneFlags.Mine) != 0) mine = a.Team;
        foreach (var a in frame.Actors)
            if (a.Team == mine && (a.Flags & SceneFlags.Special) != 0) _turn = a.Y <= 0 ? 1 : -1;
        Box(-w, -l, w, l);
        Line(-w, 0, w, 0);
        Circle = Math.Min(9.15f, w * 0.4f);
        float area = Math.Min(w * 0.6f, goal + 16.5f), depth = Math.Min(l * 0.32f, 16.5f);
        foreach (var end in (ReadOnlySpan<float>)[-1, 1])
        {
            Line(-area, end * l, -area, end * (l - depth));
            Line(-area, end * (l - depth), area, end * (l - depth));
            Line(area, end * (l - depth), area, end * l);
            Box(-goal, end * l, goal, end * (l + 1.5f));
        }
        People(frame);
        Dots.Add((_turn * frame.BallX, -_turn * frame.BallY, PlanDot.Ball));
    }

    // the circuit alone, north up: the gates joined in driving order, the rivals and you
    private void Track(SceneFrame frame, double atX, double atY)
    {
        float minX = float.MaxValue, maxX = float.MinValue, minY = float.MaxValue, maxY = float.MinValue;
        foreach (var m in frame.Marks)
            (minX, maxX, minY, maxY) = (Math.Min(minX, m.X), Math.Max(maxX, m.X), Math.Min(minY, m.Y), Math.Max(maxY, m.Y));
        (_x, _y) = ((minX + maxX) / 2, (minY + maxY) / 2);
        (HalfWidth, HalfHeight) = ((maxX - minX) / 2 + 12, (maxY - minY) / 2 + 12);
        for (var i = 0; i < frame.Marks.Count; i++)
        {
            var (a, b) = (frame.Marks[i], frame.Marks[(i + 1) % frame.Marks.Count]);
            Lines.Add((a.X - _x, a.Y - _y, b.X - _x, b.Y - _y));
        }
        foreach (var a in frame.Actors) Dots.Add((a.X - _x, a.Y - _y, PlanDot.Other));
        Dots.Add(((float)atX - _x, (float)atY - _y, PlanDot.Me));
    }

    private void People(SceneFrame frame)
    {
        var mine = -1;
        foreach (var a in frame.Actors)
            if ((a.Flags & SceneFlags.Mine) != 0) mine = a.Team;
        foreach (var a in frame.Actors)
        {
            if ((a.Flags & SceneFlags.Hidden) != 0) continue;
            var kind = (a.Flags & SceneFlags.Mine) != 0 ? PlanDot.Me
                : a.Team != mine ? PlanDot.Other
                : (a.Flags & SceneFlags.Special) != 0 ? PlanDot.Keeper : PlanDot.Mate;
            Dots.Add((_turn * a.X, -_turn * a.Y, kind));
        }
    }

    private void Line(float x1, float y1, float x2, float y2) => Lines.Add((_turn * x1, -_turn * y1, _turn * x2, -_turn * y2));

    private void Box(float x1, float y1, float x2, float y2)
    {
        Line(x1, y1, x2, y1);
        Line(x2, y1, x2, y2);
        Line(x2, y2, x1, y2);
        Line(x1, y2, x1, y1);
    }
}
