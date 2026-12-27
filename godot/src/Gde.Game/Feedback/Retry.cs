namespace Gde.Game.Feedback;

/// <summary>Help after failing (game/js/assist.js shouldOffer). The light help is per attempt, so nothing stays on.</summary>
public static class Retry
{
    public const int OfferAfter = 2;

    public static bool OfferHelp(int fails, bool wanted) => wanted && fails >= OfferAfter;
}
