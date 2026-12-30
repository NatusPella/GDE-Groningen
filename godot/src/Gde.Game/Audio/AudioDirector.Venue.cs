using Gde.Core;
using Godot;

namespace Gde.Game.Audio;

/// <summary>Music out of a café (venuelife.js): a record of the own stations through the wall, one voice at a time.</summary>
public sealed partial class AudioDirector
{
    private const string VenueBus = "GdeVenue";
    private AudioStreamPlayer3D? _venue;
    private WorldPos _venueAt;
    private double _venueLevel;

    public void VenueMusic(WorldPos? at, double level, double delta)
    {
        // another café is nearer: the old one fades out first
        var same = at is { } here && _venue is { Playing: true } && here.DistanceTo(_venueAt) < 4;
        var target = at is null || _venue is { Playing: true } && !same ? 0 : 0.55 * level;
        if (target <= 0.01 && _venue is not { Playing: true }) return;
        if (_venue is null)
        {
            if (AudioServer.GetBusIndex(VenueBus) < 0)
            {
                AudioServer.AddBus();
                var bus = AudioServer.BusCount - 1;
                AudioServer.SetBusName(bus, VenueBus);
                AudioServer.SetBusSend(bus, MusicBus);
                // through the wall: the bass and the thump, no treble
                AudioServer.AddBusEffect(bus, new AudioEffectLowPassFilter { CutoffHz = 900 });
            }
            AddChild(_venue = Spatial(VenueBus));
        }
        if (!_venue.Playing)
        {
            if (_tracks.Count == 0 || Coming("venue")) return;
            (_venueAt, _venueLevel) = (at!.Value, 0);
            Later("venue", Path.Combine("gmusic", _tracks[_random.Next(_tracks.Count)].File), stream =>
            {
                if (stream is null) return;
                _venue.Stream = stream;
                _venue.VolumeDb = Db(0);
                _venue.Play((float)(_random.NextDouble() * Math.Max(0, stream.GetLength() - 30)));
            }, loop: true);
            return;
        }
        _venueLevel += (target - _venueLevel) * Math.Min(1, delta * (target < _venueLevel ? 3 : 1.2));
        if (target <= 0 && _venueLevel < 0.01)
        {
            _venue.Stop();
            return;
        }
        _venue.Position = Relative(_venueAt);
        _venue.VolumeDb = Db(_venueLevel * Mix.DistanceGain(Distance(_venueAt), 6, 1.1));
    }
}
