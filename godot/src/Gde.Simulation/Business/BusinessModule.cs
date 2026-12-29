using Gde.Core;

namespace Gde.Business;

/// <summary>All businesses, wired and registered in one call. Add the economy first.</summary>
public sealed class BusinessModule
{
    private BusinessModule(BusinessCatalog catalog, IWallet wallet, ILandRegister land)
    {
        Catalog = catalog;
        Reputation = new ReputationSystem(catalog, wallet);
        Premises = new PremisesSystem(catalog, wallet);
        Chain = new SnackChainSystem(catalog, wallet);
        Wagons = new SnackWagonSystem(catalog, wallet, Reputation);
        Herds = new HerdSystem(catalog, wallet, land);
        Loans = new LoanSystem(catalog, wallet);
        Daily = new DailyIncomeSystem(catalog, wallet, Reputation, Premises, Wagons, Herds, Loans);
    }

    public BusinessCatalog Catalog { get; }
    public ReputationSystem Reputation { get; }
    public PremisesSystem Premises { get; }
    public SnackChainSystem Chain { get; }
    public SnackWagonSystem Wagons { get; }
    public HerdSystem Herds { get; }
    public LoanSystem Loans { get; }
    public DailyIncomeSystem Daily { get; }

    public static BusinessModule AddTo(Simulation simulation, BusinessCatalog catalog, IWallet wallet, ILandRegister land)
    {
        var m = new BusinessModule(catalog, wallet, land);
        ISystem[] systems = [m.Reputation, m.Premises, m.Chain, m.Wagons, m.Herds, m.Loans, m.Daily];
        foreach (var s in systems) simulation.Add(s);
        return m;
    }
}
