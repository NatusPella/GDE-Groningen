using Gde.Core;
using Gde.Game.Multiplayer;
using Gde.Story;

namespace Gde.Game;

/// <summary>Being somewhere together: the rooms of teammates and visiting each other's home.</summary>
public partial class Main
{
    private readonly List<StoryRun> _mateRuns = [];

    // the missions of whoever plays along, for the room one of them stands in
    private IReadOnlyList<StoryRun> MateRuns()
    {
        _mateRuns.Clear();
        if (!Online) return _mateRuns;
        var players = _session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var other = players[i];
            if (other.Id != Me && other.Connected && _session.Groups.Together(Me, other.Id) && _session.Story.MissionOf(other.Id) is { } run)
                _mateRuns.Add(run);
        }
        return _mateRuns;
    }

    // invited by somebody: into their home, the one they stand in now, else the flat they rent
    private void VisitFriend(PlayerId owner)
    {
        if (_room is null || _driving || Carried || (_director?.Filming ?? false) || _session.Police.Status(Me).Stars > 0
            || !_session.HomeRooms.MayEnter(Me, owner.Value))
        {
            _hud?.Say("multiplayer.home.not_now");
            return;
        }
        // the home of the plan they stand in now, else behind their own door
        var home = _lan!.TryGetHome(owner, out var at) && at.Room.StartsWith("home:", StringComparison.Ordinal) ? at.Room["home:".Length..] : null;
        _hud?.SetMenu(false);
        _room.VisitFriend(Me, owner, home);
    }
}
