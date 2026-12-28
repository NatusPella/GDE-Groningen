using Gde.Business;
using Gde.Core;

namespace Gde.Tests;

public static class NeighbourMemoryTests
{
    [Test]
    public static void TheSameNeighbourhoodRemembersAndDentsDeeper()
    {
        var memory = new NeighbourMemory();
        PlayerId one = new(1), two = new(2);
        Check.Equal(-1.0, memory.Note(one, new WorldPos(10, 10), 0)!.Value.Delta);
        Check.That(memory.Note(one, new WorldPos(10, 10), 1) is null, "the same house once");
        Check.Equal(-2.0, memory.Note(one, new WorldPos(40, 10), 2)!.Value.Delta);
        Check.Equal(-1.0, memory.Note(two, new WorldPos(40, 10), 3)!.Value.Delta);
        Check.Equal(-1.0, memory.Note(one, new WorldPos(60, 10), 2 + NeighbourMemory.Remembers + 1)!.Value.Delta);
    }
}
