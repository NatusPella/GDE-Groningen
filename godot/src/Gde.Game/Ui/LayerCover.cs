using Gde.Game.Touch;
using Godot;

namespace Gde.Game.Ui;

/// <summary>Takes every other layer off the screen while a wheel is open: nothing under it competes for the eye.</summary>
public sealed class LayerCover(Node own)
{
    private readonly List<CanvasLayer> _hidden = [];

    public void Cover()
    {
        Uncover();
        Collect(own.GetTree().Root);
    }

    // again every frame: the game switches some layers on by itself
    public void Keep()
    {
        foreach (var layer in _hidden)
            if (GodotObject.IsInstanceValid(layer)) layer.Visible = false;
    }

    public void Uncover()
    {
        foreach (var layer in _hidden)
            if (GodotObject.IsInstanceValid(layer)) layer.Visible = true;
        _hidden.Clear();
    }

    // every layer but our own and the one with the fingers on it
    private void Collect(Node node)
    {
        if (node == own.GetParent() || node is TouchControls) return;
        if (node is CanvasLayer layer)
        {
            if (layer.Visible && !layer.GetChildren().OfType<TouchControls>().Any()) _hidden.Add(layer);
            return;
        }
        foreach (var child in node.GetChildren()) Collect(child);
    }
}
