namespace Gde.Game.Audio;

public sealed partial class AudioDirector
{
    private readonly List<string> _oneShots = [];
    private AmbientOneShots? _ambientShots;

    private void UpdateOneShots(double delta)
    {
        _oneShots.Clear();
        (_ambientShots ??= new AmbientOneShots(_random.NextDouble)).Update(delta, _environment, _oneShots);
        foreach (var key in _oneShots)
        {
            // a place somewhere around, so it has a direction
            var (sin, cos) = Math.SinCos(_random.NextDouble() * Math.Tau);
            var distance = key == "church_bell" ? 120 : 6 + _random.NextDouble() * 18;
            PlaySfx(key, key == "car_blinker" ? null : _listener with { X = _listener.X + cos * distance, Y = _listener.Y + sin * distance }, 0.7);
        }
    }
}
