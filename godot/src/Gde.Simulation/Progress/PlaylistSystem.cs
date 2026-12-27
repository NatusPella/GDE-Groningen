using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Progress;

/// <summary>A list of the summer programme: four achievements there already are.</summary>
public sealed record Playlist(string Id, string[] Items);

public enum PlaylistMoment : byte { Start, Half, Done }

/// <summary>The announcer has a word about a list; <paramref name="Money"/> is the reward of a finished one.</summary>
public sealed record PlaylistBeat(PlayerId Player, string List, PlaylistMoment Moment, long Money) : IEvent;

/// <summary>
/// Zomerprogramma (game/js/speellijsten.js). Each player's own, like the achievements it counts: a finished list pays
/// once. No host right and nothing shared.
/// </summary>
public sealed class PlaylistSystem(IWallet wallet, Func<PlayerId, string, bool> unlocked) : ISystem
{
    public const long Reward = 400;

    public static readonly Playlist[] All =
    [
        new("rondje_snelheid", ["kart_klaar", "kart_snel", "ringrace_klaar", "ringrace_goud"]),
        new("op_het_water", ["hengel_klaar", "ski_klaar", "bruggen_klaar", "skutsje_klaar"]),
        new("hoog_in_de_lucht", ["vlieg_geslaagd", "eigen_vleugels", "weiland", "ballonjacht"]),
        new("dorp_en_kermis", ["botsauto_klaar", "discgolf_klaar", "skate_klaar", "sj_eerste"]),
    ];

    private readonly HashSet<(int Player, string List)> _paid = [];

    public string Key => "progress.playlists";

    public int Count(PlayerId player, Playlist list)
    {
        var count = 0;
        foreach (var item in list.Items)
            if (unlocked(player, item)) count++;
        return count;
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not AchievementUnlocked done) return;
        foreach (var list in All)
        {
            if (Array.IndexOf(list.Items, done.Id) < 0 || _paid.Contains((done.Player.Value, list.Id))) continue;
            var count = Count(done.Player, list);
            if (count >= list.Items.Length)
            {
                _paid.Add((done.Player.Value, list.Id));
                wallet.Earn(done.Player, Reward, new TextKey("playlist.money"), context);
                context.Publish(new PlaylistBeat(done.Player, list.Id, PlaylistMoment.Done, Reward));
            }
            else if (count == (list.Items.Length + 1) / 2) context.Publish(new PlaylistBeat(done.Player, list.Id, PlaylistMoment.Half, 0));
            else if (count == 1) context.Publish(new PlaylistBeat(done.Player, list.Id, PlaylistMoment.Start, 0));
        }
    }

    public JsonNode Save() => new JsonArray([.. _paid.OrderBy(p => p.Player).ThenBy(p => p.List, StringComparer.Ordinal)
        .Select(p => (JsonNode)new JsonArray(p.Player, p.List))]);

    public void Load(JsonNode data)
    {
        _paid.Clear();
        foreach (var row in data.Items()) _paid.Add((row.At(0).Int(), row.At(1).Text()));
    }

    public void Reset() => _paid.Clear();
}
