using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;
using Godot;

namespace Gde.Game.Multiplayer.Test;

/// <summary>
/// <c>--scenario=load</c> with the roles host and guest: the guest proposes a saved game of its own, the host says J,
/// both are in the loaded world, each with the money that belongs to them, and the guest takes it home (#2106).
/// </summary>
public partial class LanTest
{
    private const long Saved = 4321;
    private long _hostMoney;
    private WorldPos _loadedAt;
    private int _asked2;

    private bool Loading => _args.GetValueOrDefault("--scenario") == "load";

    private void LoadSides()
    {
        _events.Clear();
        _lan.DrainEvents(_events);
        if (_args["--role"] == "third") LoadThird();
        else if (_hosting) LoadHost();
        else LoadGuest();
    }

    private long Money(PlayerId player) => _session.Economy.Wallet.Balance(player);

    private void LoadHost()
    {
        var guest = new PlayerId(2);
        var wallet = _session.Economy.Wallet;
        switch (_phase)
        {
            case 0 when _session.Simulation.Players.Count == 3:
                File.WriteAllText(Signal("all"), "");
                Next("both joined");
                break;
            // the question is on the panel; leave it a moment, take the picture, then J
            case 1 when _votes.AskedText is { } asked && _phaseTime > 0.5:
                if (_asked2++ == 0) GD.Print($"host: asked \"{asked}\"");
                if (_asked2 < 30) break;
                if (!Check(asked.Contains("laden"), "the question says what is proposed")) return;
                if (_args.GetValueOrDefault("--shot") is { } shot)
                    Check(GetViewport().GetTexture().GetImage().SavePng(shot) == Error.Ok, "picture taken");
                _hostMoney = Money(_lan.Me);
                _votes.Answer(true);
                Next("said yes");
                break;
            case 2 when wallet.Balance(guest) == Saved:
                if (!Check(Money(_lan.Me) == _hostMoney, $"the host keeps the own money, {_hostMoney} became {Money(_lan.Me)}")) return;
                Check(_session.Simulation.Players.All(p => p.Connected), "everybody is still in");
                Next("loaded");
                break;
            case 3 when File.Exists(Signal("done")):
                GD.Print("PASS host");
                Finish(0);
                break;
        }
    }

    // a third player, who answers nothing: with three the proposer no longer decides alone, so there is a question
    private void LoadThird()
    {
        switch (_phase)
        {
            case 0 when File.Exists(Signal("code")) && File.Exists(Signal("guest-in")) && _phaseTime > 0.5:
                Check(_lan.JoinAddress("127.0.0.1", File.ReadAllText(Signal("code")), "Derde"), "join starts");
                Next("joining");
                break;
            case 1 when File.Exists(Signal("done")):
                GD.Print("PASS third");
                Finish(0);
                break;
        }
    }

    private void LoadGuest()
    {
        switch (_phase)
        {
            case 0 when File.Exists(Signal("code")) && _phaseTime > 0.5:
                Check(_lan.JoinAddress("127.0.0.1", File.ReadAllText(Signal("code")), "Gast"), "join starts");
                Next("joining");
                break;
            case 1 when !File.Exists(Signal("guest-in")) && _lan.Guest is { } first && first.TryGetMe(out _):
                File.WriteAllText(Signal("guest-in"), "");
                break;
            case 1 when File.Exists(Signal("all")) && _lan.Guest is { } view && view.TryGetMe(out var me) && me.Position != default && _phaseTime > 4:
                // a game of this player's own from before: more money, and a little way off
                var own = _lan.OwnWithEarnings()!;
                own["local"] = 1;
                own["players"] = new JsonArray(new JsonObject
                {
                    ["id"] = 1, ["name"] = "Gast", ["x"] = me.Position.X + 30, ["y"] = me.Position.Y, ["h"] = me.Position.Height, ["heading"] = 0.0,
                });
                var key = _session.Economy.Wallet.Key;
                var systems = own["systems"]!.AsObject();
                if (systems[key] is not JsonObject accounts) systems[key] = accounts = [];
                accounts["1"] = new JsonObject { ["money"] = Saved, ["stars"] = 0 };
                _loadedAt = new WorldPos(me.Position.X + 30, me.Position.Y);
                if (!Check(_session.Saves.Write(1, own, "proef") == Gde.Saving.WriteStatus.Ok, "slot written")) return;
                _lan.ProposeLoad(1);
                Next("proposed");
                break;
            case 2 when _events.OfType<GroupGameLoaded>().FirstOrDefault(e => e.Player == _lan.Me) is { } loaded:
                if (!Check(loaded.By == _lan.Me && loaded.At.DistanceTo(_loadedAt) < 1, $"placed where the slot was, {loaded.At.DistanceTo(_loadedAt):0} m off")) return;
                // what the game does on this event: stand where the group stands now
                _lan.Submit(new MoveCommand(_lan.Me, loaded.At, 0));
                Next("loaded");
                break;
            case 3 when _phaseTime > 3:
                if (!Check(_lan.Role == LanRole.Guest && _lan.Guest!.TryGetStatus(out var status) && status.Money == Saved, "the group has the guest's saved money")) return;
                Check(_lan.Guest!.TryGetMe(out var here) && here.Position.DistanceTo(_loadedAt) < 10, "the guest stands there for the host too");
                var kept = _lan.OwnWithEarnings()?["systems"]?[_session.Economy.Wallet.Key]?["1"]?["money"]?.ToString();
                if (!Check(kept == Saved.ToString(), $"the own game is the loaded one, money {kept}")) return;
                File.WriteAllText(Signal("done"), "");
                GD.Print("PASS guest");
                Finish(0);
                break;
        }
    }
}
