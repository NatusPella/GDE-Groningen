namespace Gde.Ui;

/// <summary>What one player did since the last night in bed (dagstaatbed.js, dagmetingbron.js).</summary>
public sealed class DayTotals
{
    private long? _money;
    private double _metres;
    private int _missions, _achievements;

    public void Mission() => _missions++;
    public void Achievement() => _achievements++;

    /// <summary>The first look at this player's day.</summary>
    public void Begin(long money, double metres) => (_money, _metres, _missions, _achievements) = (money, metres, 0, 0);

    /// <summary>The day that ends now, and the start of the next; null before <see cref="Begin"/>.</summary>
    public (long Money, int Missions, int Achievements, double Km)? Close(long money, double metres)
    {
        var day = _money is { } was ? (money - was, _missions, _achievements, Math.Max(0, metres - _metres) / 1000) : ((long, int, int, double)?)null;
        Begin(money, metres);
        return day;
    }
}
