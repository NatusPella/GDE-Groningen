using Gde.Core;
using Gde.Economy;
using Gde.Progress;
using Gde.Story;
using Gde.Wardrobe;

namespace Gde.Ui;

/// <summary>
/// When to save by itself (savegame.js): a while after something worth keeping happened to this player, and now and
/// then anyway. Money alone waits longer, since it often changes again; a failed write is tried again.
/// </summary>
public sealed class Autosave(PlayerId player)
{
    public const double Soon = 4, Cash = 20, Retry = 20, Every = 300;

    private double _due = Every;

    public void Note(IEvent happened)
    {
        switch (happened)
        {
            case MoneyChanged e when e.Player == player: Sooner(Cash); break;
            case StepCompleted e when e.Player == player: Sooner(Soon); break;
            case CareerLevelUp e when e.Player == player: Sooner(Soon); break;
            case ItemBought e when e.Player == player: Sooner(Soon); break;
            case ClothesBought e when e.Player == player: Sooner(Soon); break;
            case HairCut e when e.Player == player: Sooner(Soon); break;
            case AchievementUnlocked e when e.Player == player: Sooner(Soon); break;
        }
    }

    private void Sooner(double seconds) => _due = Math.Min(_due, seconds);

    /// <summary>True when a save is due. While not allowed (title, film, guest) the time stands still.</summary>
    public bool Tick(double delta, bool allowed)
    {
        if (!allowed || (_due -= delta) > 0) return false;
        _due = Every;
        return true;
    }

    public void Failed() => _due = Retry;

    /// <summary>Another game was loaded: nothing of the old one is waiting.</summary>
    public void Reset() => _due = Every;
}
