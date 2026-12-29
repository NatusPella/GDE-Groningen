using Godot;

namespace Gde.Game.Extras;

/// <summary>
/// The sound of a flat high in the tower (flatgeluid.js): the air of the room, the hum of the fridge and the city muffled
/// by the glass. Made here, without files; only for who stands in it.
/// </summary>
public sealed partial class FlatSound : Node
{
    private const int Rate = 11025, Seconds = 4;
    private const float Fade = 0.5f;

    private AudioStreamPlayer _player = null!;
    private float _level;

    public override void _Ready()
    {
        _player = new AudioStreamPlayer { Stream = Make(), Bus = "GdeAmbience", VolumeDb = -80 };
        AddChild(_player);
    }

    // brown noise for the room, a band of it for the city and two low sines for the fridge; the hum is whole periods so it loops
    private static AudioStreamWav Make()
    {
        var data = new byte[Rate * Seconds * 2];
        var random = new Random(23);
        float brown = 0, room = 0, low = 0, high = 0;
        for (var i = 0; i < Rate * Seconds; i++)
        {
            brown = (brown + 0.02f * (random.NextSingle() * 2 - 1)) / 1.02f;
            var noise = brown * 3.5f;
            room += 0.17f * (noise - room);
            low += 0.4f * (noise - low);
            high += 0.08f * (low - high);
            var t = i / (float)Rate;
            var sample = room * 0.45f + (low - high) * 0.3f + MathF.Sin(MathF.Tau * 100 * t) * 0.12f + MathF.Sin(MathF.Tau * 200 * t) * 0.04f;
            var value = (short)(Math.Clamp(sample, -1, 1) * 12000);
            (data[i * 2], data[i * 2 + 1]) = ((byte)value, (byte)(value >> 8));
        }
        return new AudioStreamWav
        {
            Data = data, Format = AudioStreamWav.FormatEnum.Format16Bits, MixRate = Rate,
            LoopMode = AudioStreamWav.LoopModeEnum.Forward, LoopEnd = Rate * Seconds,
        };
    }

    public void Update(bool inside, double delta)
    {
        _level = Math.Clamp(_level + (inside ? 1 : -1) * (float)delta / Fade, 0, 1);
        if (_level <= 0)
        {
            if (_player.Playing) _player.Stop();
            return;
        }
        if (!_player.Playing) _player.Play();
        _player.VolumeDb = Mathf.LinearToDb(_level * 0.12f);
    }
}
