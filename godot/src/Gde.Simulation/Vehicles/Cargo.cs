namespace Gde.Vehicles;

/// <summary>What lies on an open trailer (game/js/lading.js).</summary>
public enum Cargo { Crates, Empty, Potatoes, Beets, Onions, Grain, Hay, Fruit, Logs, Pipes, Pallets, Machine }

public static class Cargos
{
    // a small cart carries neither pipes, pallets, grain nor a digger
    private static readonly Cargo[] OnCart = [Cargo.Crates, Cargo.Potatoes, Cargo.Beets, Cargo.Onions, Cargo.Hay, Cargo.Fruit, Cargo.Logs, Cargo.Empty];

    public static bool Open(string model) => model is "dieplader" or "bagagekar";

    /// <summary>
    /// A pure function of the number the vehicle has everywhere (its entity id, or the variant of the traffic),
    /// so guests see the same load without it going over the net.
    /// </summary>
    public static Cargo Of(string model, long seed)
    {
        var h = (uint)seed * 2654435761u >> 8;
        return model == "bagagekar" ? OnCart[h % OnCart.Length] : (Cargo)(h % ((uint)Cargo.Machine + 1));
    }
}
