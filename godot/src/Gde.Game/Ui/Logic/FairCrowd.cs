namespace Gde.Ui;

/// <summary>How the people round the bumper cars react to a result (kermis_uitslag.js), per medal; 0 is none.</summary>
public static class FairCrowd
{
    public static (double Seconds, bool Cheer, double Share) Reaction(int medal) => medal switch
    {
        3 => (7, true, 1),
        2 => (5, true, 0.8),
        1 => (3.5, false, 0.55),
        _ => (2.2, false, 0.4),
    };

    /// <summary>Whether this person joins in; the same person stays with the same choice.</summary>
    public static bool Joins(int person, double share) => (uint)(person * 2654435761u) % 100 < share * 100;
}
