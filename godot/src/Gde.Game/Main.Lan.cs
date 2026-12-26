using Gde.Core;
using Gde.Game.Multiplayer;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>
/// Playing together on the local network (--host or --join=code). The host sees everything this game shows; a guest
/// sees the streets, vehicles, walkers and other players, and can walk and drive. See <see cref="LanGame"/>.
/// </summary>
public partial class Main
{
    private readonly List<IEvent> _guestEvents = [];
    private LanGame? _lan;
    private RemotePlayers? _remote;
    private SceneActors? _guestActors;
    private string _roomShown = "";
    private TextKey? _lanMessage;

    private PlayerId Me => _lan?.Me ?? new PlayerId(1);
    private bool Online => _lan?.Online ?? false;
    private bool Guest => _lan?.Role == LanRole.Guest;

    private void Send(ICommand command)
    {
        if (_lan is null) _session.Simulation.Enqueue(command);
        else _lan.Submit(command);
    }

    private void SetupMultiplayer(string world, Dictionary<string, string> args)
    {
        var host = args.ContainsKey("--host");
        if (!host && !args.ContainsKey("--join")) return;
        _lan = new LanGame(_session, world, Me);
        var name = args.GetValueOrDefault("--name") ?? "";
        var code = args.GetValueOrDefault("--join") ?? "";
        var ok = host ? _lan.Host(name)
            : args.TryGetValue("--address", out var address) ? _lan.JoinAddress(address, code, name)
            : _lan.Join(code, name);
        if (!ok) Godot.GD.PushWarning($"multiplayer: {_lan.Message?.Id}");
        _remote = new RemotePlayers(_texts);
        AddChild(_remote);
        _hud?.Say("multiplayer.visible");
    }

    private void UpdateMultiplayer(double delta)
    {
        if (_lan is null) return;
        _lan.Update(delta);
        _remote!.Show(_lan, _originX, _originY);
        if (_lan.Message is { } message && message != _lanMessage)
        {
            _lanMessage = message;
            _hud?.Say(message.Id);
            Godot.GD.Print($"multiplayer: {message.Id}");
        }
        if (_lan.RoomCode.Length == 0 || _lan.RoomCode == _roomShown || _lan.Role != LanRole.Hosting) return;
        _roomShown = _lan.RoomCode;
        _hud?.SayText(string.Format(T("ui.room"), _roomShown));
        Godot.GD.Print($"multiplayer: room code {_roomShown}");
    }

    private void SimulateGuest(double delta)
    {
        var guest = _lan!.Guest!;
        _accumulator = Math.Min(_accumulator + delta, 0.25);
        while (_accumulator >= Simulation.TickSeconds)
        {
            _accumulator -= Simulation.TickSeconds;
            // no movement before the host has given this player a place
            if (!guest.TryGetMe(out var me)) continue;
            if (_guestActors is null) EnterGuestWorld(me.Position);
            if (guest.TryGetMyVehicle(out var mine))
            {
                Send(new DriveCommand(Me, (Held(Godot.Key.W) ? 1 : 0) - (Held(Godot.Key.S) ? 1 : 0),
                    (Held(Godot.Key.D) ? 1 : 0) - (Held(Godot.Key.A) ? 1 : 0), Held(Godot.Key.Space) ? 1 : 0));
                Send(new MoveCommand(Me, mine.Position, mine.Heading));
                _driving = true;
                (_x, _y, _z, _heading, _speed) = (mine.Position.X, mine.Position.Y, mine.Position.Height, Math.PI / 2 - mine.Heading, mine.Speed);
            }
            else
            {
                if (_driving) (_walkX, _walkY, _walkZ, _driving) = (me.Position.X, me.Position.Y, me.Position.Height, false);
                Send(new MoveCommand(Me, Focus, Math.PI / 2 - _heading));
            }
        }
        _guestEvents.Clear();
        _lan.DrainEvents(_guestEvents);
        _counter?.OnEvents(_guestEvents);
        foreach (var happened in _guestEvents) Handle(happened);
    }

    private void EnterGuestWorld(WorldPos at)
    {
        Godot.Color dark = new(0.08f, 0.09f, 0.14f);
        Actors Box(int capacity, float wide, float high, float deep) =>
            new(this, capacity, (new Godot.Vector3(wide, high, deep), new Godot.Vector3(0, high / 2, 0), null));
        _guestActors = new SceneActors(Box(260, 1.8f, 1.2f, 4.1f), Box(140, 0.4f, 1.4f, 1.6f), Box(70, 1.9f, 1.3f, 4.4f),
            Box(32, 1.75f, 1.2f, 4.0f), Box(400, 0.45f, 1.75f, 0.28f), Box(120, 0.32f, 1.1f, 0.22f));
        Relocate(at);
    }

    private void DrawGuest()
    {
        if (_guestActors is not { } actors) return;
        _lan!.Guest!.Fill(actors);
        actors.Cars.Draw(1, _originX, _originY);
        actors.Bikes.Draw(1, _originX, _originY);
        actors.Police.Draw(1, _originX, _originY);
        actors.Vehicles.Draw(1, _originX, _originY);
        actors.Adults.Draw(1, _originX, _originY);
        actors.Children.Draw(1, _originX, _originY);
    }

    private void ShowGuestHud()
    {
        if (_hud is null || !_lan!.Guest!.TryGetStatus(out var status)) return;
        _hud.Status(status.Money, status.Stars, TimeSpan.FromHours(status.Hour));
        _hud.Show(null, _driving ? "ui.help_drive" : "ui.help_foot", _driving ? (int)Math.Round(Math.Abs(_speed) * 3.6) : null);
        var goal = status.Title.Length == 0 ? "" : T(status.Title);
        if (status.Label.Length > 0) goal += "\n" + T(status.Label);
        _hud.Goal(goal);
    }
}
