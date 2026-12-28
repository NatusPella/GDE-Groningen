namespace Gde.Activities;

/// <summary>
/// Two invented figures on the pitch and putt course (golfetiquette.js): Wolfie of the course and Sir Cedric, who plays
/// along on paper. Whoever did best on the last hole has the honour; hitting while Sir Cedric has it earns a remark.
/// Text only, no penalty.
/// </summary>
public sealed class GolfEtiquette
{
    /// <summary>How long Sir Cedric takes for his turn.</summary>
    public const double SirTurn = 3.7;

    public bool SirHasHonour { get; private set; } = true;
    private double _sir;

    /// <summary>Sir Cedric's strokes against par: mostly par or one over.</summary>
    public static int SirScore(double roll) => roll < 0.12 ? -1 : roll < 0.5 ? 0 : roll < 0.85 ? 1 : 2;

    public void Start()
    {
        SirHasHonour = true;
        _sir = 0;
    }

    /// <summary>The remark after a hole, and the honour for the next one.</summary>
    public string AfterHole(int playerToPar, double roll)
    {
        var sir = SirScore(roll);
        if (sir != playerToPar) SirHasHonour = sir < playerToPar;
        _sir = SirHasHonour ? SirTurn : 0;
        return sir == playerToPar ? "equal" : sir < playerToPar ? "sirBetter" : "playerBetter";
    }

    public void Tick(double dt) => _sir = Math.Max(0, _sir - dt);

    /// <summary>A stroke of the player; a key when it was not their turn.</summary>
    public string? Stroke(double roll)
    {
        if (_sir <= 0) return null;
        _sir = 0;
        return roll < 0.5 ? "order" : "still";
    }
}
