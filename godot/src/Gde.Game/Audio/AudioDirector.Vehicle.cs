using Gde.Core;
using Godot;

namespace Gde.Game.Audio;

public sealed partial class AudioDirector
{
    private const int EngineRate = 22050, EngineBlock = 128, TrafficVoices = 4;
    private const double TrafficRange = 70, SirenRange = 500;
    private const int SirenVoices = 3;

    private readonly EngineSynth _engine = new(EngineRate);
    private readonly float[] _block = new float[EngineBlock];
    private AudioStreamPlayer _synth = null!;
    private Loop _idle = null!, _diesel = null!, _squeal = null!, _drift = null!, _horn = null!, _flap = null!, _scrape = null!;
    private readonly AudioStreamPlayer3D[] _traffic = new AudioStreamPlayer3D[TrafficVoices];
    private readonly AudioStreamPlayer3D[] _sirens = new AudioStreamPlayer3D[SirenVoices];
    private readonly (double Distance, TrafficSound Sound)[] _nearest = new (double, TrafficSound)[TrafficVoices];
    private VehicleSound? _vehicle;
    private int _gear;
    private bool _engineOn;
    private EngineKind _engineKind;
    private double _shiftUntil, _brake, _coughUntil;
    private readonly EngineSputter _sputter = new();

    private Loop MakeLoop(AudioStream? stream, string bus)
    {
        var player = new AudioStreamPlayer { Stream = stream, Bus = bus };
        AddChild(player);
        return new Loop { Player = player };
    }

    private Loop SampleLoop(string key, string bus) => MakeLoop(_clips.Load($"sfx/{key}.ogg", loop: true), bus);

    private static double Harmonics(double t, double frequency, bool odd)
    {
        var sum = 0.0;
        for (var k = 1; k < (odd ? 12 : 18); k++)
        {
            var amplitude = odd ? (k % 2 == 1 ? Math.Pow(k, -2.2) : 0.06 / (k * k)) : Math.Pow(k, -0.8) * (k % 2 == 1 ? 1 : 0.6);
            sum += amplitude * Math.Sin(Math.Tau * frequency * k * t);
        }
        return sum;
    }

    private void SetupVehicle()
    {
        _synth = new AudioStreamPlayer { Stream = new AudioStreamGenerator { MixRate = EngineRate, BufferLength = 0.1f }, Bus = EngineBus };
        AddChild(_synth);
        _idle = SampleLoop("motor_auto_stationair", EngineBus);
        _diesel = SampleLoop("motor_diesel_stationair", EngineBus);
        _squeal = SampleLoop("band_piep_bocht", EngineBus);
        _drift = SampleLoop("band_drift", EngineBus);
        // two horn discs, 415 and 498 Hz; one second holds whole periods of both
        _horn = MakeLoop(ClipLibrary.Synthesize(1, t => 0.2 * (Harmonics(t, 415, false) + 0.85 * Harmonics(t, 498, false))), WorldBus);
        // a flat tyre is made here and costs no file: the rubber that slaps round and the rim that scrapes (RimSound)
        _flap = MakeLoop(ClipLibrary.Synthesize(RimSound.Seconds, RimSound.Flap()), EngineBus);
        _scrape = MakeLoop(ClipLibrary.Synthesize(RimSound.Seconds, RimSound.Scrape()), EngineBus);
        var siren = ClipLibrary.Synthesize(1.2, t => 0.6 * Harmonics(t % 0.6, t < 0.6 ? 440 : 587, true) * Math.Min(1, Math.Min(t % 0.6, 0.6 - t % 0.6) * 200));
        var idle = _idle.Player.Stream;
        for (var i = 0; i < TrafficVoices; i++)
        {
            AddChild(_traffic[i] = Spatial(EngineBus));
            _traffic[i].Stream = idle;
        }
        for (var i = 0; i < SirenVoices; i++)
        {
            AddChild(_sirens[i] = Spatial(WorldBus));
            _sirens[i].Stream = siren;
        }
    }

    /// <summary>The vehicle the local player sits in, or null on foot. Call every frame or whenever it changes.</summary>
    public void SetVehicle(VehicleSound? vehicle)
    {
        if (vehicle is { Horn: true }) Sounded?.Invoke("horn", null);
        _vehicle = vehicle;
    }

    private void UpdateVehicle(double delta)
    {
        var running = _vehicle is { EngineOn: true };
        double idleLevel = 0, dieselLevel = 0, pitch = 1, squeal = 0, drift = 0, slip = 0, speed = 0;
        if (running)
        {
            var v = _vehicle!.Value;
            if (!_engineOn || v.Engine != _engineKind)
            {
                (_gear, _engineKind) = (0, v.Engine);
                _engine.Start(v.Engine, Math.Abs(v.Speed) <= 1);
            }
            var before = _gear;
            var rpm = Gearbox.Rpm(v.Engine, v.Speed, v.MaxSpeed, v.Throttle, ref _gear);
            var red = Gearbox.RedRpm(v.Engine);
            if (_gear > before && Math.Abs(v.Speed) > 2 && v.Throttle > 0) _shiftUntil = _now + 0.18;
            var load = v.Throttle > 0 ? 0.9 : v.Throttle < 0 ? 0.7 : Math.Abs(v.Speed) < 0.4 ? 0.25 : 0.15;
            _engine.TargetRpm = Math.Min(rpm + (v.Throttle > 0 ? v.Slip * red * 0.08 : 0), red * 0.95);
            _engine.TargetLoad = _now < _shiftUntil ? 0.3 : load;
            if (_sputter.Step(delta, v.Health, v.Speed, v.Throttle, Random.Shared.NextDouble())) _coughUntil = _now + 0.22;
            if (_now < _coughUntil) _engine.TargetLoad = 0.05;
            var electric = v.Engine is EngineKind.EStep or EngineKind.Electric;
            _engine.TargetGain = Gearbox.OutputLevel(v.Engine) * (_now < _coughUntil ? 0.35 : 1) * (electric ? Math.Clamp(Math.Abs(v.Speed) / 2.5, 0, 1) * (v.Throttle > 0 ? 1 : 0.6) : 1);
            if (v.Engine is EngineKind.Petrol or EngineKind.Hero or EngineKind.Diesel or EngineKind.V8 or EngineKind.Van or EngineKind.Single)
            {
                var idle = Gearbox.IdleRpm(v.Engine);
                var k = Math.Clamp((rpm - idle) / Math.Max(1, (red - idle) * 0.5), 0, 1);
                var level = 0.5 * Mix.CategoryLevel("voertuig") * (1 - 0.85 * k);
                if (v.Engine == EngineKind.Diesel) dieselLevel = level;
                else idleLevel = level;
                pitch = 0.85 + 0.9 * k;
            }
        }
        else if (_engineOn) _engine.Stop();
        _engineOn = running;

        if (_vehicle is { } body)
        {
            speed = Math.Abs(body.Speed);
            slip = Math.Clamp(body.Slip, 0, 1);
            var small = body.Engine is EngineKind.Moped or EngineKind.EStep or EngineKind.SportBike or EngineKind.NakedBike or EngineKind.Single;
            var bus = body.Engine == EngineKind.Diesel;
            _engine.RoadSpeed = speed;
            _engine.Cobbles = body.Surface == RoadSurface.Cobbles ? 1 : 0;
            _engine.Grass = body.Surface == RoadSurface.Grass ? 1 : 0;
            _engine.Wind = small ? 1 : bus ? 0.25 : 0.4;
            _engine.RoadGain = body.Engine == EngineKind.Outboard ? 0 : Math.Clamp(speed / 1.2, 0, 1) * (bus ? 0.36 : small ? 0.3 : 0.32);
            if (body.Surface != RoadSurface.Grass && body.Engine != EngineKind.Outboard)
            {
                squeal = Math.Clamp((slip - 0.3) / 0.6, 0, 1) * 0.5 * Mix.CategoryLevel("voertuig");
                drift = Math.Clamp((slip - 0.62) / 0.3, 0, 1) * 0.5 * Mix.CategoryLevel("voertuig");
            }
        }
        else _engine.RoadGain = 0;

        if (running && slip > 0.7 && speed > 15) PlaySfx("handrem_bocht");
        if (running && _vehicle!.Value is { Throttle: < 0, Surface: RoadSurface.Grass } && speed > 8) PlaySfx("remmen_grind");
        // the brakes squeal as long as they are pressed (remgeluid.js)
        _brake = Soundscape.Brake(_brake, running && _vehicle!.Value.Throttle < 0, speed, delta);
        squeal = Math.Max(squeal, _brake * 0.14 * Mix.CategoryLevel("voertuig"));
        FillEngine();
        _idle.Update(idleLevel, delta, 0.1, pitch);
        _diesel.Update(dieselLevel, delta, 0.1, pitch);
        _squeal.Update(squeal, delta, 0.05, 0.88 + 0.3 * slip);
        _drift.Update(drift, delta, 0.06, 0.85 + 0.25 * slip + Math.Min(30, speed) * 0.006);
        _horn.Update(_vehicle is { Horn: true } ? 0.16 : 0, delta, 0.01);
        var rim = _vehicle is { FlatTyre: true } ? speed : 0;
        var soft = _vehicle is { Surface: RoadSurface.Grass or RoadSurface.Path };
        _flap.Update(RimSound.FlapLevel(rim) * Mix.CategoryLevel("voertuig"), delta, 0.05, RimSound.FlapPitch(rim));
        _scrape.Update(soft ? 0 : RimSound.ScrapeLevel(rim) * Mix.CategoryLevel("voertuig"), delta, 0.08, RimSound.ScrapePitch(rim));
        BusLevel(_engineBus, 1 - 0.55 * _speechLevel);
    }

    private void FillEngine()
    {
        if (_engine.Silent)
        {
            if (_synth.Playing) _synth.Stop();
            return;
        }
        if (!_synth.Playing) _synth.Play();
        var playback = (AudioStreamGeneratorPlayback)_synth.GetStreamPlayback();
        for (var frames = playback.GetFramesAvailable(); frames >= EngineBlock; frames -= EngineBlock)
        {
            _engine.Render(_block);
            foreach (var sample in _block) playback.PushFrame(new Vector2(sample, sample));
        }
    }

    /// <summary>Other vehicles around the player; only the four nearest within earshot sound.</summary>
    public void SetTraffic(ReadOnlySpan<TrafficSound> vehicles)
    {
        var count = 0;
        foreach (var sound in vehicles)
        {
            var distance = Distance(sound.Position);
            if (distance > TrafficRange || (count == TrafficVoices && distance >= _nearest[count - 1].Distance)) continue;
            var i = count < TrafficVoices ? count++ : TrafficVoices - 1;
            for (; i > 0 && _nearest[i - 1].Distance > distance; i--) _nearest[i] = _nearest[i - 1];
            _nearest[i] = (distance, sound);
        }
        if (count > 0) Hiss(_nearest[0].Sound, _nearest[0].Distance);
        for (var i = 0; i < TrafficVoices; i++)
        {
            var player = _traffic[i];
            if (i >= count)
            {
                if (player.Playing) player.Stop();
                continue;
            }
            var (distance, sound) = _nearest[i];
            var fade = Math.Clamp((TrafficRange - distance) / 15, 0, 1);
            player.Position = Relative(sound.Position);
            player.VolumeDb = Db(0.5 * Mix.DistanceGain(distance, 8) * fade);
            player.PitchScale = (float)((sound.Engine == EngineKind.Diesel ? 0.7 : 0.9) + Math.Min(1, Math.Abs(sound.Speed) / 30) * 0.9);
            if (!player.Playing) player.Play();
        }
    }

    /// <summary>Police units with the siren on; pass an empty span when there are none.</summary>
    public void SetSirens(ReadOnlySpan<WorldPos> sirens)
    {
        if (sirens.Length > 0 && Distance(sirens[0]) <= SirenRange) Sounded?.Invoke("siren", sirens[0]);
        for (var i = 0; i < SirenVoices; i++)
        {
            var player = _sirens[i];
            if (i >= sirens.Length || Distance(sirens[i]) > SirenRange)
            {
                if (player.Playing) player.Stop();
                continue;
            }
            player.Position = Relative(sirens[i]);
            player.VolumeDb = Db(0.5 * Mix.DistanceGain(Distance(sirens[i]), 8, 0.9));
            if (!player.Playing) player.Play();
        }
    }
}
