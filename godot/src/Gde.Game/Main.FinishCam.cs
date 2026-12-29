using Gde.Game.Ui;
using Gde.Activities;
using Gde.Core;
using Gde.Story;
using Godot;

namespace Gde.Game;

/// <summary>
/// The finish of a race or a checkpoint mission of the first act gets a picture of its own (cinetemplates.js,
/// akte1_plan.js): for a few seconds the camera stands beside the line and follows you through. Only for the player
/// whose finish it is; nothing stops, so others and the world go on.
/// </summary>
public partial class Main
{
    private const double FinishSeconds = 3.6;
    private static readonly string[] FinishSteps = ["M01", "M05"];
    private double _finishLeft;
    private Vector2 _finishLine, _finishWay;

    private void FinishCamOn(IEvent happened)
    {
        var raced = happened switch
        {
            ActivityFinished e => e.Player == Me && e.Place is > 0 and <= 3 && _driving,
            StepCompleted e => e.Player == Me && FinishSteps.Contains(e.Step),
            _ => false,
        };
        if (!raced || Ui.UiTheme.Calm) return;
        _finishLeft = FinishSeconds;
        (_finishWay, _finishLine) = (new Vector2((float)Math.Cos(_heading), (float)Math.Sin(_heading)), new Vector2((float)FocusX, (float)FocusY));
    }

    private const double RevealSeconds = 3.6;
    private double _revealLeft;
    private PanelContainer? _revealCard;

    // a new outing gets a short look around the spot with its card (game/js/uitjescene.js, uitjepaneel.js)
    private void RevealOn(IEvent happened)
    {
        var what = happened switch
        {
            Gde.Business.SnackBarOpened e when e.Player == Me => "outing.snackbar",
            Gde.Economy.HouseBought e when e.Player == Me => "outing.safehouse",
            ActivityStarted { Activity: "hoogvlieger" } e when e.Player == Me => "outing.wheel",
            _ => null,
        };
        if (what is null || Ui.UiTheme.Calm || _driving) return;
        _revealLeft = RevealSeconds;
        _revealCard?.QueueFree();
        var layer = new CanvasLayer { Layer = 3 };
        AddChild(layer);
        _revealCard = new PanelContainer { AnchorLeft = 0.5f, AnchorRight = 0.5f, AnchorTop = 0.1f, AnchorBottom = 0.1f, GrowHorizontal = Control.GrowDirection.Both };
        var box = new VBoxContainer();
        box.AddChild(new ColorRect { Color = new Color(what == "outing.snackbar" ? "f9c80e" : what == "outing.safehouse" ? "2f7d46" : "c8102e"), CustomMinimumSize = new Vector2(320, 6) });
        box.AddChild(new Label { Text = _texts[new TextKey("outing.kicker")], HorizontalAlignment = HorizontalAlignment.Center, ThemeTypeVariation = "WorldLabel" });
        var title = new Label { Text = _texts[new TextKey(what)], HorizontalAlignment = HorizontalAlignment.Center };
        UiTheme.SetSize(title, UiTheme.ButtonSize);
        box.AddChild(title);
        _revealCard.AddChild(box);
        layer.AddChild(_revealCard);
    }

    private bool RevealCamera(double delta)
    {
        if (_revealLeft <= 0) return false;
        if ((_revealLeft -= delta) <= 0)
        {
            _revealCard?.GetParent().QueueFree();
            _revealCard = null;
            _snapCamera = true;
            return false;
        }
        var turn = (float)(Math.PI * 0.75 + (1 - _revealLeft / RevealSeconds) * Math.PI * 0.8);
        var heart = _walker.Position + Vector3.Up * 1.4f;
        _camera.Position = Unblocked(heart, heart + new Vector3(Mathf.Cos(turn) * 11, 4.5f, Mathf.Sin(turn) * 11));
        _camera.LookAt(heart);
        return true;
    }

    /// <summary>Takes the camera while the finish is shown.</summary>
    private bool FinishCamera(double delta)
    {
        if (_finishLeft <= 0) return false;
        _finishLeft -= delta;
        var t = (float)(FinishSeconds - _finishLeft);
        var body = _driving ? _car.Position : _walker.Position;
        var side = new Vector2(-_finishWay.Y, _finishWay.X);
        var at = _finishLine + _finishWay * (7 + t * 0.5f) + side * 7.5f;
        var eye = Scene(at.X, at.Y, body.Y + 1.5);
        _camera.Fov = Math.Clamp(52 - t * 2, 38, 52);
        _camera.Position = Unblocked(body + Vector3.Up * 1.1f, eye);
        _camera.LookAt(body + Vector3.Up * 1.1f);
        if (_finishLeft <= 0) _snapCamera = true;
        return true;
    }
}
