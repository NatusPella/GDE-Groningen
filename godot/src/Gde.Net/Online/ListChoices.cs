using System.Text.Json;
using Gde.Core;

namespace Gde.Net.Online;

public enum ListOrder { Joinable, Players, Name }

/// <summary>
/// What this player made of the public list (serverlijst.js): favourites by session name, hidden sessions by id and the
/// order. Only on the own computer; nothing of it is sent.
/// </summary>
public sealed class ListChoices
{
    private const int Most = 50;

    public List<string> Favourites { get; set; } = [];
    public List<string> Hidden { get; set; } = [];
    public ListOrder Order { get; set; }

    public bool Favourite(ListedSession row) => Favourites.Contains(row.Name);

    public void ToggleFavourite(ListedSession row)
    {
        if (!Favourites.Remove(row.Name)) Favourites.Add(row.Name);
        if (Favourites.Count > Most) Favourites.RemoveAt(0);
    }

    public void Hide(ListedSession row)
    {
        if (!Hidden.Contains(row.Id)) Hidden.Add(row.Id);
        if (Hidden.Count > Most) Hidden.RemoveAt(0);
    }

    public void NextOrder() => Order = (ListOrder)(((int)Order + 1) % 3);

    /// <summary>Without the hidden ones, favourites first, then in the chosen order.</summary>
    public IReadOnlyList<ListedSession> Arrange(IEnumerable<ListedSession> rows)
    {
        var shown = rows.Where(r => !Hidden.Contains(r.Id)).OrderByDescending(Favourite);
        var sorted = Order switch
        {
            ListOrder.Players => shown.ThenByDescending(r => r.Players),
            ListOrder.Name => shown.ThenBy(r => r.Name, StringComparer.CurrentCultureIgnoreCase),
            _ => shown.ThenBy(r => r.Full),
        };
        return sorted.ThenBy(r => r.Name, StringComparer.CurrentCultureIgnoreCase).ThenBy(r => r.Id, StringComparer.Ordinal).ToList();
    }

    public static ListChoices Load(string path)
    {
        try
        {
            return File.Exists(path) ? JsonSerializer.Deserialize<ListChoices>(File.ReadAllText(path)) ?? new() : new();
        }
        catch (Exception e) when (e is JsonException or IOException)
        {
            // a damaged file only costs the favourites
            return new();
        }
    }

    public void Save(string path)
    {
        try
        {
            File.WriteAllText(path, JsonSerializer.Serialize(this));
        }
        catch (IOException)
        {
        }
    }
}
