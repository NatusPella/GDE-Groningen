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

    public void BikeSpeakers(ReadOnlySpan<VehicleView> traffic)
    {
        for (var s = 0; s < _speakers.Length; s++)
        {
            var (voice, bike) = _speakers[s];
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
                    || _speakers[1 - s] is { Voice.Playing: true } other && other.Bike == v.Id) continue;
                if (_tracks.Count == 0 || _clips.Load(Path.Combine("gmusic", _tracks[v.Variant / 8 % _tracks.Count].File), loop: true, cache: false) is not { } stream) return;
                if (voice is null)
                {
                    AddChild(voice = Spatial(MusicBus));
                    voice.DopplerTracking = AudioStreamPlayer3D.DopplerTrackingEnum.IdleStep;
                    voice.AttenuationModel = AudioStreamPlayer3D.AttenuationModelEnum.InverseDistance;
                    (voice.UnitSize, voice.MaxDistance) = (5, (float)SpeakerStop);
                }
                voice.Stream = stream;
                voice.Position = Relative(v.Position) + Vector3.Up;
                voice.VolumeDb = Db(0.35);
                voice.Play();
                _speakers[s] = (voice, v.Id);
                break;
            }
        }
    }
}
