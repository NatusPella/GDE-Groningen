using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Football;

/// <summary>A share in a club with what was paid for it and the stands built with it (game/js/voetbalclub_bezit.js).</summary>
public sealed class ClubShare
{
    public int Percent;
    public long Paid;
    /// <summary>One bit per stand of <see cref="FootballCareerSystem.Stands"/>.</summary>
    public int Built;
}

public sealed record BuyClubShare(PlayerId Player, string Club, int Percent) : ICommand;
public sealed record SellClubShare(PlayerId Player, string Club) : ICommand;
public sealed record BuildClubStand(PlayerId Player, string Club, int Stand) : ICommand;
public sealed record ClubDividend(PlayerId Player, long Amount) : IEvent;

/// <summary>
/// Shares in clubs as a quiet income: every league round pays 1.35% of what was paid, up to 40% more or less with the
/// club's place, plus the tickets of the extra seats, minus tax. Each player their own shares; a stadium is built on
/// by one player only.
/// </summary>
public sealed partial class FootballCareerSystem
{
    public static readonly int[] ShareSteps = [10, 25, 51, 100];
    public static readonly (long Price, int Seats)[] Stands = [(120 * 700, 400), (300 * 700, 1200), (700 * 700, 3000)];
    public const int StandMinPercent = 51;
    private const double Tax = 0.001 * 3, Yield = 0.0045 * 3, Swing = 0.4, Kept = 0.25, TicketPerSeat = 2.5;
    private static readonly TextKey ShareMoney = new("football.money.share"), DividendMoney = new("football.money.dividend");

    bool IFootballFixtures.Offside(PlayerId player) => Career(player)?.Offside == true;

    public bool SharesOpen(FootballCareer c) => c.Shares.Count > 0 || c.Trainer || c.Owned is not null || c.Season >= CoachFromSeason;

    public long SharePrice(FootballCareer c, string club, int percent) =>
        (long)Math.Round((data.Find(club)?.Division switch { "kroon" => 250_000, "terp" => 80_000, _ => 30_000 }) * (percent / 100.0)
            * (1 + Math.Min(c.Shares.Count, 200) / 100.0));

    // never your last quarter
    private bool Spends(PlayerId player, long price, SimContext context)
    {
        if (price <= wallet.Balance(player) * 0.75 && wallet.TrySpend(player, price, ShareMoney, context)) return true;
        Refuse(player, "no_money", context);
        return false;
    }

    private void BuyShare(FootballCareer c, BuyClubShare command, SimContext context)
    {
        var have = c.Shares.GetValueOrDefault(command.Club)?.Percent ?? 0;
        if (!SharesOpen(c) || data.Find(command.Club) is null || !ShareSteps.Contains(command.Percent) || have + command.Percent > 100)
        {
            Refuse(command.Player, "unknown", context);
            return;
        }
        var price = SharePrice(c, command.Club, command.Percent);
        if (!Spends(command.Player, price, context)) return;
        if (!c.Shares.TryGetValue(command.Club, out var share)) c.Shares[command.Club] = share = new ClubShare();
        share.Percent += command.Percent;
        share.Paid += price;
        context.Publish(new FootballCareerChanged(command.Player));
    }

    private static long StandsPaid(ClubShare share) => Stands.Where((_, i) => (share.Built & 1 << i) != 0).Sum(s => s.Price);

    private void SellShare(FootballCareer c, SellClubShare command, SimContext context)
    {
        if (!c.Shares.Remove(command.Club, out var share)) { Refuse(command.Player, "not_owner", context); return; }
        wallet.Earn(command.Player, (long)Math.Round((share.Paid + StandsPaid(share)) * 0.75), ShareMoney, context);
        context.Publish(new FootballCareerChanged(command.Player));
    }

    private void BuildStand(FootballCareer c, BuildClubStand command, SimContext context)
    {
        if (!c.Shares.TryGetValue(command.Club, out var share) || share.Percent < StandMinPercent) { Refuse(command.Player, "not_owner", context); return; }
        var taken = _careers.Any(o => o.Key != command.Player.Value && o.Value.Shares.TryGetValue(command.Club, out var other) && other.Built != 0);
        if (taken || command.Stand < 0 || command.Stand >= Stands.Length || (share.Built & 1 << command.Stand) != 0) { Refuse(command.Player, "unknown", context); return; }
        if (!Spends(command.Player, Stands[command.Stand].Price, context)) return;
        share.Built |= 1 << command.Stand;
        context.Publish(new FootballCareerChanged(command.Player));
    }

    /// <summary>What one share pays for a round in which its club stands at this place out of eight.</summary>
    public static long Dividend(ClubShare share, int rank)
    {
        var swing = 1 + Swing * (4.5 - rank) / 3.5;
        var tickets = Stands.Where((_, i) => (share.Built & 1 << i) != 0).Sum(s => s.Seats) * TicketPerSeat * share.Percent / 100.0;
        var gross = share.Paid * Yield * swing + tickets;
        var tax = (share.Paid + StandsPaid(share)) * Tax;
        return Math.Max(0, (long)Math.Round(gross * (1 - Kept) - tax));
    }

    private void PayShares(PlayerId player, FootballCareer c, SimContext context)
    {
        if (c.Shares.Count == 0) return;
        var table = Ranking(c);
        var total = 0L;
        foreach (var (club, share) in c.Shares)
        {
            var rank = table.FindIndex(r => r.Club == club) + 1;
            // a club outside one's own league gets a place of its own for the round
            if (rank == 0) rank = 1 + (int)(Hash(club + c.Season + ":" + c.Round, c.Seed) % 8);
            total += Dividend(share, rank);
        }
        if (total == 0) return;
        wallet.Earn(player, total, DividendMoney, context);
        context.Publish(new ClubDividend(player, total));
    }

    private static void SaveShares(FootballCareer c, JsonObject to)
    {
        if (c.Shares.Count == 0) return;
        var all = new JsonArray();
        foreach (var (club, s) in c.Shares) all.Add((JsonNode)new JsonObject { ["club"] = club, ["percent"] = s.Percent, ["paid"] = s.Paid, ["built"] = s.Built });
        to["shares"] = all;
    }

    private static void LoadShares(FootballCareer c, JsonNode n)
    {
        foreach (var s in n["shares"].Items())
            c.Shares[s["club"].Text()] = new ClubShare { Percent = s["percent"].Int(), Paid = s["paid"].Long(), Built = s["built"].Int() };
    }
}
