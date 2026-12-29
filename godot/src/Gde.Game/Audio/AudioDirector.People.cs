using Gde.Core;
using Godot;

namespace Gde.Game.Audio;

/// <summary>A train near enough to hear.</summary>
public readonly record struct TrainSound(WorldPos Position, double Speed);

/// <summary>The aircraft the local player flies. Throttle 0..1, speed in m/s.</summary>
public readonly record struct AircraftSound(bool Helicopter, double Throttle, double Speed, bool Airborne);

public sealed partial class AudioDirector
{
    private const int TrainVoices = 2;
    private const double TrainRange = 250;

    private readonly FootstepClock _feet = new();
    private readonly AudioStreamPlayer3D[] _trains = new AudioStreamPlayer3D[TrainVoices];
    private StreetVoices _street = null!;
    private Loop _rotorIdle = null!, _rotorFlight = null!, _planeIdle = null!, _planeRevs = null!, _planeWind = null!, _boatIdle = null!, _boatFull = null!;
    private AircraftSound? _aircraft;
    private double _feetAt;
    private bool _flew;

    /// <summary>A passer-by started talking: for a speech bubble with the line.</summary>
    public event Action<Barked>? Barked;

    private void SetupPeople(string data)
    {
        _street = new StreetVoices(StreetVoices.Parse(File.ReadAllText(Path.Combine(data, "barks.json"))), _random.NextDouble);
        _tracker = new ScoreTracker(_score, _me);
        _rotorIdle = SampleLoop("heli_rotor_stat", EngineBus);
        _rotorFlight = SampleLoop("heli_rotor_vlucht", EngineBus);
        _planeIdle = SampleLoop("vliegtuig_stationair", EngineBus);
        _planeRevs = SampleLoop("vliegtuig_toeren", EngineBus);
        _planeWind = SampleLoop("vliegtuig_wind", EngineBus);
        _boatIdle = SampleLoop("boot_motor_stat", EngineBus);
        _boatFull = SampleLoop("boot_motor_vol", EngineBus);
        for (var i = 0; i < TrainVoices; i++)
        {
            AddChild(_trains[i] = Spatial(WorldBus));
            _trains[i].Stream = _clips.Synthetic("synth_rumble", loop: true);
        }
    }

    /// <summary>
    /// Where the local player walks, every frame on foot; the rhythm of the steps follows from the movement, and
    /// in the air or in the water there are none. Surface "water" is wading through it.
    /// </summary>
    public void SetFeet(WorldPos position, string surface = "klinkers", bool crouching = false, FootMode mode = FootMode.Ground, bool rising = false)
    {
        var delta = _now - _feetAt;
        _feetAt = _now;
        if (delta > 0.5) _feet.Reset();
        if (_feet.Move(mode, position, delta, crouching, rising) is not { } step) return;
        switch (step.Kind)
        {
            case FootKind.Step:
                Foot(surface, step.Running, step.Gain, 1);
                break;
            case FootKind.Jump:
                Foot(surface, false, step.Gain, 1.12);
                break;
            case FootKind.Land:
                Foot(surface, false, step.Gain, 0.85);
                if (surface != "water") PlaySfx("synth_land", null, step.Gain * 0.6);
                break;
            case FootKind.Stroke:
                PlaySfx("synth_swim");
                break;
            case FootKind.ClimbOut:
                PlaySfx("synth_splashout", null, step.Gain);
                break;
        }
    }

    /// <summary>Forgets the feet: in a vehicle, carried as a passenger or in a film.</summary>
    public void RestFeet() => _feet.Reset();

    private void Foot(string surface, bool running, double gain, double pitch)
    {
        var key = surface == "water" ? "synth_wade"
            : surface is "tile" or "parquet" or "carpet" ? "step_" + surface
            : _feet.Key(surface, running, _random.NextDouble());
        PlaySfx(key, null, gain, pitch);
    }

    /// <summary>The walkers around the player; now and then one of them says something.</summary>
    public void SetPassersby(ReadOnlySpan<Passerby> people)
    {
        if (_environment.Indoors || _environment.ClosedCabin) return;
        if (_street.Update(_now, people, _listener, _environment.Rain > 0.15, Mix.Night(_environment.Hour) > 0.5) is not { } bark) return;
        if (Speak(bark.Clip, SpeechClass.Ambient, bark.Position)) Barked?.Invoke(bark);
    }

    /// <summary>The nearest trains, nearest first.</summary>
    public void SetTrains(ReadOnlySpan<TrainSound> trains)
    {
        for (var i = 0; i < TrainVoices; i++)
        {
            var player = _trains[i];
            var speed = i < trains.Length ? Math.Abs(trains[i].Speed) : 0;
            if (i >= trains.Length || speed < 0.5 || Distance(trains[i].Position) > TrainRange)
            {
                player.Stop();
                continue;
            }
            player.Position = Relative(trains[i].Position);
            player.VolumeDb = Db(Math.Min(1, speed / 25) * 0.6 * Mix.DistanceGain(Distance(trains[i].Position), 14));
            player.PitchScale = (float)Math.Clamp(0.6 + speed / 50, 0.6, 1.4);
            if (!player.Playing) player.Play();
        }
    }

    /// <summary>The aircraft the local player sits in, or null. Leave SetVehicle null while flying.</summary>
    public void SetAircraft(AircraftSound? aircraft) => _aircraft = aircraft;

    private void UpdateCraft(double delta)
    {
        var level = 0.5 * Mix.CategoryLevel("voertuig");
        var flying = _aircraft is { Airborne: true };
        if (flying && !_flew) PlaySfx("vliegtuig_start");
        _flew = flying;
        if (_aircraft is { Airborne: true, Helicopter: false, Speed: < 22 }) PlaySfx("vliegtuig_overtrek");
        double rotorIdle = 0, rotorFlight = 0, planeIdle = 0, planeRevs = 0, wind = 0, boatIdle = 0, boatFull = 0, throttle = 0;
        if (_aircraft is { } a)
        {
            throttle = Math.Clamp(a.Throttle, 0, 1);
            if (a.Helicopter) (rotorIdle, rotorFlight) = a.Airborne ? (0.0, level) : (level * (1 - throttle), level * throttle);
            else
            {
                (planeIdle, planeRevs) = (level * (1 - throttle), level * throttle);
                wind = a.Airborne ? level * Math.Clamp(a.Speed / 60, 0, 1) : 0;
            }
        }
        if (_vehicle is { Engine: EngineKind.Outboard, EngineOn: true } boat)
        {
            var share = Math.Clamp(Math.Abs(boat.Speed) / Math.Max(1, boat.MaxSpeed), 0, 1);
            (boatIdle, boatFull) = (level * (1 - share), level * share);
        }
        _rotorIdle.Update(rotorIdle, delta, 0.3);
        _rotorFlight.Update(rotorFlight, delta, 0.3, 0.95 + 0.15 * throttle);
        _planeIdle.Update(planeIdle, delta, 0.3);
        _planeRevs.Update(planeRevs, delta, 0.3, 0.85 + 0.3 * throttle);
        _planeWind.Update(wind, delta, 0.5);
        _boatIdle.Update(boatIdle, delta, 0.2);
        _boatFull.Update(boatFull, delta, 0.2);
    }
}
