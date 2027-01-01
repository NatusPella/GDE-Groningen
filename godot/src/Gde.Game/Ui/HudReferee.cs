using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// Keeps the plates of the HUD off each other (#2033), whichever view made them: of two that would lie over one
/// another the one with the higher <see cref="HudRank"/> is not drawn until there is room. It keeps its place in the
/// layout, its size and its visibility flag, so the view that owns it notices nothing.
/// </summary>
public sealed partial class HudReferee : Node
{
    private readonly List<HudItem> _items = [];
    private readonly List<Control?> _who = [];
    private readonly List<bool> _waits = [];
    private readonly List<ScreenPanel> _kept = [];

    // after every view has placed its own
    public HudReferee() => ProcessPriority = 1000;

    public override void _Process(double delta)
    {
        _items.Clear();
        _who.Clear();
        var tree = GetTree();
        Gde.Game.Touch.TouchControls? fingers = null;
        foreach (var node in tree.GetNodesInGroup(Gde.Game.Touch.TouchControls.TopButtons))
            if (node is Gde.Game.Touch.TouchControls touch) fingers = touch;
        fingers?.Areas(_items);
        while (_who.Count < _items.Count) _who.Add(null);
        var stick = _items.FindIndex(i => i.Rank == HudRank.Stick);
        foreach (var node in tree.GetNodesInGroup(UiZones.Panels)) Take(node);
        foreach (var node in tree.GetNodesInGroup(UiZones.Yields)) Take(node);
        HudSpace.Yield(_items, _waits, _kept);
        for (var i = 0; i < _who.Count; i++)
            if (_who[i] is { } part) UiZones.Wait(part, _waits[i]);
        if (fingers is not null) fingers.StickCovered = stick >= 0 && _waits[stick];
    }

    private void Take(Node node)
    {
        if (node is not Control part) return;
        // one that is not shown has nothing to wait for
        if (!UiZones.Visible(part) || Inside(part))
        {
            UiZones.Wait(part, false);
            return;
        }
        var at = part is Gde.Game.Map.Minimap map ? map.Footprint : part.GetGlobalRect();
        if (!at.HasArea()) return;
        _items.Add(new HudItem(new ScreenPanel(at.Position.X, at.Position.Y, at.Size.X, at.Size.Y), UiZones.RankOf(part)));
        _who.Add(part);
    }

    // part of another plate: that one speaks for it
    private static bool Inside(Control part)
    {
        for (var up = part.GetParent(); up is not null; up = up.GetParent())
            if (up.IsInGroup(UiZones.Panels)) return true;
        return false;
    }
}
