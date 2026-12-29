namespace Gde.Economy;

/// <summary>Pure formulas, numbers from the catalogue. Rounding is half up, like the JavaScript game.</summary>
public static class EconomyMath
{
    public const long MaxMoney = 1_000_000_000_000;
    public const long DayTicks = 24 * 60 * 30;   // a game day is 24 real minutes
    public const long HourTicks = DayTicks / 24;

    /// <summary>The number of the day of play. Income, costs and daily limits close on it: sleeping does not move it.</summary>
    public static int PlayedDay(long tick) => (int)(tick / DayTicks);

    public static long Round(double value) => double.IsFinite(value) ? (long)Math.Floor(value + 0.5) : 0;
    public static long Round5(double value) => Round(value / 5) * 5;

    public static long ArrestFine(FineRules r, int stars, long money, bool borrowedCar) =>
        borrowedCar ? 0 : Math.Min((long)Math.Max(0, stars) * r.ArrestPerStar, (long)Math.Floor(Math.Max(0, money) * r.ArrestShare));

    public static long HospitalBill(FineRules r, long money) =>
        Math.Min(r.HospitalMax, (long)Math.Floor(Math.Max(0, money) * r.HospitalShare));

    public static long PaintCost(FineRules r, int stars) => r.PaintBase + r.PaintPerStar * Math.Clamp(stars, 0, 5);

    public static long RepairCost(GarageRules r, int health, int dents, bool flat, bool twoWheel, bool master)
    {
        var damage = 100 - Math.Clamp(health, 0, 100);
        dents = Math.Clamp(dents, 0, 3);
        if (damage == 0 && dents == 0 && !flat) return 0;
        var basis = twoWheel
            ? Math.Max(3, Round(damage * 0.2 + dents * 2))
            : Math.Max(10, Round5(damage * 1.2 + dents * 10));
        if (flat) basis += twoWheel ? r.FlatTwoWheel : r.FlatCar;
        return Math.Max(0, Round(basis * (master ? 1 - r.MasterDiscount : 1)));
    }

    public static long SellValue(GarageRules r, long price, int health, bool lost)
    {
        if (price <= 0) return 0;
        var share = lost ? r.ScrapShare : r.SellMin + (r.SellMax - r.SellMin) * Math.Clamp(health, 0, 100) / 100.0;
        return Math.Max(5, Round5(price * share));
    }

    public static long DeliveryFee(GarageRules r, double metres)
    {
        if (!double.IsFinite(metres) || metres <= r.DeliverNearMetres) return r.DeliverMin;
        if (metres >= r.DeliverFarMetres) return r.DeliverMax;
        return r.DeliverMin + Round((metres - r.DeliverNearMetres) / (r.DeliverFarMetres - r.DeliverNearMetres) * (r.DeliverMax - r.DeliverMin));
    }

    public static long ReplacementFee(GarageRules r, long price) => Math.Max(r.ReplaceMin, Round5(price * r.ReplaceShare));

    /// <summary>A share of a full ammunition pack costs that share of the price.</summary>
    public static long AmmoPrice(int packPrice, int pack, int gain)
    {
        if (gain >= pack) return packPrice;
        return gain <= 0 ? 0 : Math.Min(packPrice, Math.Max(1, (long)Math.Ceiling((double)packPrice * gain / pack)));
    }

    public static long GunResale(ItemDef w, int rounds)
    {
        if (w.Melee) return Round(w.Price * 0.4);
        var perRound = Math.Min(0.4, (double)w.AmmoPrice / Math.Max(1, w.Ammo));
        // picked up rounds are free: with them the sale stays under what the gun costs
        return Round(w.Price * 0.3 + Math.Min(w.Price * 0.6, Math.Max(0, rounds) * perRound));
    }

    public static double GroupBonus(JobRules r, int players) => Math.Min(r.GroupMax, 1 + r.GroupPerPlayer * (Math.Max(1, players) - 1));

    public static long HousePrice(HouseRules r, string level, double progress) =>
        Math.Max(5, Round5(r.Prices[level] * (1 - r.MaxDiscount * Math.Clamp(progress, 0, 1))));

    public static double BodemFactor(double soil) => Math.Clamp(1 + 0.8 * (soil - 0.75), 0.6, 1.2);
}
