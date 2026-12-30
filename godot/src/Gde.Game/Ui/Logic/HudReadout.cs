using Gde.Core;
using Gde.Police;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Ui;

/// <summary>Reads one player's HUD values from the systems that are there; a missing system leaves its part empty.</summary>
public static class HudReadout
{
    public static HudInput From(PlayerId player, IWallet? wallet, PoliceSystem? police, StorySystem? story, VehicleSystem? vehicles)
    {
        var input = new HudInput { Money = wallet?.Balance(player) };
        if (police is not null)
        {
            var status = police.Status(player);
            (input.Stars, input.Phase) = (status.Stars, status.Phase);
        }
        if (story is not null)
        {
            var run = story.MissionOf(player) ?? story.ActivityOf(player);
            if (run?.Current.Label is { } label) input.Objective = new TextKey(label);
        }
        // a boat or aircraft has its own instruments: no dial over them, and no explanation of driving (E is its rudder)
        if (vehicles?.VehicleOf(player) is { Spec.Flies: false, Spec.Family: not Gde.Vehicles.VehicleFamily.Boat } vehicle) input.Kmh = (int)Math.Round(Math.Abs(vehicle.Speed) * 3.6);
        return input;
    }
}
