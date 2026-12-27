namespace Gde.CityLife;

public enum Swing { None, Hit, Early, Late, Wrong }

/// <summary>
/// The lesson of the ball machine (balles.js): six balls, swing while the ball is in the green zone, and hold run for
/// the lob. It runs on the screen of who takes the lesson, so it feels the same for a guest as for the host.
/// </summary>
public sealed class TennisLesson
{
    public const int Balls = 6, Good = 4;
    public const double Flight = 1.25, Pause = 0.7, Start = 2.4, ZoneFrom = 0.78, ZoneTo = 0.98, LobBall = 5;
    private double _time = -Start;
    private bool _swung;

    public int Ball { get; private set; }
    public int Hits { get; private set; }
    public Swing Last { get; private set; }
    public bool Done => Ball >= Balls;
    /// <summary>How far the ball is on its way (1 is at the player), or below zero while the next one is coming.</summary>
    public double Progress => _time < 0 ? -1 : _time / Flight;
    public bool Lob => Ball == LobBall;

    public void Tick(double delta)
    {
        if (Done) return;
        _time += delta;
        if (_time / Flight <= 1.08) return;
        if (!_swung) Last = Swing.Late;
        Next();
    }

    public void Swung(bool running)
    {
        if (Done || _swung || _time < 0) return;
        var k = _time / Flight;
        _swung = true;
        Last = k < ZoneFrom ? Swing.Early : k > ZoneTo ? Swing.Late : running != Lob ? Swing.Wrong : Swing.Hit;
        if (Last == Swing.Hit) Hits++;
        Next();
    }

    private void Next()
    {
        Ball++;
        _time = -Pause;
        _swung = false;
    }
}
