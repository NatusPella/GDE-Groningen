using Gde.Core;

namespace Gde.Anim;

/// <summary>What a player does that nobody else can tell from their position.</summary>
[Flags]
public enum Posture : byte { None = 0, Crouch = 1, Wave = 2, Use = 4, Sit = 8 }

public sealed record SetPosture(PlayerId Player, Posture Posture) : ICommand;

public sealed record PostureChanged(PlayerId Player, Posture Posture) : IEvent;

/// <summary>Passes postures on to everyone, and again to who joins later. Not saved.</summary>
public sealed class PostureSystem : ISystem
{
    private readonly Dictionary<PlayerId, Posture> _postures = [];
    private readonly List<PlayerId> _changed = [];
    private bool _joined;

    public string Key => "animation.posture";

    public Posture Of(PlayerId player) => _postures.GetValueOrDefault(player);

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not SetPosture set || Of(set.Player) == set.Posture) return;
        _postures[set.Player] = set.Posture;
        _changed.Add(set.Player);
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerJoined) _joined = true;
        else if (happened is PlayerLeft left) _postures.Remove(left.Player);
    }

    public void Tick(SimContext context)
    {
        if (_joined)
        {
            foreach (var (player, posture) in _postures)
                if (posture != Posture.None) context.Publish(new PostureChanged(player, posture));
        }
        else
        {
            foreach (var player in _changed) context.Publish(new PostureChanged(player, Of(player)));
        }
        _changed.Clear();
        _joined = false;
    }

    public void Reset()
    {
        _postures.Clear();
        _changed.Clear();
    }
}
