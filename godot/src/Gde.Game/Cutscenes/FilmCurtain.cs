using Gde.Game.Multiplayer;
using Gde.Game.Ui;
using Godot;

namespace Gde.Cutscenes;

/// <summary>
/// Takes the screens of the game off a film: every canvas layer under a node except those that stay, so that no prompt,
/// marker or panel lies over the picture or the subtitles.
/// </summary>
public sealed class FilmCurtain
{
    private readonly List<CanvasLayer> _hidden = [];

    public void Close(Node root, params Node?[] stay)
    {
        Open();
        // below zero are looks of the world (the vignette), not screens
        foreach (var node in root.FindChildren("*", nameof(CanvasLayer), true, false))
            // the group still votes and waits for each other during a film
            if (node is CanvasLayer { Visible: true, Layer: >= 0 } layer && node is not (VotePanel or LobbyPanel or LoadingScreen)
                // nor do the buttons for the fingers: without them nothing can be done in the room or skipped in the film
                && !layer.IsInGroup(Gde.Game.Touch.TouchControls.Layers) && Array.IndexOf(stay, layer) < 0)
                _hidden.Add(layer);
        Hold();
    }

    /// <summary>Call every frame of the film: some screens show themselves again.</summary>
    public void Hold()
    {
        foreach (var layer in _hidden)
            if (GodotObject.IsInstanceValid(layer)) layer.Visible = false;
    }

    public void Open()
    {
        foreach (var layer in _hidden)
            if (GodotObject.IsInstanceValid(layer)) layer.Visible = true;
        _hidden.Clear();
    }
}
