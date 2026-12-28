namespace Gde.Ui;

/// <summary>The four states of an area on the map (gebiedtoestand.js).</summary>
public enum TerritoryState { Unseen, Seen, Busy, Conquered }

public static class TerritoryRules
{
    /// <summary>What was done counts, also when the visit is not known.</summary>
    public static TerritoryState Of(bool conquered, int done, bool visited) =>
        conquered ? TerritoryState.Conquered : done > 0 ? TerritoryState.Busy : visited ? TerritoryState.Seen : TerritoryState.Unseen;
}
