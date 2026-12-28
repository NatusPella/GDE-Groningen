using Gde.Core;
using Gde.Services;

namespace Gde.Game;

public partial class Main
{
    /// <summary>F next to the figure of a scene one can help out in; for a guest too, whose command goes to the host.</summary>
    private (string Prompt, Action Do)? StreetAction(WorldPos at) =>
        _servicesView?.HelpNear(at) is { Scene: not 0 } near ? (T(StreetDeeds.Label(near.Kind).Id), () => Send(new StreetHelp(Me))) : null;
}
