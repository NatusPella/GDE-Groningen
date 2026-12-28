namespace Gde.Interiors;

/// <summary>
/// How busy a building is at an hour (interiorcrowd.js): the staff are always there, visitors come and go. Which visitor is
/// present follows from the building and their number, so every screen with the same clock sees the same people.
/// </summary>
public static class Crowd
{
    // hour, level, hour, level, ... from hour 0 to 24
    private static readonly Dictionary<string, double[]> Curves = new(StringComparer.Ordinal)
    {
        ["winkel"] = [0, 0.1, 6, 0.15, 8, 0.5, 10, 0.9, 14, 1, 17, 0.9, 19, 0.5, 22, 0.2, 24, 0.1],
        ["winkel:supermarkt"] = [0, 0.1, 7, 0.3, 10, 0.7, 12, 0.8, 16, 1, 18, 1, 20, 0.7, 22, 0.3, 24, 0.1],
        ["winkel:bakker"] = [0, 0.05, 6, 0.4, 8, 1, 10, 0.8, 13, 0.5, 16, 0.4, 18, 0.2, 24, 0.05],
        ["winkel:kapper"] = [0, 0.05, 8, 0.2, 10, 0.8, 14, 1, 17, 0.7, 19, 0.2, 24, 0.05],
        ["winkel:snackbar"] = [0, 0.3, 3, 0.1, 11, 0.4, 13, 0.7, 18, 1, 21, 1, 24, 0.3],
        ["winkel:slager"] = [0, 0.05, 8, 0.3, 10, 0.8, 12, 1, 15, 0.6, 17, 0.9, 18, 0.2, 24, 0.05],
        ["winkel:kleding"] = [0, 0.05, 10, 0.3, 13, 0.8, 15, 1, 17, 0.9, 18, 0.3, 24, 0.05],
        ["winkel:fietsen"] = [0, 0.05, 9, 0.3, 12, 0.6, 15, 0.8, 17, 1, 18, 0.3, 24, 0.05],
        ["winkel:bloemist"] = [0, 0.05, 8, 0.5, 10, 1, 13, 0.6, 16, 0.9, 18, 0.2, 24, 0.05],
        ["winkel:elektronica"] = [0, 0.05, 10, 0.4, 13, 0.9, 16, 1, 18, 0.5, 21, 0.2, 24, 0.05],
        ["winkel:tweedehands"] = [0, 0.05, 10, 0.4, 12, 0.8, 14, 1, 17, 0.7, 18, 0.2, 24, 0.05],
        ["winkel:souvenir"] = [0, 0.05, 10, 0.3, 12, 1, 15, 1, 17, 0.6, 19, 0.2, 24, 0.05],
        ["winkel:kiosk"] = [0, 0.1, 6, 0.4, 8, 1, 11, 0.5, 16, 0.7, 18, 0.9, 22, 0.4, 24, 0.1],
        ["horeca:cafe"] = [0, 0.1, 7, 0.3, 10, 1, 12, 0.8, 15, 0.7, 17, 0.9, 19, 0.5, 22, 0.2, 24, 0.1],
        ["garage:werkplaats"] = [0, 0.05, 7, 0.2, 8.5, 1, 12, 0.7, 13, 0.9, 17, 0.7, 18, 0.1, 24, 0.05],
        ["horeca"] = [0, 0.4, 2, 0.1, 6, 0.1, 9, 0.4, 12, 0.8, 15, 0.6, 18, 0.9, 21, 1, 24, 0.4],
        ["horeca:kroeg"] = [0, 1, 2, 0.7, 5, 0.1, 14, 0.3, 18, 0.6, 21, 1, 24, 1],
        ["horeca:restaurant"] = [0, 0.1, 11, 0.2, 12.5, 1, 14, 0.4, 17, 0.5, 19, 1, 21, 0.8, 23, 0.2, 24, 0.1],
        ["kantoor"] = [0, 0.05, 7, 0.1, 9, 1, 12, 0.8, 13, 0.9, 17, 0.8, 18.5, 0.15, 24, 0.05],
        ["woning"] = [0, 0.5, 6, 0.4, 8, 0.2, 12, 0.2, 17, 0.6, 19, 1, 22, 1, 24, 0.5],
        ["woning:studentenkamer"] = [0, 0.9, 4, 0.6, 9, 0.3, 13, 0.5, 18, 0.9, 22, 1, 24, 0.9],
        ["kerk"] = [0, 0.05, 8, 0.2, 10, 1, 12, 0.4, 16, 0.3, 19, 0.7, 21, 0.1, 24, 0.05],
        ["station"] = [0, 0.1, 5, 0.2, 7, 1, 9, 0.8, 12, 0.5, 16, 0.9, 18, 1, 20, 0.5, 23, 0.2, 24, 0.1],
        ["bibliotheek"] = [0, 0, 9, 0.2, 11, 0.8, 15, 1, 19, 0.8, 21, 0.2, 24, 0],
        ["garage"] = [0, 0.05, 7, 0.2, 9, 1, 16, 0.9, 18, 0.2, 24, 0.05],
        ["publiek"] = [0, 0.05, 8, 0.3, 10, 1, 14, 0.8, 17, 0.3, 20, 0.1, 24, 0.05],
        ["publiek:sportschool"] = [0, 0.1, 5, 0.2, 6.5, 0.9, 9, 0.6, 12, 0.4, 16, 0.7, 17.5, 1, 20.5, 0.9, 22, 0.3, 24, 0.1],
        ["publiek:school"] = [0, 0, 7.5, 0.3, 8.5, 1, 15, 0.8, 16, 0.2, 24, 0],
        ["publiek:hotel"] = [0, 0.3, 7, 0.8, 11, 0.4, 15, 0.9, 19, 0.8, 24, 0.3],
        ["publiek:museum"] = [0, 0, 9.5, 0.2, 11, 0.7, 14, 1, 16, 0.8, 17.5, 0.2, 24, 0],
        ["publiek:bioscoop"] = [0, 0.05, 12, 0.2, 14, 0.6, 17, 0.5, 19.5, 1, 21.5, 1, 23, 0.4, 24, 0.05],
        ["publiek:ziekenhuis"] = [0, 0.15, 7, 0.4, 9, 1, 12, 0.8, 14, 0.9, 17, 0.5, 21, 0.25, 24, 0.15],
        ["publiek:politie"] = [0, 0.2, 7, 0.3, 10, 0.8, 14, 0.6, 18, 0.9, 22, 0.5, 24, 0.2],
        ["publiek:brandweer"] = [0, 0.3, 7, 0.5, 10, 0.7, 14, 0.6, 18, 0.6, 22, 0.4, 24, 0.3],
        ["publiek:apotheek"] = [0, 0.05, 8, 0.4, 10, 1, 13, 0.6, 16, 0.9, 18, 0.4, 24, 0.05],
        ["publiek:gemeente"] = [0, 0.05, 8, 0.3, 10, 1, 12, 0.7, 15, 0.8, 17, 0.2, 24, 0.05],
        ["kerk:kapel"] = [0, 0, 8, 0.1, 10, 0.6, 12, 0.2, 17, 0.3, 20, 0.1, 24, 0],
        ["kerk:gebedshuis"] = [0, 0.05, 5, 0.5, 7, 0.3, 12.5, 0.9, 14, 0.3, 18, 0.8, 21, 0.5, 24, 0.05],
        ["garage:schuur"] = [0, 0.02, 8, 0.1, 10, 0.5, 15, 0.4, 18, 0.5, 20, 0.1, 24, 0.02],
        ["garage:box"] = [0, 0.02, 7, 0.1, 9, 0.4, 17, 0.6, 19, 0.3, 21, 0.1, 24, 0.02],
        ["garage:stal"] = [0, 0.1, 5, 0.9, 8, 0.6, 12, 0.3, 16, 0.5, 18, 0.9, 20, 0.2, 24, 0.1],
        ["garage:kas"] = [0, 0, 7, 0.1, 9, 0.8, 14, 0.6, 17, 0.3, 19, 0, 24, 0],
        ["woning:appartement"] = [0, 0.4, 6, 0.3, 8, 0.2, 12, 0.2, 17, 0.6, 19, 0.9, 22, 0.9, 24, 0.4],
        ["garage:magazijn"] = [0, 0.05, 6, 0.3, 8, 1, 12, 0.8, 14, 1, 17, 0.6, 19, 0.1, 24, 0.05],
        ["publiek:aula"] = [0, 0, 8, 0.2, 10, 0.8, 13, 1, 16, 0.7, 18, 0.2, 24, 0],
        ["publiek:raadhuis"] = [0, 0.05, 8, 0.3, 9.5, 1, 12, 0.7, 15, 0.8, 17, 0.3, 20, 0.5, 22, 0.1, 24, 0.05],
        ["publiek:borg"] = [0, 0, 9.5, 0.1, 11, 0.7, 14, 1, 16, 0.8, 17.5, 0.1, 24, 0],
        ["garage:molen"] = [0, 0, 8, 0.2, 10, 0.8, 14, 1, 17, 0.6, 18, 0.1, 24, 0],
    };

    private static readonly HashSet<string> Always = ["winkelier", "barman", "receptionist", "loketmedewerker", "baliemedewerker", "bibliothecaris", "monteur", "kapper", "bakker", "knipklant", "koster", "serveerster", "trainer", "agent", "apotheker", "molenaar"];

    /// <summary>0 (empty) to 1 (full).</summary>
    public static double At(string kind, string? variant, double hour)
    {
        var curve = variant is not null && Curves.TryGetValue($"{kind}:{variant}", out var own) ? own : Curves.GetValueOrDefault(kind) ?? Curves["winkel"];
        var h = (hour % 24 + 24) % 24;
        for (var i = 2; i < curve.Length; i += 2)
            if (h <= curve[i])
                return curve[i - 1] + (curve[i + 1] - curve[i - 1]) * (curve[i] == curve[i - 2] ? 1 : (h - curve[i - 2]) / (curve[i] - curve[i - 2]));
        return curve[^1];
    }

    public static bool Present(Person person, ulong seed, int index, double level)
    {
        if (person.Staff || Always.Contains(person.Role)) return true;
        // a quiet room is not empty at midday: the first visitor stays while anybody comes
        if (index == 0 && level > 0.15) return true;
        var mix = (seed + (ulong)index * 0x9e3779b97f4a7c15) * 0xbf58476d1ce4e5b9;
        return (mix >> 40) / (double)(1 << 24) < level;
    }
}
