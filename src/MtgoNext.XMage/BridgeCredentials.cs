using System.Text.Json;
namespace MtgoNext.XMage;

// This record is never returned by an API or included in diagnostics.
public sealed record BridgeCredentials(string Token, string SessionId)
{
    public static BridgeCredentials Load(string path)
    {
        try
        {
            var credential = JsonSerializer.Deserialize<BridgeCredentials>(File.ReadAllText(path), new JsonSerializerOptions(JsonSerializerDefaults.Web));
            if (credential is null || credential.Token is not {Length:43} || credential.Token.Any(c => !char.IsAsciiLetterOrDigit(c) && c is not '_' and not '-') || !Guid.TryParse(credential.SessionId, out _))
                throw new InvalidDataException("Invalid bridge bootstrap credential.");
            return credential;
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or JsonException)
        { throw new InvalidDataException("Start the local bridge to establish an ephemeral backend credential."); }
    }
}
