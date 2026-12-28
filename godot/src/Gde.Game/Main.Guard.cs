using Gde.Core;
using Godot;

namespace Gde.Game;

public sealed partial class Main
{
    // tests and the soak runs have no guard: there a throwing system must fail loudly
    private void GuardSystems() => _session.Simulation.Guard = new FrameGuard
    {
        First = (system, error) =>
        {
            GD.PushError($"{system}: {error}");
            if (FaultTexts.Of(error) is { } plain) _notices?.Say(plain);
        },
        Stopped = system => _notices?.Say(FrameGuard.StoppedText(system)),
    };
}
