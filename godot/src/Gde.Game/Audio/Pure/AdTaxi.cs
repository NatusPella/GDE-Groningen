namespace Gde.Game.Audio;

/// <summary>
/// Now and then one of the cars around this player is the advertising taxi of an invented firm (game/js/reklametaxi.js):
/// when it starts, which car it is, how long it shouts and which slogan is next. Each player has their own.
/// </summary>
public sealed class AdTaxi(Func<double> random)
{
    public const double Near = 45, Far = 130, Gone = 190;
    public const int Slogans = 8;

    private double _wait = -1, _left, _nextSlogan;

    /// <summary>The car that carries the sign, or null.</summary>
    public long? Car { get; private set; }

    /// <summary>Which slogan is being shouted, or -1 before the first.</summary>
    public int Slogan { get; private set; } = -1;

    private double Between(double from, double to) => from + (to - from) * random();

    public void Update(double delta, IReadOnlyList<(long Id, double Distance)> cars, bool quiet)
    {
        if (_wait < 0) _wait = Between(180, 300);
        if (Car is { } car)
        {
            var at = -1.0;
            foreach (var (id, distance) in cars)
                if (id == car) at = distance;
            if ((_left -= delta) <= 0 || at < 0 || at > Gone || !quiet) Stop();
            else if ((_nextSlogan -= delta) <= 0) (Slogan, _nextSlogan) = ((Slogan + 1) % Slogans, Between(7, 10));
            return;
        }
        if ((_wait -= delta) > 0 || !quiet) return;
        foreach (var (id, distance) in cars)
        {
            if (distance is < Near or > Far) continue;
            (Car, _left, _nextSlogan, Slogan) = (id, Between(35, 55), 1.5, (int)(random() * Slogans) - 1);
            return;
        }
    }

    private void Stop() => (Car, Slogan, _wait) = (null, -1, Between(150, 330));
}
