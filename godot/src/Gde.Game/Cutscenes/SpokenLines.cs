namespace Gde.Cutscenes;

/// <summary>
/// Where a scene without a film is: which line is up and how long it still has. A press of the skip key goes to
/// the next line; it takes one press per line to get through, never the whole scene at once (#1341).
/// </summary>
public struct SpokenLines
{
    private int _line;
    private double _left;

    public static SpokenLines Start() => new() { _line = -1 };

    /// <summary>Takes the line that is up back, so it is said again from the start after <paramref name="gap"/> seconds.</summary>
    public void Rewind(double gap = 0.25)
    {
        if (_line < 0) return;
        _line--;
        _left = gap;
    }

    /// <summary>The line that is up is done with.</summary>
    public void Hurry() => _left = 0;

    /// <summary>The index of a line to show now, -1 while one is up, <paramref name="count"/> once the scene is over.</summary>
    public int Step(double delta, int count, Func<int, double> seconds)
    {
        _left -= delta;
        if (_left > 0) return -1;
        if (++_line >= count) return count;
        _left = seconds(_line);
        return _line;
    }
}
