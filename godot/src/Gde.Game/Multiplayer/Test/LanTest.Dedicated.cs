using Gde.Core;
using Gde.Net;
using Godot;

namespace Gde.Game.Multiplayer.Test;

/// <summary>
/// <c>--scenario=dedicated --server=127.0.0.1:port --code=...</c> with the roles one and two against a headless
/// dedicated server (scripts/server_test.sh, which also types the operator's commands): both join and see each
/// other move, keep their seats over a restart of the session, two is removed from the console, one gets the new
/// code and sees the server stop.
/// </summary>
public partial class LanTest
{
    private readonly List<PlayerView> _seen = [];
    private string _oldCode = "";

    private bool There(string name) => File.Exists(Signal(name));

    private void Join(string code) =>
        Check(_lan.JoinAddress(_args["--server"], code, _args["--role"] == "one" ? "Gast" : "Derde"), "join starts");

    private WorldPos? PositionOfOther()
    {
        _lan.CopyPlayers(_seen);
        foreach (var p in _seen)
            if (p.Id != _lan.Me && p.Connected) return p.Position;
        return null;
    }

    private void Dedicated()
    {
        var one = _args["--role"] == "one";
        var guest = _lan.Role == LanRole.Guest ? _lan.Guest : null;
        switch (_phase)
        {
            case 0 when There(one ? "up" : "in-one"):
                // without the code there is no session
                Join(one ? _args["--code"] : "ZZZZ9999");
                Next("joining");
                break;
            case 1 when !one && !_lan.Online:
                Check(_lan.Message?.Id is { } why && why != "multiplayer.ended", "a wrong code is refused");
                GD.Print($"two: refused with a wrong code, {_lan.Message?.Id}");
                Join(_args["--code"]);
                Next("joining with the right code");
                _phase = 1;
                break;
            // the traffic takes a moment in a world that was just loaded
            case 1 when guest is not null && guest.TryGetMe(out var me) && _phaseTime > 3 && guest.Count("traffic") > 0:
                Check(guest.TryGetStatus(out var status) && status.Money > 0, "status replicated");
                (_seat, _start) = (_lan.Me, me.Position);
                File.WriteAllText(Signal($"in-{_args["--role"]}"), _lan.Me.Value.ToString());
                _phase = 1;
                Next("in");
                break;
            // one walks off, two watches it happen
            case 2 when one && guest is not null && There("in-two"):
                var to = new WorldPos(_start.X + Math.Min(12, _phaseTime * 4), _start.Y, _start.Height);
                _lan.Submit(new MoveCommand(_lan.Me, to, 0));
                if (There("seen")) Next("was seen moving");
                break;
            case 2 when !one && guest is not null:
                if (PositionOfOther() is not { } other) break;
                if (_stagedAt is not { } first) _stagedAt = other;
                else if (other.DistanceTo(first) > 6)
                {
                    Mark("seen");
                    Next("saw the other one move");
                }
                break;
            // the operator restarts the session
            case 3 when !_lan.Online:
                Check(_lan.Message?.Id == "multiplayer.ended", $"session over, got {_lan.Message?.Id}");
                Next("session ended for the restart");
                break;
            case 4 when There("up-again"):
                Join(_args["--code"]);
                Next("rejoining");
                break;
            case 5 when guest is not null && guest.TryGetMe(out _) && PositionOfOther() is not null && _phaseTime > 2:
                Check(_lan.Me == _seat, $"same seat, was {_seat.Value}, now {_lan.Me.Value}");
                _oldCode = _lan.RoomCode;
                Mark($"back-{_args["--role"]}");
                Next("back in the same seat");
                break;
            // the console removes two
            case 6 when !one && !_lan.Online:
                Check(_lan.Message?.Id == "multiplayer.kicked", $"told why, got {_lan.Message?.Id}");
                Pass();
                break;
            case 6 when one && _lan.Role == LanRole.Guest && _lan.RoomCode != _oldCode && PositionOfOther() is null:
                Mark("new-code");
                Next("alone, with a new code");
                break;
            case 7 when !_lan.Online:
                Check(_lan.Message?.Id == "multiplayer.ended", $"server stopped, got {_lan.Message?.Id}");
                Pass();
                break;
        }
    }
}
