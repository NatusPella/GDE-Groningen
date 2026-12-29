using Gde.Business;
using Gde.Core;
using Gde.Economy;

namespace Gde.Game.Business;

/// <summary>How soon: the order of the strip.</summary>
public enum ChoreUrgency { Now, Today, Later }

/// <summary>One thing to do on your property, with the part of the farm or business menu where it is done.</summary>
public sealed record Chore(ChoreUrgency Urgency, string Key, int Count, string Part);

/// <summary>The four figures on top of the land and business screens (game/js/bezitwaarden.js).</summary>
public readonly record struct EstateValues(long Money, long Value, long PerDay, int Attention)
{
    public bool Empty => Value == 0 && PerDay == 0 && Attention == 0;
}

/// <summary>
/// What asks for attention on a player's property and what it is all worth (game/js/bezitklussen.js, bezitwaarden.js).
/// Engine free and only reading. Multiplayer: per player, everybody sees their own.
/// </summary>
public static class EstateChores
{
    public const int Shown = 3, PermitSoon = 5;

    public static List<Chore> Of(EconomyModule economy, BusinessModule business, PlayerId me, long tick)
    {
        int sick = 0, ripe = 0, fallow = 0;
        foreach (var parcel in economy.Property.ParcelsOf(me))
        {
            if (business.Herds.Find(me, parcel) is { SickDays: > 0 }) sick++;
            if (economy.Property.Field(me, parcel) is not { Kind: "akker" }) continue;
            var phase = economy.Farm.Phase(me, parcel, tick);
            if (phase == FieldPhase.Ripe) ripe++;
            else if (phase == FieldPhase.Fallow) fallow++;
        }
        var chores = new List<Chore>();
        if (sick > 0) chores.Add(new Chore(ChoreUrgency.Now, "businessui.chore.sick", sick, "vee"));
        if (business.Wagons.Of(me) is { } wagon)
        {
            var left = int.MaxValue;
            var spots = 0;
            foreach (var permit in wagon.Spots.Values)
            {
                var days = permit.Until - wagon.Day + 1;
                if (days < 0 || days > PermitSoon) continue;
                (left, spots) = (Math.Min(left, days), spots + 1);
            }
            if (spots > 0) chores.Add(new Chore(left <= 1 ? ChoreUrgency.Now : ChoreUrgency.Today, "businessui.chore.permit", spots, "2"));
        }
        if (ripe > 0) chores.Add(new Chore(ChoreUrgency.Today, "businessui.chore.ripe", ripe, "velden"));
        if (economy.Farm.ShedKg(me) is > 0 and var kg) chores.Add(new Chore(ChoreUrgency.Today, "businessui.chore.shed", (int)kg, "velden"));
        if (fallow > 0) chores.Add(new Chore(ChoreUrgency.Today, "businessui.chore.fallow", fallow, "velden"));
        chores.Sort((a, b) => a.Urgency.CompareTo(b.Urgency));
        return chores;
    }

    public static EstateValues Values(EconomyModule economy, BusinessModule business, PlayerId me, int attention)
    {
        var value = economy.Property.PaidFor(me);
        foreach (var p in business.Premises.Owned(me)) value += p.Paid;
        var perDay = economy.Property.LeasePerDay(me) + (business.Daily.LastReport(me)?.Net ?? 0);
        return new EstateValues(economy.Wallet.Balance(me), value, perDay, attention);
    }
}
