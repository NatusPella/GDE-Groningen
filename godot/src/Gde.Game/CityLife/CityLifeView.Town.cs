using Gde.CityLife;
using Gde.Core;

namespace Gde.Game.CityLife;

/// <summary>The music out of the nearest open café and the word on a shut door; both only for this screen.</summary>
public sealed partial class CityLifeView
{
    private const double DoorNear = 2.4, DoorQuiet = 20;

    private readonly List<Venue> _venues = [];
    private readonly List<long> _buildings = [];
    private readonly Dictionary<long, double> _toldShut = [];
    private WorldPos? _bar;
    private double _doorScan;

    private void Venue(WorldPos focus)
    {
        _venues.Clear();
        _session.VenuesNear(focus.X, focus.Y, _venues);
        _bar = null;
        var best = Nightlife.MusicRange;
        foreach (var v in _venues)
        {
            var d = Far(v.X, v.Y, focus);
            if (v.Kind != VenueKind.Cafe || d >= best) continue;
            (best, _bar) = (d, new WorldPos(v.X, v.Y, Ground(v.X, v.Y) + 1.6));
        }
    }

    private void Music(double delta, WorldPos focus)
    {
        var level = _bar is null || _session.Interiors.InsideOf(_me) != 0 ? 0
            : Nightlife.MusicLevel(_session.Clock.Hour, Gde.Environment.Calendar.WeekdayOf(_session.Clock.Day));
        _audio.VenueMusic(_bar, level, delta);
    }

    // a shut door says when it opens, once per approach
    private void Door(double delta, WorldPos focus)
    {
        if ((_doorScan -= delta) > 0) return;
        _doorScan = 0.4;
        if (!_screen.OnFoot() || _session.Interiors.InsideOf(_me) != 0) return;
        var surroundings = _session.InteriorSurroundings;
        surroundings.Buildings.Near(focus.X, focus.Y, _buildings, load: false);
        var planned = 0;
        foreach (var id in _buildings)
        {
            if (surroundings.Buildings.Info(id) is not { Ring.Count: > 2 } info || info.Ring.All(p => Far(p.X, p.Y, focus) > 40)) continue;
            if (++planned > 24) return;
            if (surroundings.Plan(id) is not { IsHome: false } plan || Far(plan.Door.X, plan.Door.Y, focus) > DoorNear) continue;
            if (!surroundings.Closed(_me, plan) || _toldShut.TryGetValue(id, out var when) && _time - when < DoorQuiet) continue;
            _toldShut[id] = _time;
            var (from, to) = _session.HoursOf(plan);
            _screen.Say(from == to ? T("citylife.closed_today") : F("citylife.closed", OpeningHours.Clock(from), OpeningHours.Clock(to)));
            _audio.PlaySfx("key_lock_turn", plan.Door);
            return;
        }
    }
}
