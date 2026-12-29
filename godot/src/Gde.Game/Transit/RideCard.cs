using Gde.Atlas;
using Gde.Core;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The picture of a journey, in the style of the loading screens: the way there with the vehicle moving along it. The
/// player is at the goal already, so it can be skipped at any moment and holds nothing up.
/// </summary>
public sealed partial class RideCard(Texts texts) : CanvasLayer
{
    private const double Length = 4;

    private Control _root = null!;
    private Control? _card;
    private Track? _track;
    private Travelled? _ride;
    private double _time;

    public bool Riding => _ride is not null;

    public override void _Ready()
    {
        // over the HUD and the map; a loading screen takes its place (see _Process)
        Layer = 10;
        _root = new Control { Visible = false };
        _root.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        _root.GuiInput += happened =>
        {
            if (happened is InputEventMouseButton { Pressed: true }) End();
        };
        AddChild(_root);
    }

    public void Start(Travelled ride)
    {
        (_ride, _time) = (ride, 0);
        Build(ride);
        _root.Visible = true;
    }

    private void Build(Travelled ride)
    {
        _card?.QueueFree();
        var (icon, photo) = ride.Mode switch
        {
            "Train" => ("trein", "luchtfoto"),
            "Bus" => ("bus", "ringrace"),
            _ => ("auto", "achtervolging"),
        };
        var s = TitleArt.Scale(_root.GetViewportRect().Size);
        _card = LoadingScreen.Background(photo);
        _card.MouseFilter = Control.MouseFilterEnum.Ignore;
        var mode = string.Format(texts[new TextKey($"map.travel.{ride.Mode}")], "").Trim().ToLowerInvariant();
        var minutes = Math.Max(1, (int)Math.Round(ride.Seconds / 60));
        var column = LoadingScreen.Headed(s, icon, $"{string.Format(texts[new TextKey("map.travel.ride")], mode)} · ± {minutes} min");
        column.AddChild(_track = new Track(s, "plek", icon));
        column.AddChild(TitleArt.Label(texts[new TextKey("map.travel.skip")], (int)(20 * s), false));
        LoadingScreen.Strip(_card, column, s);
        _root.AddChild(_card);
    }

    private void End()
    {
        _ride = null;
        _root.Visible = false;
    }

    public override void _Process(double delta)
    {
        if (_ride is null) return;
        // the goal has to load: that screen shows the journey, never two pictures on top of each other
        if (LoadingScreen.Up)
        {
            End();
            return;
        }
        if ((_time += delta) >= Length) End();
        else _track!.Progress = (float)Mathf.SmoothStep(0, 1, _time / Length);
    }

    // the key that ends the picture does nothing else
    public override void _UnhandledInput(InputEvent happened)
    {
        if (_ride is null || !GameInput.Shared.Pressed(happened, "foot_interact")) return;
        End();
        GetViewport().SetInputAsHandled();
    }
}
