using Gde.Core;
using Gde.Game.Controls;

namespace Gde.Game;

/// <summary>"Reis erheen": a far goal of the story offers the existing trip card at the existing price. Everybody travels on their own.</summary>
public partial class Main
{
    private WorldPos? _farGoal;

    private void TravelOffer(WorldPos? goal)
    {
        _farGoal = goal is { } at && !_driving && !Carried && !_inRoom && Gde.Atlas.MapSystem.OffersStoryTrip(Focus, at.X, at.Y) ? at : null;
        _hud?.Travel(_farGoal is null ? "" : string.Format(T("ui.story.travel.key"), TravelCap()));
    }

    // the pad has no free button: it is the left trigger with X (Main.PadCombo.cs)
    private string TravelCap() => GameInput.Shared is not { } input ? "F4" : input.Glyphs.Device == InputDevice.Pad ? "LT + X"
        : input.Glyphs.Of("story_travel") is { } glyph ? Glyphs.Word(glyph, T) : "F4";

    private void TravelToGoal()
    {
        if (_farGoal is not { } goal || _hud is null) return;
        Mark(goal.X, goal.Y);
        _hud.OpenMenu("kaart");
        _nav?.Map.OfferTripTo(goal.X, goal.Y);
    }
}
