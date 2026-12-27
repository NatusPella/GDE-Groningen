using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Business;

/// <summary>A small loan per player at the invented bank. Interest is added to the debt; nothing is ever seized.</summary>
public sealed class LoanSystem(BusinessCatalog catalog, IWallet wallet) : ISystem
{
    private readonly Dictionary<PlayerId, long> _debts = [];
    private readonly LoanRules _rules = catalog.Rules.Loan;

    public string Key => "business.loan";

    public TextKey Lender => new(_rules.Lender);
    public long Debt(PlayerId player) => _debts.GetValueOrDefault(player);
    public long Room(PlayerId player) => Math.Max(0, _rules.Max - Debt(player));

    private static void Refuse(PlayerId player, TextKey why, SimContext context) => context.Publish(new Refused(player, why));

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BorrowCommand c:
                if (c.Amount < _rules.Min) Refuse(c.Player, Texts.LoanMin, context);
                else if (c.Amount > Room(c.Player)) Refuse(c.Player, Texts.LoanMax, context);
                else
                {
                    _debts[c.Player] = Debt(c.Player) + c.Amount;
                    wallet.Earn(c.Player, c.Amount, Texts.Loan, context);
                }
                break;
            case RepayCommand c:
                var amount = Math.Min(c.Amount, Math.Min(Debt(c.Player), wallet.Balance(c.Player)));
                if (Debt(c.Player) <= 0) Refuse(c.Player, Texts.NoLoan, context);
                else if (amount <= 0 || !wallet.TrySpend(c.Player, amount, Texts.Loan, context)) Refuse(c.Player, Economy.Texts.NoMoney, context);
                else _debts[c.Player] -= amount;
                break;
        }
    }

    internal long SettleDay(PlayerId player)
    {
        var debt = Debt(player);
        if (debt <= 0) return 0;
        var interest = (long)Math.Ceiling(debt * _rules.RatePerDay);
        _debts[player] = debt + interest;
        return interest;
    }

    /// <summary>The debt of an old game.</summary>
    public void Import(PlayerId player, long debt)
    {
        if (debt > Debt(player)) _debts[player] = Math.Min(debt, EconomyMath.MaxMoney);
    }

    public void Tick(SimContext context) { }

    public JsonNode Save() => SaveJson.Players(_debts, d => new JsonObject { ["debt"] = d });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _debts,
        o => Math.Clamp(SaveJson.Long(o["debt"]), 0, EconomyMath.MaxMoney));
}
