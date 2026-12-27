using Gde.Core;
using Gde.Places;

namespace Gde.Game.Map;

/// <summary>A city quarter is named only where you really are in it, never the nearest one from outside (#1077).</summary>
public static class AreaLabel
{
    public static TextKey? Quarter(PlaceCatalog catalog, double x, double y) => catalog.AreaAt(AreaLevel.Neighbourhood, x, y)?.Name;
}
