using Gde.Core;
using Gde.Game.Multiplayer;
using Gde.Story;

namespace Gde.Game;

/// <summary>Being somewhere together: the rooms of teammates and visiting each other's home.</summary>
public partial class Main
{
    private readonly List<StoryRun> _mateRuns = [];
    private readonly List<Street.RoomGuest> _roomGuests = [];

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

    private double _strayLeft;

    // a saved game may still have this player inside a home whose screen is not open: out in the street again
    private void FollowRooms(double delta)
    {
        if ((_strayLeft -= delta) > 0 || _room is not { Open: false } || _session.HomeRooms.RoomOf(Me) is null) return;
        _strayLeft = 1;
        Send(new LeaveHomeRoom(Me));
    }

    private IReadOnlyList<Street.RoomGuest> RoomGuests(int owner, string home)
    {
        _roomGuests.Clear();
        if (!Online) return _roomGuests;
        var room = new HomeRoomKey(owner, home);
        var players = _session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var other = players[i];
            if (other.Id == Me || !other.Connected || !SameRoom(room, other.Id)
                || !_session.HomeRooms.TryGetPose(other.Id, out var pose) || pose == default) continue;
            var name = _lan!.NameOf(other.Id);
            _roomGuests.Add(new Street.RoomGuest(other.Id, Characters.PersonStyle.Of(_session.Wardrobe, other.Id),
                name.Length > 0 ? name : T("multiplayer.anonymous"), Gde.Game.Multiplayer.PlayerShapes.Colour(_session.Colours, other.Id),
                _session.Story.IsTessa(other.Id), pose.X, pose.Z, pose.Heading, pose.Speed));
        }
        return _roomGuests;
    }

    // the same room; players who play the story together also share the flat when they rent the same kind
    private bool SameRoom(HomeRoomKey room, PlayerId other)
    {
        if (_session.HomeRooms.RoomOf(other) is not { } theirs) return false;
        if (theirs == room) return true;
        return room.Home == Gde.Economy.HomeSystem.Flat && theirs.Home == room.Home && room.Owner == Me.Value && theirs.Owner == other.Value
            && _session.Groups.Together(Me, other) && _session.Profile.HomeOf(Me) == _session.Profile.HomeOf(other);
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
        var home = _session.HomeRooms.RoomOf(owner) is { } at && at.Owner == owner.Value ? at.Home : Gde.Economy.HomeSystem.Flat;
        _hud?.SetMenu(false);
        _room.VisitFriend(Me, owner, home);
    }
}
