using Gde.Core;
using Gde.Pedestrians;

namespace Gde.Game;

/// <summary>The cards of the player behind this screen: encounters on the way and things found.</summary>
public partial class Main
{
    private void LifeEvent(IEvent happened)
    {
        switch (happened)
        {
            case EncounterMet met when met.Player == Me:
                var gift = met.Reward > 0 ? $" (€{met.Reward})" : "";
                _hud?.SayText($"{T(met.Who)}: {T(met.Line)}{gift}");
                break;
            case RegionFound found when found.Player == Me:
                _hud?.SayText($"{T(found.Secret ? "living.find.secret" : "living.find.done")}: {T(found.Name)}. {T(found.Text)}");
                break;
        }
    }
}
