namespace Gde.Activities;

/// <summary>
/// The strike moment, high or low ball and the wind of a lane (game/js/golfslag.js). After the power is released a mark
/// runs back to the sweet spot and a second press stops it; the distance from the spot is the whole spread, so no chance
/// goes over the network and the same presses give the same stroke everywhere.
/// </summary>
public static class GolfStrike
{
    public const double Duration = 0.9, SweetSpot = 0.16, Clean = 0.14, Yaw = 0.07, Short = 0.12;
    public const double WindGain = 0.2, WindMax = 4.2;

    public enum Loft { Low, Normal, High }

    public static double Window(bool sand, Difficulty difficulty) =>
        (sand ? 0.08 : 0.16) * (difficulty == Difficulty.Relaxed ? 1.5 : difficulty == Difficulty.Hard ? 0.75 : 1);

    public static double Mark(double seconds) => Math.Clamp(1 - seconds / Duration, 0, 1);

    /// <summary>-1 far too early to 1 far too late; no press counts as too late.</summary>
    public static double Deviation(double seconds, double window) =>
        seconds >= Duration ? 1 : Math.Clamp((SweetSpot - Mark(seconds)) / window, -1, 1);

    /// <summary>The turn of the aim and the share of the distance a deviation leaves.</summary>
    public static (double Turn, double Distance) Stroke(double deviation)
    {
        var a = Math.Clamp(deviation, -1, 1);
        var m = Math.Abs(a);
        return (a * Yaw, (m <= Clean ? 1.015 : 1) - Short * m * m);
    }

    /// <summary>Launch angle and the share of the asked distance a ball of this height carries.</summary>
    public static (double Angle, double Carry) Flight(Loft loft) => loft switch
    {
        Loft.Low => (0.4, 1.04),
        Loft.High => (0.86, 0.9),
        _ => (0.62, 1),
    };

    /// <summary>The wind of one lane, the same for every player and every stroke there. Returns speed and direction.</summary>
    public static (double Speed, double Direction) WindOfHole(int hole)
    {
        var random = new Gde.Core.DeterministicRandom(unchecked((ulong)(7919 + hole * 131)));
        return (Math.Round(random.NextDouble() * WindMax, 1), Math.Round(random.NextDouble() * Math.Tau, 2));
    }

    /// <summary>Acceleration of the ball while it flies.</summary>
    public static (double X, double Y) WindPush(int hole)
    {
        var (speed, direction) = WindOfHole(hole);
        return (Math.Cos(direction) * speed * WindGain, Math.Sin(direction) * speed * WindGain);
    }

    /// <summary>The club the board names: a putter on the green, a sand iron from a bunker, else an iron.</summary>
    public static string Club(bool green, bool sand) => green ? "putter" : sand ? "sand" : "iron";
}

/// <summary>
/// Turns of a golf game with more players (game/js/golfbeurt.js): farthest from the cup plays, and on a new tee the best
/// of the last hole has the honour. One table per contest; a player who leaves simply drops out of it.
/// </summary>
public sealed class GolfTurns
{
    private sealed class Seat
    {
        public required Gde.Core.PlayerId Id;
        public double Distance = double.PositiveInfinity;
        public readonly List<int> Card = [];
    }

    private readonly List<Seat> _seats = [];
    private Gde.Core.PlayerId _honour;

    public void Join(Gde.Core.PlayerId player)
    {
        if (_seats.Count == 0) _honour = player;
        _seats.Add(new Seat { Id = player });
    }

    public void Leave(Gde.Core.PlayerId player)
    {
        _seats.RemoveAll(s => s.Id == player);
        if (_honour == player && _seats.Count > 0) _honour = _seats[0].Id;
    }

    /// <summary>Whose turn it is, or null when nobody has a hole left.</summary>
    public Gde.Core.PlayerId? Current(int holes)
    {
        Seat? best = null;
        var lowest = int.MaxValue;
        foreach (var s in _seats)
            if (s.Card.Count < holes) lowest = Math.Min(lowest, s.Card.Count);
        foreach (var s in _seats)
        {
            if (s.Card.Count != lowest || s.Card.Count >= holes) continue;
            // on the tee the honour decides, later the farthest ball
            if (best is null || (double.IsPositiveInfinity(s.Distance) && s.Id == _honour) || s.Distance > best.Distance) best = s;
        }
        return best?.Id;
    }

    public void Struck(Gde.Core.PlayerId player, double distanceToCup)
    {
        if (_seats.Find(s => s.Id == player) is { } seat) seat.Distance = distanceToCup;
    }

    public void HoleDone(Gde.Core.PlayerId player, int strokes)
    {
        if (_seats.Find(s => s.Id == player) is not { } seat) return;
        seat.Card.Add(strokes);
        seat.Distance = double.PositiveInfinity;
        var hole = seat.Card.Count - 1;
        if (_seats.Exists(s => s.Card.Count <= hole)) return;
        // the honour stays unless someone did better
        var winner = _seats.Find(s => s.Id == _honour) ?? _seats[0];
        foreach (var s in _seats)
            if (s.Card[hole] < winner.Card[hole]) winner = s;
        _honour = winner.Id;
    }
}
