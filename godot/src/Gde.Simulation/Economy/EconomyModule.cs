using Gde.Core;

namespace Gde.Economy;

/// <summary>The whole economy, wired and registered in one call.</summary>
public sealed class EconomyModule
{
    private EconomyModule(EconomyCatalog catalog)
    {
        Catalog = catalog;
        Wallet = new WalletSystem(catalog);
        Career = new CareerSystem(catalog, Wallet);
        Garage = new GarageSystem(catalog, Wallet, Career);
        Shop = new ShopSystem(catalog, Wallet, Garage);
        Property = new PropertySystem(catalog, Wallet);
        Farm = new FarmSystem(catalog, Wallet, Career, Property);
        Jobs = new JobSystem(catalog, Wallet, Career);
        Home = new HomeSystem(Wallet);
        Trade = new TradeSystem(catalog, Wallet, Shop, Farm);
        Moments = new CareerMomentSystem(Career);
        Choices = new CareerChoiceSystem(Career);
        Policy = new PolicySystem(Wallet);
        Care = new ParcelCareSystem(Property, Wallet);
        Staff = new FarmStaffSystem(Property, Farm, Wallet);
        Partnership = new PartnershipSystem(Wallet);
        (Farm.Partners, Farm.Yield) = (Partnership, Care.Yield);
        Jobs.Bonus = player => (Home.SpotOf(player, "bureau") is null ? 1 : HomeSystem.DeskBonus)
            * (Policy.Has(player, PolicySystem.Subsidy) ? PolicySystem.SubsidyFactor : 1);
    }

    public EconomyCatalog Catalog { get; }
    public WalletSystem Wallet { get; }
    public CareerSystem Career { get; }
    public GarageSystem Garage { get; }
    public ShopSystem Shop { get; }
    public PropertySystem Property { get; }
    public FarmSystem Farm { get; }
    public JobSystem Jobs { get; }
    public HomeSystem Home { get; }
    public TradeSystem Trade { get; }
    public CareerMomentSystem Moments { get; }
    public CareerChoiceSystem Choices { get; }
    public PolicySystem Policy { get; }
    public ParcelCareSystem Care { get; }
    public FarmStaffSystem Staff { get; }
    public PartnershipSystem Partnership { get; }

    public static EconomyModule AddTo(Simulation simulation, EconomyCatalog catalog)
    {
        var m = new EconomyModule(catalog);
        simulation.Add(m.Wallet);
        simulation.Add(m.Career);
        simulation.Add(m.Garage);
        simulation.Add(m.Shop);
        simulation.Add(m.Property);
        simulation.Add(m.Farm);
        simulation.Add(m.Jobs);
        simulation.Add(m.Home);
        simulation.Add(m.Trade);
        simulation.Add(m.Moments);
        simulation.Add(m.Choices);
        simulation.Add(m.Policy);
        simulation.Add(m.Care);
        simulation.Add(m.Staff);
        simulation.Add(m.Partnership);
        return m;
    }
}
