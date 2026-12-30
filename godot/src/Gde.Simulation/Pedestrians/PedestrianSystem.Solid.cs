using Gde.Moves;

namespace Gde.Pedestrians;

public sealed partial class PedestrianSystem
{
    private readonly Solid[] _solids = new Solid[320];

    // walking already goes round posts; somebody who stands still, or was shoved aside by another, would stay in one
    private void LeavePosts()
    {
        if (Props is null) return;
        for (var i = 0; i < _high; i++)
            if (_alive[i] && !Fixed(i))
                Props.Push(ref _x[i], ref _y[i], double.NaN, 0.3, 0, true);
    }

    /// <summary>Nobody stands in a vehicle that stands still. Seated scenes and people on the ground stay put.</summary>
    private void LeaveVehicles()
    {
        if (_obstacles is null) return;
        var solids = _solids.AsSpan(0, _obstacles.CopySolids(_solids));
        if (solids.IsEmpty) return;
        for (var i = 0; i < _high; i++)
            if (_alive[i] && !Fixed(i))
                OnFoot.PushOut(ref _x[i], ref _y[i], 0, solids, around: 0.08);
    }
}
