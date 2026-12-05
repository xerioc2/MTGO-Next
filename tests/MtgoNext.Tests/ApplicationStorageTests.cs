using MtgoNext.Host.Security;
using Xunit;
namespace MtgoNext.Tests;

public sealed class ApplicationStorageTests
{
    [Fact] public void DevelopmentPathsRemainCompatible()
    {
        var content=Path.GetFullPath("src/MtgoNext.Host");var storage=new ApplicationStorage(content);
        Assert.Equal(Path.GetFullPath(Path.Combine(content,"../../.local")),storage.Root);
    }
    [Fact] public void PackagedStorageIsIndependentAndTraceCannotEscape()
    {
        var root=Path.GetFullPath(Path.Combine(Path.GetTempPath(),"mtgonext-storage-test"));
        var storage=new ApplicationStorage(Path.GetTempPath(),root);
        Assert.Equal(Path.Combine(root,"library.sqlite"),storage.Resolve("library.sqlite"));
        Assert.Throws<ArgumentException>(()=>storage.Trace(Path.Combine(root,"../other/trace")));
        Assert.Throws<ArgumentException>(()=>new ApplicationStorage(root,"relative"));
        Assert.Throws<ArgumentException>(()=>new ApplicationStorage(root,Path.GetPathRoot(root)));
    }
}
