using Gde.Activities;
using Godot;

namespace Gde.Game.Activities;

/// <summary>The radar of the pitch in the corner of a football broadcast (game/js/voetbalpresentatie.js).</summary>
public sealed partial class FootballRadar : Control
{
    private static readonly Color Grass = new(0.12f, 0.3f, 0.16f, 0.85f), Line = new(1, 1, 1, 0.55f), Home = new("e8523a"), Away = new("3b6fd1");
    private SceneFrame? _frame;

    public FootballRadar()
    {
        MouseFilter = MouseFilterEnum.Ignore;
        AnchorLeft = AnchorRight = 1;
        AnchorTop = AnchorBottom = 1;
        (OffsetLeft, OffsetRight, OffsetTop, OffsetBottom) = (-150, -20, -230, -30);
        Visible = false;
    }

    public void Show(SceneFrame frame)
    {
        _frame = frame;
        Visible = frame.Kind == SceneKind.Football && frame.Marks.Count > 0;
        if (Visible) QueueRedraw();
    }

    public override void _Draw()
    {
        if (_frame is not { Marks.Count: > 0 } frame) return;
        var (width, length) = (frame.Marks[0].X, frame.Marks[0].Y);
        DrawRect(new Rect2(Vector2.Zero, Size), Grass);
        DrawRect(new Rect2(Vector2.Zero, Size), Line, false, 2);
        DrawLine(new Vector2(0, Size.Y / 2), new Vector2(Size.X, Size.Y / 2), Line, 1.5f);
        DrawArc(Size / 2, Size.X * 0.14f, 0, Mathf.Tau, 24, Line, 1.5f);
        Vector2 At(float x, float y) => new(Size.X * (0.5f + x / width), Size.Y * (0.5f - y / length));
        foreach (var actor in frame.Actors)
        {
            if ((actor.Flags & SceneFlags.Hidden) != 0) continue;
            var at = At(actor.X, actor.Y);
            DrawCircle(at, 4, actor.Team == 0 ? Home : Away);
            if ((actor.Flags & SceneFlags.Mine) != 0) DrawArc(at, 6, 0, Mathf.Tau, 16, Colors.White, 1.5f);
        }
        DrawCircle(At(frame.BallX, frame.BallY), 3, Colors.White);
    }
}
