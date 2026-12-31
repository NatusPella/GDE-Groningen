using Gde.Core;

namespace Gde.Vehicles;

/// <summary>Manual or automatic shifting for the vehicle the player drives.</summary>
public sealed record SetGearbox(PlayerId Player, bool Manual) : ICommand;

public sealed record ShiftGear(PlayerId Player, int Direction) : ICommand;

public sealed record ToggleHighBeam(PlayerId Player) : ICommand;

public sealed record ToggleHazards(PlayerId Player) : ICommand;

/// <summary>The driver of a tractor switches the PTO, or else moves the lift (game/js/werktuigen.js).</summary>
public sealed record ToggleImplement(PlayerId Player, bool Pto) : ICommand;

public sealed record ImplementToggled(PlayerId Player, bool Pto, bool On) : IEvent;

/// <summary>-1 for left, 1 for right; the same side again puts it off.</summary>
public sealed record ToggleIndicator(PlayerId Player, int Side) : ICommand;

/// <summary>A downshift the engine would not survive, or no gear left.</summary>
public sealed record GearRefused(PlayerId Player) : IEvent;

/// <summary>A spike strip across a road; <paramref name="Angle"/> is the direction of the road (radians, world frame).</summary>
public sealed record SpikesDropped(WorldPos Where, double Angle) : IEvent;

/// <summary>Daring driving (a near miss) fills the nitro of the car.</summary>
public sealed record NearMiss(PlayerId Player, EntityId Vehicle) : IEvent;

public sealed partial class VehicleSystem
{
    public const double NitroMax = 100, NitroBurn = NitroMax / 3, NitroMinToFire = 20, NitroTop = 1.12, NitroPull = 1.5, NitroMinSpeed = 6;
    private const double NitroPerNearMiss = 14, NitroPerDriftSecond = 7, SpikeLife = 60, SpikeSpan = 7, SpikeDepth = 0.9, SpikeMinSpeed = 1.5;
    private const int MaxStrips = 2;

    public readonly record struct SpikeStrip(double X, double Y, double Angle, double Left, bool Glass = false);

    /// <summary>The share of passes over broken glass that cost a tyre.</summary>
    private const double GlassBite = 0.35, GlassLife = 300;

    // what a written-off car leaves behind: glass across the lane (game/js/roadshards.js)
    private void StrewGlass(EntityId wrecked)
    {
        if (Find(wrecked) is not { } v || v.Spec.Flies || v.Spec.Family is VehicleFamily.Boat or VehicleFamily.Bicycle or VehicleFamily.Trailer) return;
        if (_strips.Count >= MaxStrips) _strips.RemoveAt(0);
        _strips.Add(new SpikeStrip(v.X, v.Y, v.Heading, GlassLife, true));
    }

    private readonly List<SpikeStrip> _strips = [];

    public IReadOnlyList<SpikeStrip> Spikes => _strips;

    /// <summary>A guest of a session shows the strips the host has.</summary>
    public void MirrorSpikes(IReadOnlyList<SpikeStrip> strips)
    {
        _strips.Clear();
        _strips.AddRange(strips);
    }

    private bool HandleControls(ICommand command, SimContext context)
    {
        if (command is not (SetGearbox or ShiftGear or ToggleHighBeam or ToggleHazards or ToggleIndicator or ToggleImplement)) return false;
        if (VehicleOf(command.Player) is not { Wrecked: false } v || v.Driver != command.Player) return true;
        switch (command)
        {
            case SetGearbox set when Gearbox.Tops(v.Spec) is { } tops:
                if (set.Manual && !v.Manual) v.Gear = Gearbox.Fitting(tops, v.Speed, Physics.TopSpeed(v));
                v.Manual = set.Manual;
                break;
            case ShiftGear shift when v.Manual && Gearbox.Tops(v.Spec) is { } tops:
                var gear = Gearbox.Shift(tops, v.Gear, shift.Direction, v.Speed, Physics.TopSpeed(v));
                if (gear == v.Gear) context.Publish(new GearRefused(command.Player));
                v.Gear = gear;
                break;
            case ToggleHighBeam when !v.Spec.Flies && v.Spec.Family is not (VehicleFamily.Boat or VehicleFamily.Trailer):
                v.HighBeam = !v.HighBeam;
                break;
            case ToggleImplement lever when v.Spec.HasImplements:
                var on = lever.Pto ? v.Pto = !v.Pto : v.Lowered = !v.Lowered;
                context.Publish(new ImplementToggled(lever.Player, lever.Pto, on));
                break;
            case ToggleHazards when v.Spec.Family is not (VehicleFamily.Boat or VehicleFamily.Trailer or VehicleFamily.Bicycle) && !v.Spec.Flies:
                v.Hazards = !v.Hazards;
                break;
            case ToggleIndicator turn when v.Spec.Family is not (VehicleFamily.Boat or VehicleFamily.Trailer or VehicleFamily.Bicycle) && !v.Spec.Flies:
                v.Indicator = v.Indicator == Math.Sign(turn.Side) ? 0 : Math.Sign(turn.Side);
                break;
        }
        return true;
    }

    private void FillNitro(NearMiss miss)
    {
        if (Find(miss.Vehicle) is { } v && v.Driver == miss.Player) v.Nitro = Math.Min(NitroMax, v.Nitro + NitroPerNearMiss);
    }

    // cars only: Shift fires what daring driving filled
    private static void Burn(Vehicle v, bool manned, double dt)
    {
        var fast = Math.Abs(v.Speed) >= NitroMinSpeed;
        var press = manned && v.Input.Sprint && v.Input.Throttle > 0 && v.Spec.Family == VehicleFamily.Car;
        if (v.Boosting)
        {
            v.Nitro = Math.Max(0, v.Nitro - NitroBurn * dt);
            if (!press || v.Nitro <= 0 || !fast) v.Boosting = false;
        }
        else if (press && fast && v.Nitro >= NitroMinToFire) v.Boosting = true;
        else if (v.Spec.Family == VehicleFamily.Car && fast && v.Sliding) v.Nitro = Math.Min(NitroMax, v.Nitro + NitroPerDriftSecond * dt);
    }

    private void TickSpikes(SimContext context)
    {
        for (var s = _strips.Count - 1; s >= 0; s--)
        {
            var strip = _strips[s] with { Left = _strips[s].Left - context.Delta };
            _strips[s] = strip;
            if (strip.Left <= 0)
            {
                _strips.RemoveAt(s);
                continue;
            }
            double cos = Math.Cos(strip.Angle), sin = Math.Sin(strip.Angle);
            foreach (var v in _vehicles)
            {
                if (v.FlatTyre || v.Wrecked || v.Driver is null || Math.Abs(v.Speed) < SpikeMinSpeed || v.Spec.Flies
                    || !Tyres.Has(v.Spec)) continue;
                double dx = v.X - strip.X, dy = v.Y - strip.Y;
                if (Math.Abs(dx * cos + dy * sin) > SpikeDepth + v.Spec.Length / 2 || Math.Abs(-dx * sin + dy * cos) > SpikeSpan / 2) continue;
                // glass is luck, and the wreck it came from does not count; one roll a second of driving over it
                if (strip.Glass && (context.Tick % 30 != 0 || context.Random.NextDouble() >= GlassBite)) continue;
                // the end that rolled into it, on the side the strip reaches furthest
                var across = (strip.Y - v.Y) * Math.Cos(v.Heading) - (strip.X - v.X) * Math.Sin(v.Heading);
                Puncture(v, Tyres.At(v.Speed >= 0, !v.Spec.TwoWheeled && across > 0), context);
            }
        }
    }
}
