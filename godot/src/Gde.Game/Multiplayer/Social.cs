using Gde.Atlas;
using Gde.Core;
using Gde.Economy;

namespace Gde.Game.Multiplayer;

/// <summary>Goal shares the own waypoint: the others choose for themselves whether to follow it (game/js/multiplayergoal.js).</summary>
public enum PingKind { Here, Help, Look, Goal }

/// <summary>One of the fixed sentences or emotes; only its number crosses the network, never free text.</summary>
public sealed record SayCommand(PlayerId Player, int Phrase) : ICommand;

/// <summary>A call for attention at a place: come here, help, or look there.</summary>
public sealed record PingCommand(PlayerId Player, PingKind Kind, WorldPos Where) : ICommand;

/// <summary>Money from the own wallet to another player.</summary>
public sealed record GiveMoneyCommand(PlayerId Player, PlayerId To, long Amount) : ICommand;

public sealed record PhraseSaid(PlayerId Player, int Phrase) : IEvent;
public sealed record Pinged(PlayerId Player, PingKind Kind, WorldPos Where) : IEvent;
public sealed record MoneyGiven(PlayerId Player, PlayerId To, long Amount) : IEvent;

/// <summary>
/// The fixed list of game/js/multiplayerphrases.js; the text of number n is multiplayer.phrase.n. From
/// <see cref="FirstEmote"/> on it is something a player does, not says.
/// </summary>
public static class Phrases
{
    public const int Count = 15, FirstEmote = 8;
}

/// <summary>
/// Calls, sentences and money between players. The host's simulation checks and limits; muting and whether somebody
/// wants sentences at all are each player's own (<see cref="SocialInbox"/>).
/// </summary>
public sealed class SocialSystem(WalletSystem wallet) : ISystem
{
    public const long MaxGift = 1_000_000;
    private const int Burst = 5;
    private const double Between = 1.5, Window = 15;

    private readonly Dictionary<PlayerId, List<long>> _said = [];

    public string Key => "multiplayer.social";

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case SayCommand say when say.Phrase is >= 0 and < Phrases.Count && Allowed(say.Player, context):
                context.Publish(new PhraseSaid(say.Player, say.Phrase));
                break;
            case PingCommand ping when Enum.IsDefined(ping.Kind) && MapSystem.OnTheMap(ping.Where) && Allowed(ping.Player, context):
                context.Publish(new Pinged(ping.Player, ping.Kind, ping.Where));
                break;
            case GiveMoneyCommand give when give.Player != give.To && give.Amount is > 0 and <= MaxGift && context.Find(give.To) is { Connected: true }:
                if (!wallet.TrySpend(give.Player, give.Amount, new TextKey("multiplayer.gift.sent"), context)) return;
                wallet.Earn(give.To, give.Amount, new TextKey("multiplayer.gift.got"), context);
                context.Publish(new MoneyGiven(give.Player, give.To, give.Amount));
                break;
        }
    }

    private bool Allowed(PlayerId player, SimContext context)
    {
        if (!_said.TryGetValue(player, out var times)) _said[player] = times = [];
        times.RemoveAll(t => (context.Tick - t) * context.Delta > Window);
        if (times.Count >= Burst || (times.Count > 0 && (context.Tick - times[^1]) * context.Delta < Between)) return false;
        times.Add(context.Tick);
        return true;
    }

    public void Tick(SimContext context) { }

    public void Reset() => _said.Clear();
}

/// <summary>
/// What this player wants to hear. Sentences and emotes are off until switched on (ADR 0047). Muting and blocking
/// are by name, so they survive a change of host, and are never stored.
/// </summary>
public sealed class SocialInbox
{
    private readonly HashSet<string> _muted = new(StringComparer.OrdinalIgnoreCase), _blocked = new(StringComparer.OrdinalIgnoreCase);

    public bool Phrases { get; set; }

    // somebody without a name can only be told apart by their seat
    private static string Key(PlayerId player, string name) => name.Length > 0 ? "n:" + name.Trim() : "s:" + player.Value;

    public bool IsMuted(PlayerId player, string name) => _muted.Contains(Key(player, name));
    public bool IsBlocked(PlayerId player, string name) => _blocked.Contains(Key(player, name));

    public void Mute(PlayerId player, string name, bool on) => Set(_muted, Key(player, name), on);
    public void Block(PlayerId player, string name, bool on) => Set(_blocked, Key(player, name), on);

    private static void Set(HashSet<string> set, string key, bool on)
    {
        if (on) set.Add(key);
        else set.Remove(key);
    }

    public bool Hears(PlayerId player, string name) => Phrases && !IsMuted(player, name) && !IsBlocked(player, name);

    /// <summary>Muting silences sentences; only blocking also hides the calls of somebody.</summary>
    public bool Sees(PlayerId player, string name) => !IsBlocked(player, name);
}
