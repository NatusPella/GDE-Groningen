using Gde.Core;
using Gde.Traffic;
using Godot;

namespace Gde.Game.Audio;

/// <summary>
/// Some cyclists carry a little speaker (bikespeaker.js): at most two at once, heard passing by, with Godot's own
/// doppler. Which bike has one follows from the bike, so everybody hears the same ones.
/// </summary>
public sealed partial class AudioDirector
{
    private const double SpeakerRange = 55, SpeakerStop = 70;
    private readonly (AudioStreamPlayer3D? Voice, long Bike)[] _speakers = new (AudioStreamPlayer3D?, long)[2];

    private const double RattleRange = 28;
    private readonly (long Bike, double Next)[] _rattles = new (long, double)[3];

    // a loose chain or mudguard on a student bike (studentenfiets.js): short and dull, only close by, three at most
    private void BikeRattles(ReadOnlySpan<VehicleView> traffic)
    {
        for (var i = 0; i < traffic.Length; i++)
        {
            var v = traffic[i];
            // which bikes rattle follows from their number, as with the other faults (BikeQuirks)
            if (v.Kind != VehicleKind.Bike || v.Speed < 1.2 || (uint)(v.Id * 2654435761L >> 7) / 1000 % 10 >= 5 || Distance(v.Position) > RattleRange) continue;
            var slot = -1;
            for (var s = 0; s < _rattles.Length; s++)
                if (_rattles[s].Bike == v.Id) { slot = s; break; }
                else if (slot < 0 && _now > _rattles[s].Next + 1.5) slot = s;
            if (slot < 0 || _rattles[slot].Bike == v.Id && _now < _rattles[slot].Next) continue;
            _rattles[slot] = (v.Id, _now + Math.Max(0.28, 0.9 - v.Speed * 0.07) * (0.8 + _random.NextDouble() * 0.4));
            PlaySfx(_random.Next(2) == 0 ? "weegbrug_klik" : "stap_metaal_" + _random.Next(6), v.Position, 0.18);
        }
    }

    public void BikeSpeakers(ReadOnlySpan<VehicleView> traffic)
    {
        BikeRattles(traffic);
        for (var s = 0; s < _speakers.Length; s++)
        {
            var (voice, bike) = _speakers[s];
            if (Coming("speaker" + s)) continue;
            var at = -1;
            for (var i = 0; i < traffic.Length && voice is { Playing: true }; i++)
                if (traffic[i].Id == bike) { at = i; break; }
            if (at >= 0 && Distance(traffic[at].Position) < SpeakerStop)
            {
                voice!.Position = Relative(traffic[at].Position) + Vector3.Up;
                continue;
            }
            voice?.Stop();
            for (var i = 0; i < traffic.Length; i++)
            {
                var v = traffic[i];
                if (v.Kind != VehicleKind.Bike || v.Variant % 8 != 0 || v.Speed < 0.8 || Distance(v.Position) > SpeakerRange
                    || (_speakers[1 - s] is { Voice.Playing: true } || Coming("speaker" + (1 - s))) && _speakers[1 - s].Bike == v.Id) continue;
                if (_tracks.Count == 0) return;
                if (voice is null)
                {
                    AddChild(voice = Spatial(MusicBus));
                    voice.DopplerTracking = AudioStreamPlayer3D.DopplerTrackingEnum.IdleStep;
                    voice.AttenuationModel = AudioStreamPlayer3D.AttenuationModelEnum.InverseDistance;
                    (voice.UnitSize, voice.MaxDistance) = (5, (float)SpeakerStop);
                }
                voice.Position = Relative(v.Position) + Vector3.Up;
                voice.VolumeDb = Db(0.35);
                _speakers[s] = (voice, v.Id);
                var speaker = voice;
                Later("speaker" + s, Path.Combine("gmusic", _tracks[v.Variant / 8 % _tracks.Count].File), stream =>
                {
                    if (stream is null) return;
                    speaker.Stream = stream;
                    speaker.Play();
                }, loop: true);
                break;
            }
        }
    }
}
