using System.Reflection;
using System.Runtime.CompilerServices;

namespace Gde.Game;

/// <summary>
/// Compiles the game's own methods on a worker while it loads. A method is otherwise compiled on its first call,
/// and a new screen, effect or system during play then costs a frame 10 to 30 ms.
/// </summary>
public static class Prejit
{
    public static Task Start() => Task.Factory.StartNew(Run, TaskCreationOptions.LongRunning);

    private static void Run()
    {
        const BindingFlags all = BindingFlags.Instance | BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;
        foreach (var assembly in (Assembly[])[typeof(Prejit).Assembly, typeof(Gde.Core.Simulation).Assembly, typeof(Gde.World.NavGraph).Assembly,
                     typeof(Gde.Vehicles.VehicleSystem).Assembly, typeof(Gde.Net.ProposeGroupVoteCommand).Assembly])
        foreach (var type in assembly.GetTypes())
        {
            if (type.ContainsGenericParameters) continue;
            foreach (var method in type.GetMethods(all))
            {
                if (method.IsAbstract || method.ContainsGenericParameters || method.GetMethodBody() is null) continue;
                RuntimeHelpers.PrepareMethod(method.MethodHandle);
            }
        }
    }
}
