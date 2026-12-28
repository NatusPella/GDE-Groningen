using Gde.Core;

namespace Gde.Game;

public partial class Main
{
    /// <summary>This close to the platform the station announcements are yours too (game/js/stationlife.js NEAR_R).</summary>
    private const double AnnounceReach = 45;

    // each player hears the announcements of the station they stand at
    private void Announce(IEvent happened)
    {
        var (station, key) = happened switch
        {
            Gde.Transit.TrainArrived e => (e.Station, "transit.announce.ready"),
            Gde.Transit.TrainDeparted e => (e.Station, "transit.announce.leaving"),
            _ => (-1, ""),
        };
        if (station < 0 || _driving || _session.Trains?.Plan.Stations is not { } all || station >= all.Count || !all[station].InWorld
            || (_director?.Filming ?? false) || new WorldPos(all[station].Position.X, all[station].Position.Y).DistanceTo(Focus) > AnnounceReach) return;
        _hud?.Subtitle(string.Format(T(key), _session.Trains.Plan.Timetable.Stations[station].Name));
    }
}
