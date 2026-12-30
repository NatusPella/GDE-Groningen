using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>A player says hello to whoever stands closest, or helps up somebody who fell.</summary>
public sealed record GreetCommand(PlayerId Player) : ICommand;

public sealed record PlayerGreeted(PlayerId Player, bool Answered) : IEvent;

public sealed record WalkerHelped(PlayerId Player) : IEvent;

/// <summary>Somebody was greeted and walked on: a poor name in the neighbourhood.</summary>
public sealed record GreetingIgnored(PlayerId Player) : IEvent;

/// <summary>This player said sorry to the witness who was phoning them in: nobody hears of it (#1692).</summary>
public sealed record WitnessCalmed(PlayerId Player) : IEvent;

public sealed partial class PedestrianSystem
{
    private const double GreetReach = 4, HelpReach = 2.5, ApologyReach = 6;
    private const double MayorChance = 0.45, ChatChance = 0.4;
    // the JavaScript game allowed 4 to 4.2 m (#1692); here the witness runs only from somebody who is on top of them
    private const double CallFleeReach = 2;
    private static readonly TextKey Sorry = new("city.witness.sorry");

    /// <summary>Pays off a witness (#1692); without a wallet nobody can.</summary>
    public IWallet? Wallet { get; set; }

    /// <summary>What a witness asks to hang up (game/js/praatterug.js).</summary>
    public static long SorryFee(CrimeKind kind) => kind switch { CrimeKind.Theft => 150, CrimeKind.Assault => 100, _ => 80 };

    // the greeting of the player a witness is phoning in is an apology; every player pays for themself
    private bool Apologise(Player player, SimContext context)
    {
        var i = _caller;
        if (i < 0 || _callPlayer != player.Id || !_alive[i] || _id[i] != _callerId || _mood[i] != Mood.Call) return false;
        if (Sq(_x[i] - player.Position.X) + Sq(_y[i] - player.Position.Y) > ApologyReach * ApologyReach) return false;
        // somebody who knows you asks less, unless the police are on their way anyway (kennissen.js sorryKorting)
        var share = _environment.Wanted(player.Id) ? 1 : Acquaintances.SorryShare(StandingOf(i, player.Id));
        var fee = Math.Max(1, (long)Math.Round(SorryFee(_callKind) * share));
        if (Wallet is null || !Wallet.TrySpend(player.Id, fee, Sorry, context)) return false;
        _caller = -1;
        Calm(i);
        Face(i, player.Position.X, player.Position.Y);
        Say(i, LineGroup.Thanks, context);
        _greetAt[i] = context.Tick + Ticks(90);
        context.Publish(new WitnessCalmed(player.Id));
        return true;
    }

    /// <summary>Running into somebody this fast is shoving them (passanthulp.js DUW).</summary>
    public const double ShoveSpeed = 4.6;
    private const int HelpsPerDay = 4, ShovesPerDay = 3;
    private readonly Dictionary<PlayerId, (int Day, int Helps, int Shoves)> _deeds = [];

    // what you do in the street moves your name, a few times a day at most so it cannot be farmed (buurtgroet.js STRAAT_HAKEN)
    private void Deed(PlayerId player, int delta, SimContext context)
    {
        var had = _deeds.GetValueOrDefault(player);
        if (had.Day != _environment.Day) had = (_environment.Day, 0, 0);
        if (delta > 0 ? had.Helps >= HelpsPerDay : had.Shoves >= ShovesPerDay) return;
        _deeds[player] = delta > 0 ? (had.Day, had.Helps + 1, had.Shoves) : (had.Day, had.Helps, had.Shoves + 1);
        context.Publish(new ReputationDeed(player, delta));
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is GreetCommand greet) Greet(greet.Player, context);
    }

    private void Greet(PlayerId id, SimContext context)
    {
        if (context.Find(id) is not { Connected: true } player || Apologise(player, context)) return;
        var best = -1;
        var bestD = GreetReach * GreetReach;
        for (var i = 0; i < _high; i++)
        {
            if (!_alive[i] || _mood[i] is Mood.Flee or Mood.Cower or Mood.Call) continue;
            var d = Sq(_x[i] - player.Position.X) + Sq(_y[i] - player.Position.Y);
            // somebody on the ground comes first, but only from close by
            if (_mood[i] == Mood.Down)
            {
                if (d > HelpReach * HelpReach) continue;
                (best, bestD) = (i, -1);
            }
            else if (d < bestD) (best, bestD) = (i, d);
        }
        if (best < 0)
        {
            context.Publish(new PlayerGreeted(id, false));
            return;
        }
        if (_mood[best] == Mood.Down)
        {
            Calm(best);
            Face(best, player.Position.X, player.Position.Y);
            Say(best, LineGroup.Thanks, context);
            _bumpAt[best] = context.Tick + Ticks(30);
            Deed(id, 1, context);
            context.Publish(new WalkerHelped(id));
            return;
        }
        // one answer at a time: greeting again while they speak changes nothing
        if (_lineUntil[best] > context.Tick) return;
        // a poor name: they walk on as if nothing was said (game/js/reputation.js greetFactor)
        var factor = _environment.GreetFactor(id);
        if (factor < 1 && context.Random.NextDouble() >= factor)
        {
            _greetAt[best] = context.Tick + Ticks(90);
            context.Publish(new PlayerGreeted(id, true));
            context.Publish(new GreetingIgnored(id));
            return;
        }
        Face(best, player.Position.X, player.Position.Y);
        var stare = _environment.StareChance(id);
        var stares = stare > 0 && context.Random.NextDouble() < stare;
        var pose = stares ? Pose.LookAround : Pose.Wave;
        if (_mood[best] == Mood.Stand) _pose[best] = pose;
        else Stand(best, pose, 1.8, context);
        var group = stares || _environment.Wanted(id) ? null : GreetAsGroup(best, id, context);
        // somebody who knows you has a word for you even with the police after you
        if (!stares && (!_environment.Wanted(id) || StandingOf(best, id) != Standing.Stranger) && GreetAsResident(best, player, context, true))
        {
            if (group is { } called) Say(best, called, context, ResidentLineSeconds);
            _greetAt[best] = context.Tick + Ticks(90);
            _bumpAt[best] = context.Tick + Ticks(6);
            context.Publish(new PlayerGreeted(id, true));
            return;
        }
        // talking back (game/js/praatterug.js): wanted people are avoided, otherwise a greeting or a bit of small talk
        if (group is { } together)
        {
            Say(best, together, context, 2.6);
            _greetAt[best] = context.Tick + Ticks(90);
            _bumpAt[best] = context.Tick + Ticks(6);
            context.Publish(new PlayerGreeted(id, true));
            return;
        }
        var mood = _environment.Wanted(id) ? LineGroup.Fear
            : stares ? LineGroup.Stare
            : _environment.Conquered(id, player.Position) && context.Random.NextDouble() < MayorChance ? LineGroup.Mayor
            : context.Random.NextDouble() < ChatChance ? LineGroup.Chat : LineGroup.Greet;
        if (mood is LineGroup.Greet or LineGroup.Chat && _life is not null
            && Neighbourhoods?.At(player.Position.X, player.Position.Y) is { } mix && DistrictVoices.Of(mix.Name) is { } voice
            && context.Random.NextDouble() < DistrictVoices.Chance)
            Say(best, voice[context.Random.Below(voice.Length)], context, 2.6);
        else Say(best, mood, context, 2.6);
        _greetAt[best] = context.Tick + Ticks(90);
        _bumpAt[best] = context.Tick + Ticks(6);
        context.Publish(new PlayerGreeted(id, true));
    }
}
