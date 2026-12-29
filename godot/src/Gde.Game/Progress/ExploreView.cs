using Gde.Game.Ui;
using Gde.Core;
using Gde.Game.City;
using Gde.Game.Controls;
using Gde.Progress;
using Godot;

namespace Gde.Game.Progress;

/// <summary>Birds and other animals, things to find and the kiss key of the local player.</summary>
public partial class ExploreView : Node3D
{
    private const double HeartSeconds = 1.6;

    private readonly GameSession _session = null!;
    private readonly PlayerId _me;
    private readonly Func<WorldPos?> _companion = null!;
    private readonly Func<bool> _free = null!;
    private readonly Action<string, WorldPos, double>? _sound;
    private BirdView _birds = null!;
    private WildlifeView _wildlife = null!;
    private CollectiblesView _finds = null!;
    private VendingView _machines = null!;
    private PoolView _pool = null!;
    private Label3D _heart = null!;
    private WorldPos _focus, _partner;
    private double _originX, _originY, _heartLeft;
    private Gde.Activities.Lure _lure;

    public event Action<ICommand>? Command;

    public ExploreView() => throw new NotSupportedException();

    /// <param name="companion">Where the own companion walks, null without one.</param>
    /// <param name="free">The player walks and no screen is open.</param>
    public ExploreView(GameSession session, PlayerId me, Func<WorldPos?> companion, Func<bool> free, Action<string, WorldPos, double>? sound = null) =>
        (_session, _me, _companion, _free, _sound) = (session, me, companion, free, sound);

    public override void _Ready()
    {
        AddChild(_birds = new BirdView(_session));
        AddChild(_wildlife = new WildlifeView(_session, _sound) { Me = _me });
        AddChild(_finds = new CollectiblesView(_session, _me));
        AddChild(_machines = new VendingView(_session));
        AddChild(_pool = new PoolView());
        AddChild(_heart = new WorldSign
        {
            Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.008f, FontSize = 72, OutlineSize = 16, Visible = false,
        });
    }

    public void Plough(double x, double y) => _birds.Plough(x, y);

    public void PigeonStreken(bool giant, bool storm) => (_birds.PigeonScale, _birds.Stormy) = (giant ? 6 : 1, storm);
    public WildlifeView Wildlife => _wildlife;

    public void UpdateFrame(double delta, double originX, double originY, WorldPos focus)
    {
        (_originX, _originY, _focus) = (originX, originY, focus);
        _machines.UpdateFrame(originX, originY, focus);
        _birds.UpdateFrame(delta, originX, originY, focus);
        _wildlife.UpdateFrame(delta, originX, originY, focus);
        _finds.UpdateFrame(delta, originX, originY, focus);
        _pool.UpdateFrame(originX, originY, focus, _session.World.Terrain!.GroundHeight);
        // only for whoever is on foot: nothing tinkles in a car or behind a menu
        var distance = double.PositiveInfinity;
        var egg = default(WorldPos);
        if (_free()) distance = _finds.NearestEgg(focus, out egg);
        if (_lure.Tick(delta, distance) is { } call) _sound?.Invoke("synth_lure" + call.Tone, egg, call.Strength);
        _heartLeft -= delta;
        _heart.Visible = _heartLeft > 0;
        if (_heart.Visible)
            _heart.Position = new Vector3((float)(_partner.X - originX), (float)(_partner.Height + 2.3 + (HeartSeconds - _heartLeft) * 0.4), (float)(_partner.Y - originY));
    }

    public void Handle(IEvent happened)
    {
        _wildlife.Handle(happened);
        if (happened is not GestureMade made || made.Player != _me) return;
        _heart.Text = made.Kiss ? "♥" : "★";
        _heart.Modulate = made.Kiss ? new Color(0.95f, 0.3f, 0.4f) : new Color(1, 0.85f, 0.2f);
        _heartLeft = HeartSeconds;
    }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (!GameInput.Shared.Pressed(happened, "foot_kiss") || !_free() || Partner() is not { } partner) return;
        _partner = partner;
        Command?.Invoke(new CompanionGesture(_me));
        GetViewport().SetInputAsHandled();
    }

    // the companion, or else another player next to you
    private WorldPos? Partner()
    {
        if (_companion() is { } mate && mate.DistanceTo(_focus) <= ExplorationSystem.GestureReach) return mate;
        foreach (var player in _session.Simulation.Players)
            if (player.Connected && player.Id != _me && player.Position.DistanceTo(_focus) <= ExplorationSystem.GestureReach) return player.Position;
        return null;
    }
}
