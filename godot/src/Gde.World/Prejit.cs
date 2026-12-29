using System.Reflection;
using System.Runtime.CompilerServices;

namespace Gde.World;

/// <summary>
/// Compiles the game's own methods on a worker while it loads. A method is otherwise compiled on its first call,
/// and a new screen, effect or system during play then costs a frame 10 to 30 ms, the first step of an activity up to
/// 200 ms. The game, the dedicated server and the budget tests all start here.
/// </summary>
public static class Prejit
{
    public static Task Start(params Assembly[] assemblies) => Task.Factory.StartNew(() => Run(assemblies), TaskCreationOptions.LongRunning);

    private static void Run(Assembly[] assemblies)
    {
        const BindingFlags all = BindingFlags.Instance | BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;
        foreach (var assembly in assemblies)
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
