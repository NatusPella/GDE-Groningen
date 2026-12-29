using Gde.Game.Markt;

namespace Gde.Game;

/// <summary>The landmarks round the Grote Markt and the Vismarkt. Only scenery: collision and doors come with the world.</summary>
public partial class Main
{
    private MarktView? _markt;

    private void SetupMarkt() => AddChild(_markt = new MarktView(_texts, _session.World.GroundHeight));

    private void UpdateMarkt() => _markt?.Update(FocusX, FocusY, _originX, _originY, _session.Clock.Hour);
}
