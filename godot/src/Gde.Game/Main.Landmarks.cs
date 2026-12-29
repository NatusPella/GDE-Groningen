using Gde.Game.Landmarks;
using Gde.Interiors;

namespace Gde.Game;

/// <summary>Station, museum, Academiegebouw and stadium (Gde.Game.Landmarks): fixed data, nothing on the wire.</summary>
public partial class Main
{
    private LandmarkView? _landmarks;

    private void SetupLandmarks() =>
        AddChild(_landmarks = new LandmarkView(_session.World.GroundHeight, _session.InteriorSurroundings?.Buildings.Halls ?? HallSet.Empty, T));
}
