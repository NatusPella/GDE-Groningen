using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

/// <summary>
/// Money and wanted level per player. A player who was never seen has the start money, so no event has to arrive first.
/// Nothing is removed when a player leaves.
/// </summary>
public sealed class WalletSystem(EconomyCatalog catalog) : ISystem, IWallet
{
    private sealed class Account
    {
        public long Money;
        public int Stars;
    }

    private readonly Dictionary<PlayerId, Account> _accounts = [];

    public string Key => "economy.wallet";

    private Account Get(PlayerId player)
    {
        if (!_accounts.TryGetValue(player, out var account))
            _accounts[player] = account = new Account { Money = catalog.Rules.StartMoney };
        return account;
    }

    public long Balance(PlayerId player) => _accounts.TryGetValue(player, out var a) ? a.Money : catalog.Rules.StartMoney;

    public int Stars(PlayerId player) => _accounts.TryGetValue(player, out var a) ? a.Stars : 0;

    public void Earn(PlayerId player, long amount, TextKey reason, SimContext context)
    {
        if (amount <= 0) return;
        var account = Get(player);
        var next = Math.Min(EconomyMath.MaxMoney, account.Money + Math.Min(amount, EconomyMath.MaxMoney));
        if (next == account.Money) return;
        context.Publish(new MoneyChanged(player, next - account.Money, reason));
        account.Money = next;
    }

    /// <summary>A purchase: only when the balance covers it. A price of nothing always succeeds.</summary>
    public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
    {
        if (amount < 0) return false;
        if (amount == 0) return true;
        var account = Get(player);
        if (account.Money < amount) return false;
        account.Money -= amount;
        context.Publish(new MoneyChanged(player, -amount, reason));
        return true;
    }

    /// <summary>The player's own option for what the police takes.</summary>
    public Func<PlayerId, double>? FineScale { get; set; }

    /// <summary>A fine or a bill: takes what there is, never below zero. Returns what was taken.</summary>
    public long Charge(PlayerId player, long amount, TextKey reason, SimContext context)
    {
        var taken = Math.Min(Math.Max(0, amount), Balance(player));
        return TrySpend(player, taken, reason, context) ? taken : 0;
    }

    /// <summary>Money of an old game: an untouched account gets it, a played one never loses by it.</summary>
    public void Import(PlayerId player, long money)
    {
        var account = Get(player);
        money = Math.Clamp(money, 0, EconomyMath.MaxMoney);
        account.Money = account.Money == catalog.Rules.StartMoney ? money : Math.Max(account.Money, money);
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case WantedChanged w:
                Get(w.Player).Stars = Math.Clamp(w.Stars, 0, 5);
                break;
            // being downed by a fellow player costs nothing (constitution 6a)
            case PlayerDowned { ByPlayer: false } d:
                var fines = catalog.Rules.Fines;
                if (d.Stars > 0)
                    Charge(d.Player, (long)Math.Round(EconomyMath.ArrestFine(fines, d.Stars, Balance(d.Player), false) * (FineScale?.Invoke(d.Player) ?? 1)), Texts.Fine, context);
                else Charge(d.Player, EconomyMath.HospitalBill(fines, Balance(d.Player)), Texts.Hospital, context);
                break;
        }
    }

    public JsonNode Save() => SaveJson.Players(_accounts, a => new JsonObject { ["money"] = a.Money, ["stars"] = a.Stars });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _accounts, o => new Account
    {
        Money = Math.Clamp(SaveJson.Long(o["money"], catalog.Rules.StartMoney), 0, EconomyMath.MaxMoney),
        Stars = Math.Clamp(SaveJson.Int(o["stars"]), 0, 5),
    });
}
