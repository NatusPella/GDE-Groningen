using System.Text.Json;
using Gde.Core;
using Gde.Net;
using Gde.Story;

namespace Gde.Game.Multiplayer;

/// <summary>Each player's running mission and activity (<see cref="StoryPicture"/>).</summary>
internal sealed class StorySection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.story";

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && session.StoryWorld.Picture(players[i].Id) is { } picture)
                records.Begin(players[i].Id.Value).String(Write(picture));
    }

    // story mode has no clock: its time left is infinity, which plain JSON refuses
    internal static readonly JsonSerializerOptions Json = new() { NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.AllowNamedFloatingPointLiterals };

    internal static string Write(StoryPicture picture) => JsonSerializer.Serialize(picture, Json);
}

/// <summary>The guest's side: its own story systems show what the host's section says.</summary>
internal sealed class StoryMirror(GameSession session, SnapshotView view)
{
    private StoryPicture? _picture;
    private string _text = "";
    private PlayerId _me;
    private long _tick, _heard;

    /// <summary>Every fixed step, also right after the shared save cleared the story.</summary>
    public void Apply(PlayerId me)
    {
        var text = "";
        if (view.TryLatest(StorySection.Key_, me.Value, out var data, out _)) text = new PacketReader(data).String(ushort.MaxValue);
        if (text != _text) (_text, _picture) = (text, Read(text));
        _me = me;
        session.StoryWorld.Mirror(me, _picture, session.StoryContent);
        // the host's tick as last heard, counted on until the next snapshot; never ahead of the host for long, or the
        // meter pressed here would be another one there
        if (view.LatestTick != _heard) _tick = _heard = view.LatestTick;
        else _tick = Math.Min(_tick + 1, _heard + 2);
        session.StoryWorld.HostTick = _tick;
    }

    /// <summary>The session is over for this side.</summary>
    public void Clear()
    {
        if (_me.Value != 0) session.StoryWorld.Mirror(_me, null, session.StoryContent);
        session.StoryWorld.HostTick = null;
    }

    internal static StoryPicture? Read(string text)
    {
        if (text.Length == 0) return null;
        try { return JsonSerializer.Deserialize<StoryPicture>(text, StorySection.Json); }
        catch (JsonException) { return null; }
    }
}
