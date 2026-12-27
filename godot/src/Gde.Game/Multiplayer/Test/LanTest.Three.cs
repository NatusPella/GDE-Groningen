using Gde.Core;
using Gde.Net;
using Godot;

namespace Gde.Game.Multiplayer.Test;

/// <summary>
/// <c>--scenario=three</c> with the roles host, guest and third. The third leaves and comes back to its own seat,
/// the host is voted out and both others stay, then the new host closes the game and the third takes over.
/// </summary>
public partial class LanTest
{
    private bool _waited;
    private PlayerId _seat;

    private bool Three => _args.GetValueOrDefault("--scenario") is "three" or "server";

    private int Connected => _session.Simulation.Players.Count(p => p.Connected);

    private void Mark(string name) => File.WriteAllText(Signal(name), "");

    private void ThreeSides()
    {
        _events.Clear();
        _lan.DrainEvents(_events);
        _waited |= _lan.Message?.Id == "multiplayer.waiting";
        if (_args["--scenario"] == "server")
        {
            JoinServer();
            return;
        }
        switch (_args["--role"])
        {
            case "host": ThreeHost(); break;
            case "guest": ThreeSuccessor(); break;
            default: ThreeThird(); break;
        }
    }

    // --scenario=server --server=127.0.0.1:port --code=...: the game joins a dedicated server by address
    private void JoinServer()
    {
        switch (_phase)
        {
            case 0:
                Check(_lan.JoinAddress(_args["--server"], _args["--code"], "Gast"), "join starts");
                Next("joining");
                break;
            case 1 when _lan.Role == LanRole.Guest && _lan.Guest is { } guest && guest.TryGetMe(out var me) && _phaseTime > 3:
                Check(guest.TryGetStatus(out var status) && status.Money > 0, "status replicated");
                Check(guest.Count("traffic") > 0, "traffic from the server");
                _start = me.Position;
                _lan.Leave();
                Pass();
                break;
        }
    }

    private void ThreeHost()
    {
        switch (_phase)
        {
            case 0 when Connected == 3 && _phaseTime > 3:
                Mark("all");
                Next("three players");
                break;
            case 1 when File.Exists(Signal("rejoined")) && _phaseTime > 2:
                // what a passed vote publishes; the vote itself is covered by the pure tests
                _session.Simulation.Publish(new PlayerVotedOut(_lan.Me));
                Next("voted out");
                break;
            case 2 when !_lan.Online:
                Check(_lan.Message?.Id == "multiplayer.kicked", $"told why, got {_lan.Message?.Id}");
                Pass();
                break;
        }
    }

    private bool Joins(string after)
    {
        if (_phase != 0) return false;
        if (!File.Exists(Signal(after)) || _phaseTime < 0.5) return true;
        Check(_lan.JoinAddress("127.0.0.1", File.ReadAllText(Signal("code")), _args["--role"] == "guest" ? "Gast" : "Derde"), "join starts");
        Next("joining");
        return true;
    }

    private void ThreeSuccessor()
    {
        if (Joins("code")) return;
        switch (_phase)
        {
            case 1 when _lan.Role == LanRole.Guest:
                Mark("guest-in");
                Next("joined");
                break;
            case 2 when _lan.Role == LanRole.Hosting:
                Next("took over");
                break;
            case 3 when File.Exists(Signal("followed")):
                Check(Connected == 2, $"two left, got {Connected}");
                // what closing the window does
                _lan.LeaveAndWait();
                Check(!_lan.Online, "left");
                Pass();
                break;
        }
    }

    private void ThreeThird()
    {
        if (Joins("guest-in")) return;
        switch (_phase)
        {
            case 1 when _lan.Role == LanRole.Guest && File.Exists(Signal("all")):
                _seat = _lan.Me;
                _lan.Leave();
                Next("left");
                break;
            case 2 when _phaseTime > 1:
                Check(_lan.JoinAddress("127.0.0.1", File.ReadAllText(Signal("code")), "Derde"), "rejoin starts");
                Next("rejoining");
                break;
            case 3 when _lan.Role == LanRole.Guest:
                Check(_lan.Me == _seat, $"same seat, was {_seat.Value}, now {_lan.Me.Value}");
                _waited = false;
                Mark("rejoined");
                Next("back");
                break;
            case 4 when !_lan.Online:
                Fail($"fell out of the session: {_lan.Message?.Id}");
                break;
            case 4 when _waited && _lan.Role == LanRole.Guest && _lan.Message?.Id == "multiplayer.joined" && _phaseTime > 2:
                Mark("followed");
                _waited = false;
                Next("followed the new host");
                break;
            case 5 when _lan.Role == LanRole.Hosting:
                Check(_lan.Me == _seat, "kept the seat");
                Pass();
                break;
        }
    }

    private void Pass()
    {
        GD.Print($"PASS {_args["--role"]}");
        Finish(0);
    }
}
