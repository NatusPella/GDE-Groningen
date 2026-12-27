using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Business;

/// <summary>
/// Closes the books of each connected player once per game day. Buildings, cattle and staffed wagons are passive income
/// under one soft cap; the own wagon has its own cap.
/// </summary>
public sealed class DailyIncomeSystem(BusinessCatalog catalog, IWallet wallet, ReputationSystem reputation,
    PremisesSystem premises, SnackWagonSystem wagons, HerdSystem herds, LoanSystem loans) : ISystem
{
    private sealed class Books
    {
        public long Ticks;
        public int Day;
        public DayReport? Last;
    }

    private readonly Dictionary<PlayerId, Books> _books = [];

    public string Key => "business.daily";

    public DayReport? LastReport(PlayerId player) => _books.GetValueOrDefault(player)?.Last;

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            // with a clock the books close when the night passes, without one after a day connected
            if (!players[i].Connected || context.Clock is not null) continue;
            var id = players[i].Id;
            if (!_books.TryGetValue(id, out var books)) _books[id] = books = new Books();
            if (++books.Ticks < EconomyMath.DayTicks) continue;
            books.Ticks = 0;
            Close(id, books, context);
        }
    }

    /// <summary>The player's own reward option.</summary>
    public Func<PlayerId, double>? IncomeScale { get; set; }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not NightPassed) return;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected) continue;
            var id = players[i].Id;
            if (!_books.TryGetValue(id, out var books)) _books[id] = books = new Books();
            Close(id, books, context);
        }
    }

    private void Close(PlayerId player, Books books, SimContext context)
    {
        books.Day++;
        reputation.Drift(player, context);
        var buildings = premises.SettleDay(player, context);
        var cattle = herds.SettleDay(player, context);
        var (own, fleet, fees) = wagons.SettleDay(player, context);
        var interest = loans.SettleDay(player);
        var passive = BusinessMath.Compress(buildings + cattle + fleet, catalog.Rules.Daily.PassiveCapPerDay);
        var ownWagon = BusinessMath.Compress(own, catalog.Rules.Daily.OwnWagonCapPerDay);
        var net = passive + ownWagon - fees;
        if (net > 0 && IncomeScale is { } scale) net = (long)Math.Round(net * scale(player));
        if (net > 0) wallet.Earn(player, net, Texts.Daily, context);
        else if (net < 0) net = -wallet.Charge(player, -net, Texts.Daily, context);
        books.Last = new DayReport(books.Day, buildings, cattle, fleet, passive, ownWagon, fees, interest, net);
        if (books.Last is { Premises: 0, Herds: 0, Fleet: 0, OwnWagon: 0, Fees: 0, Interest: 0 }) return;
        context.Publish(new DailyTakings(player, books.Last));
    }

    public JsonNode Save() => SaveJson.Players(_books, b =>
    {
        var o = new JsonObject { ["ticks"] = b.Ticks, ["day"] = b.Day };
        if (b.Last is { } r)
            o["last"] = new JsonArray(r.Day, r.Premises, r.Herds, r.Fleet, r.Passive, r.OwnWagon, r.Fees, r.Interest, r.Net);
        return o;
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _books, o =>
    {
        var books = new Books { Ticks = Math.Clamp(SaveJson.Long(o["ticks"]), 0, EconomyMath.DayTicks - 1), Day = Math.Max(0, SaveJson.Int(o["day"])) };
        if (o["last"] is JsonArray { Count: 9 } a)
        {
            long At(int i) => SaveJson.Long(a[i]);
            books.Last = new DayReport((int)At(0), At(1), At(2), At(3), At(4), At(5), At(6), At(7), At(8));
        }
        return books;
    });
}
