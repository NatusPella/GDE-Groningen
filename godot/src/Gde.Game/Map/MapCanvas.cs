using Godot;

namespace Gde.Game.Map;

/// <summary>A control that draws through a delegate, for layering inside the minimap and the map screen.</summary>
public partial class MapCanvas : Control
{
    private readonly Action<MapCanvas> _paint;

    public MapCanvas() : this(_ => { }) { }

    public MapCanvas(Action<MapCanvas> paint)
    {
        _paint = paint;
        MouseFilter = MouseFilterEnum.Ignore;
        SetAnchorsPreset(LayoutPreset.FullRect);
    }

    public override void _Draw() => _paint(this);
}
