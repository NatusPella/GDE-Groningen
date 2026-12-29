using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>A player greeted a resident; Days is how many earlier days they met.</summary>
public sealed record ResidentMet(PlayerId Player, int Resident, int Days) : IEvent;

/// <summary>Somebody at a daily event said something; the audio may play the recording of that event.</summary>
public sealed record DayEventSpoke(string Event, WorldPos Where, TextKey Line) : IEvent;

public sealed partial class PedestrianSystem
{
    private LifeContent? _life;
    private Acquaintances? _known;
    private Resident[] _residents = [];
    private string[] _meetings = [];
    // the text keys beyond the built-in groups, and where each family starts
    private readonly Dictionary<TextKey, int> _extraIndex = [];
    private readonly List<TextKey> _extra = [];

    /// <summary>Gives the street its talk, residents, day events and crowds. Without it walkers only say the short lines.</summary>
    public void Use(LifeContent content, ResidentPlaces places, Acquaintances known)
    {
        (_life, _known) = (content, known);
        _residents = Resident.Roster(content, places);
        _taken = [.. Enumerable.Repeat(-1, _residents.Length)];
        _meetings = [.. Enumerable.Range(0, _residents.Length).Select(r => $"resident:{r}")];
        // the same face every time
        _faces = [.. _residents.Select(r => (int)(Crowds.Seed("resident" + r.Def.Id) % (1 << 20)))];
        foreach (var resident in _residents)
            for (var day = 0; day < 7; day++)
                resident.Schedule(day);
        foreach (var key in content.TextKeys().Concat(DistrictVoices.All))
            if (_extraIndex.TryAdd(key, PedestrianLines.All.Count + _extra.Count))
                _extra.Add(key);
        PrepareChatter();
    }

    public IReadOnlyList<Resident> Residents => _residents;

    private TextKey LineKey(int index) => index < PedestrianLines.All.Count ? PedestrianLines.Get(index) : _extra[index - PedestrianLines.All.Count];

    private void Say(int i, TextKey key, SimContext context, double seconds)
    {
        _line[i] = _extraIndex[key];
        _lineUntil[i] = context.Tick + Ticks(seconds);
    }

    /// <summary>Reading time of a line of this length (straatpraat.js).</summary>
    private const double TalkSeconds = 3.6;
}
