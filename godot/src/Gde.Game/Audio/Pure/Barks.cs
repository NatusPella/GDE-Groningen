using System.Text.Json;
using Gde.Core;

namespace Gde.Game.Audio;

/// <summary>A shuffle bag (barkbag.js): every item once before any comes back, and not within its cooldown.</summary>
public sealed class BarkBag<T>(IReadOnlyList<T> items, double cooldown, Func<double> random)
{
    private readonly List<int> _queue = [];
    private readonly Dictionary<int, double> _lastAt = [];
    private int _last = -1;

    public bool Next(double now, Func<T, bool> fits, out T item)
    {
        bool Fresh(int i) => fits(items[i]) && (i != _last || items.Count == 1) && !(_lastAt.TryGetValue(i, out var at) && now - at < cooldown);
        if (!_queue.Any(i => fits(items[i]))) Refill();
        var found = _queue.FindIndex(Fresh);
        var index = found >= 0 ? _queue[found] : Enumerable.Range(0, items.Count).FirstOrDefault(Fresh, -1);
        item = index < 0 ? default! : items[index];
        if (index < 0) return false;
        _queue.Remove(index);
        _lastAt[index] = now;
        _last = index;
        return true;
    }

    private void Refill()
    {
        _queue.Clear();
        _queue.AddRange(Enumerable.Range(0, items.Count));
        for (var i = _queue.Count - 1; i > 0; i--)
        {
            var j = (int)(random() * (i + 1)) % (i + 1);
            (_queue[i], _queue[j]) = (_queue[j], _queue[i]);
        }
    }
}

/// <summary>A recorded street phrase (barks.json); When is null, "dry" or "day".</summary>
public sealed record StreetLine(int Id, string? When)
{
    public TextKey Text => new($"audio.bark.{Id}");

    public bool Fits(bool wet, bool night) => !(When == "dry" && wet) && !(When == "day" && night);
}

public readonly record struct Passerby(long Id, WorldPos Position);

public sealed record Barked(long Speaker, TextKey Line, WorldPos Position, string Clip);

/// <summary>Who of the people around says something, and when (pedestrians.js ambient voices).</summary>
public sealed class StreetVoices(IReadOnlyList<StreetLine> lines, Func<double> random)
{
    public const double MinGap = 14, Near = 2, Far = 16;
    private const double Cooldown = 240;
    private readonly BarkBag<StreetLine> _bag = new(lines, Cooldown, random);
    private double _next = 6;

    public static StreetLine[] Parse(string json) => JsonSerializer.Deserialize<StreetLine[]>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

    public Barked? Update(double now, ReadOnlySpan<Passerby> people, WorldPos listener, bool wet, bool night)
    {
        if (now < _next) return null;
        var near = 0;
        foreach (var person in people)
            if (person.Position.DistanceTo(listener) is >= Near and <= Far) near++;
        // nobody around: look again soon
        _next = now + 1;
        if (near == 0 || !_bag.Next(now, l => l.Fits(wet, night), out var line)) return null;
        var pick = (int)(random() * near) % near;
        foreach (var person in people)
        {
            if (person.Position.DistanceTo(listener) is not (>= Near and <= Far) || pick-- > 0) continue;
            _next = now + MinGap + random() * MinGap;
            // one walker keeps one of the three voices
            return new Barked(person.Id, line.Text, person.Position, $"npc/phrase_{line.Id}_v{(person.Id % 3 + 3) % 3}.ogg");
        }
        return null;
    }
}
