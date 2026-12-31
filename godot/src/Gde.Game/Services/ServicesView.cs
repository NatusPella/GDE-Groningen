using Gde.Game.Controls;
using System.Globalization;
using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.Ui;
using Gde.Services;
using Godot;

namespace Gde.Game.Services;

/// <summary>
/// Shows events, street scenes, emergency vehicles, incidents and their messages for one player. Reads the
/// simulation and only talks back through commands. Call <see cref="OnTick"/> after every simulation step and
/// <see cref="UpdateFrame"/> once per frame.
/// </summary>
public sealed partial class ServicesView : Node3D
{
    private const double NoticeSeconds = 5, CallNoticeRange = 900;

    private readonly Simulation _simulation;
    private readonly ServicesModule _services;
    private readonly Texts _texts;
    private readonly PlayerId _me;
    private CharacterRenderer _people = null!;
    private Camera3D _camera = null!;
    private Label _notice = null!, _hint = null!;
    private readonly Queue<string> _notices = new();
    private double _noticeLeft, _time, _originX, _originY, _focusX, _focusY;

    private ServicesView(Simulation simulation, ServicesModule services, Texts texts, PlayerId me)
    {
        (_simulation, _services, _texts, _me) = (simulation, services, texts, me);
    }

    public static ServicesView Create(Simulation simulation, ServicesModule services, Texts texts, PlayerId me) => new(simulation, services, texts, me);

    public override void _Ready()
    {
        _people = CharacterRenderer.CreateStreet(Characters.StreetChannel.Services);
        AddChild(_people);
        var layer = new CanvasLayer();
        AddChild(layer);
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        layer.AddChild(root);
        SafeArea.Keep(root, Inset.Hud);
        _notice = ScreenLabel(root, 24, 0.2f, 0.13f, 0.8f, 0.3f);
        _hint = ScreenLabel(root, 20, 0.25f, 0.93f, 0.75f, 0.98f);
        UiZones.Adopt(_notice, UiZone.Top);
        UiZones.Adopt(_hint, UiZone.Bottom, UiTheme.HelpSize);
        _services.Surroundings.InView = InView;
        ReadyEmergency();
        ReadyIncidents();
    }

    private static Label ScreenLabel(Control root, int size, float left, float top, float right, float bottom)
    {
        var label = new Label { HorizontalAlignment = HorizontalAlignment.Center, AutowrapMode = TextServer.AutowrapMode.WordSmart };
        UiTheme.SetSize(label, size);
        label.ThemeTypeVariation = "WorldLabel";
        root.AddChild(label);
        (label.AnchorLeft, label.AnchorTop, label.AnchorRight, label.AnchorBottom) = (left, top, right, bottom);
        return label;
    }

    private string T(TextKey key) => _texts[key];
    private string F(string key, params object[] args) => string.Format(Gde.Core.DutchCulture.Culture, _texts[new TextKey(key)], args);

    private void Notice(string text)
    {
        // a flood of messages is of no use to anyone: keep the newest few
        if (_notices.Count >= 4) _notices.Dequeue();
        _notices.Enqueue(text);
    }

    private Vector3 Scene(WorldPos where) => new((float)(where.X - _originX), (float)where.Height, (float)(where.Y - _originY));

    private double FromFocus(WorldPos where) => Math.Sqrt(Math.Pow(where.X - _focusX, 2) + Math.Pow(where.Y - _focusY, 2));

    private bool InView(WorldPos where) => _camera is not null && IsInstanceValid(_camera) && _camera.IsPositionInFrustum(Scene(where) + Vector3.Up);

    public void OnTick()
    {
        TickEmergency();
        foreach (var happened in _simulation.LastEvents) Handle(happened);
    }

    /// <summary>One thing that happened; a guest hears it from the host instead of from its own step.</summary>
    public void Handle(IEvent happened)
    {
        switch (happened)
        {
            case CityEventStarted started when _services.Catalog.Events.FirstOrDefault(e => e.Id == started.Id) is { } e:
                Notice(F("servicesui.event.started", T(e.Name), T(e.Place)));
                break;
            case CityEventVisited visit when visit.Player == _me:
                Notice(T(visit.Name) + "\n" + T(visit.Body));
                break;
            case EmergencyCallStarted call when call.Service != ServiceKind.Ambulance && FromFocus(call.Where) < CallNoticeRange:
                Notice(T(call.Text));
                break;
            case SirenToggled siren when siren.Player == _me:
                Notice(T(siren.Text));
                break;
            case QuakeReaction reaction:
                Notice(F("servicesui.quake.voices", T(reaction.First), T(reaction.Second)));
                break;
            case QuakeNews news:
                Notice(T(news.Text).Replace("{m}", news.Magnitude.ToString("0.0", Gde.Core.DutchCulture.Culture)));
                break;
            case AlgaeNews algae when algae.Player == _me:
                Notice(T(algae.Text));
                break;
            case AlgaeSwimWarning warning when warning.Player == _me:
                Notice(T(warning.Text));
                break;
            case StreetSceneLine line:
                SceneLine(line);
                break;
            case StreetHelped helped:
                Helped(helped);
                break;
        }
    }

    /// <summary>Coordinates in world metres; <paramref name="blend"/> between the last two ticks.</summary>
    public void UpdateFrame(double delta, float blend, double originX, double originY, double focusX, double focusY, Camera3D camera)
    {
        (_originX, _originY, _focusX, _focusY, _camera) = (originX, originY, focusX, focusY, camera);
        _time += delta;
        _people.Begin();
        UpdateEvents(delta);
        UpdateScenes(delta);
        UpdateMatchday();
        UpdateTourists();
        _people.Draw(1, originX, originY, camera, delta);
        UpdateEmergency(blend);
        SprayHoses(delta);
        UpdateIncidents(delta);

        _noticeLeft -= delta;
        if (_noticeLeft <= 0)
        {
            _notice.Text = _notices.TryDequeue(out var next) ? next : "";
            _noticeLeft = _notice.Text == "" ? 0 : NoticeSeconds;
        }
        _hint.Text = _services.Surroundings.SirenVehicle(_me) ? T(new TextKey("servicesui.siren.hint")) : "";
    }

    /// <summary>Where the commands of this player go; a session of several players sets this.</summary>
    public Action<ICommand>? Send { get; set; }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (GameInput.Shared.Pressed(happened, "vehicle_siren") && _services.Surroundings.SirenVehicle(_me))
        {
            ICommand siren = new ToggleSirenCommand(_me);
            if (Send is { } send) send(siren);
            else _simulation.Enqueue(siren);
        }
    }
}
