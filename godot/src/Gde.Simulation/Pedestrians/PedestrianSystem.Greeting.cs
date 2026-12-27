using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>A player says hello to whoever stands closest, or helps up somebody who fell.</summary>
public sealed record GreetCommand(PlayerId Player) : ICommand;

public sealed record PlayerGreeted(PlayerId Player, bool Answered) : IEvent;

public sealed record WalkerHelped(PlayerId Player) : IEvent;

public sealed partial class PedestrianSystem
{
    private const double GreetReach = 4, HelpReach = 2.5, MayorChance = 0.45, ChatChance = 0.4;

    public void Handle(ICommand command, SimContext context)
    {
        if (command is GreetCommand greet) Greet(greet.Player, context);
    }

    private void Greet(PlayerId id, SimContext context)
    {
        if (context.Find(id) is not { Connected: true } player) return;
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
            return;
        }
        Face(best, player.Position.X, player.Position.Y);
        var stare = _environment.StareChance(id);
        var stares = stare > 0 && context.Random.NextDouble() < stare;
        var pose = stares ? Pose.LookAround : Pose.Wave;
        if (_mood[best] == Mood.Stand) _pose[best] = pose;
        else Stand(best, pose, 1.8, context);
        if (!stares && !_environment.Wanted(id) && GreetAsResident(best, id, context))
        {
            _greetAt[best] = context.Tick + Ticks(90);
            _bumpAt[best] = context.Tick + Ticks(6);
            context.Publish(new PlayerGreeted(id, true));
            return;
        }
        // talking back (game/js/praatterug.js): wanted people are avoided, otherwise a greeting or a bit of small talk
        var group = _environment.Wanted(id) ? LineGroup.Fear
            : stares ? LineGroup.Stare
            : _environment.Conquered(id, player.Position) && context.Random.NextDouble() < MayorChance ? LineGroup.Mayor
            : context.Random.NextDouble() < ChatChance ? LineGroup.Chat : LineGroup.Greet;
        Say(best, group, context, 2.6);
        _greetAt[best] = context.Tick + Ticks(90);
        _bumpAt[best] = context.Tick + Ticks(6);
        context.Publish(new PlayerGreeted(id, true));
    }
}
