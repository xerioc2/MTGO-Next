using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using MtgoNext.Domain;
using MtgoNext.Sdk.Multiplayer;

namespace MtgoNext.Multiplayer.Server;

public sealed class PrivateAccount : IdentityUser<Guid>
{
    public string DisplayName { get; set; } = "";
}

// Identity owns password hashing, validation, rehashing, stamps and lockout policy.
// The private single-writer registry is also the transaction boundary for lobby membership.
public sealed class PrivateUserStore(ServiceState state) : IUserPasswordStore<PrivateAccount>, IUserLockoutStore<PrivateAccount>, IUserSecurityStampStore<PrivateAccount>
{
    private static PrivateAccount Copy(PrivateAccount a) => new() { Id=a.Id,UserName=a.UserName,NormalizedUserName=a.NormalizedUserName,DisplayName=a.DisplayName,PasswordHash=a.PasswordHash,SecurityStamp=a.SecurityStamp,ConcurrencyStamp=a.ConcurrencyStamp,AccessFailedCount=a.AccessFailedCount,LockoutEnabled=a.LockoutEnabled,LockoutEnd=a.LockoutEnd };
    public Task<IdentityResult> CreateAsync(PrivateAccount user,CancellationToken ct) {
        ct.ThrowIfCancellationRequested();lock(state.Gate) {
            if(state.Database.Accounts.Count>=64)return Task.FromResult(IdentityResult.Failed(new IdentityError{Code="AccountLimit",Description="This private server has reached its account limit."}));
            if(state.Database.Accounts.Any(a=>a.NormalizedUserName==user.NormalizedUserName))return Task.FromResult(IdentityResult.Failed(new IdentityErrorDescriber().DuplicateUserName(user.UserName!)));
            state.Database.Accounts.Add(Copy(user));state.Database.Players.Add(new(){Id=user.Id,AccountId=user.Id,DisplayName=user.DisplayName});state.Save();return Task.FromResult(IdentityResult.Success);
        }
    }
    public Task<IdentityResult> UpdateAsync(PrivateAccount user,CancellationToken ct) {
        ct.ThrowIfCancellationRequested();lock(state.Gate) {
            var i=state.Database.Accounts.FindIndex(a=>a.Id==user.Id);
            if(i<0||state.Database.Accounts[i].ConcurrencyStamp!=user.ConcurrencyStamp)return Task.FromResult(IdentityResult.Failed(new IdentityErrorDescriber().ConcurrencyFailure()));
            user.ConcurrencyStamp=Guid.NewGuid().ToString();state.Database.Accounts[i]=Copy(user);state.Save();return Task.FromResult(IdentityResult.Success);
        }
    }
    public Task<IdentityResult> DeleteAsync(PrivateAccount user,CancellationToken ct) => throw new NotSupportedException("Account deletion is not exposed by this private milestone.");
    public Task<PrivateAccount?> FindByIdAsync(string id,CancellationToken ct) {ct.ThrowIfCancellationRequested();lock(state.Gate)return Task.FromResult(state.Database.Accounts.Where(a=>a.Id.ToString()==id).Select(Copy).SingleOrDefault());}
    public Task<PrivateAccount?> FindByNameAsync(string name,CancellationToken ct) {ct.ThrowIfCancellationRequested();lock(state.Gate)return Task.FromResult(state.Database.Accounts.Where(a=>a.NormalizedUserName==name).Select(Copy).SingleOrDefault());}
    public Task<string> GetUserIdAsync(PrivateAccount u,CancellationToken ct)=>Task.FromResult(u.Id.ToString());
    public Task<string?> GetUserNameAsync(PrivateAccount u,CancellationToken ct)=>Task.FromResult(u.UserName);
    public Task SetUserNameAsync(PrivateAccount u,string? value,CancellationToken ct){u.UserName=value;return Task.CompletedTask;}
    public Task<string?> GetNormalizedUserNameAsync(PrivateAccount u,CancellationToken ct)=>Task.FromResult(u.NormalizedUserName);
    public Task SetNormalizedUserNameAsync(PrivateAccount u,string? value,CancellationToken ct){u.NormalizedUserName=value;return Task.CompletedTask;}
    public Task<string?> GetPasswordHashAsync(PrivateAccount u,CancellationToken ct)=>Task.FromResult(u.PasswordHash);
    public Task SetPasswordHashAsync(PrivateAccount u,string? value,CancellationToken ct){u.PasswordHash=value;return Task.CompletedTask;}
    public Task<bool> HasPasswordAsync(PrivateAccount u,CancellationToken ct)=>Task.FromResult(u.PasswordHash is not null);
    public Task SetSecurityStampAsync(PrivateAccount u,string value,CancellationToken ct){u.SecurityStamp=value;return Task.CompletedTask;}
    public Task<string?> GetSecurityStampAsync(PrivateAccount u,CancellationToken ct)=>Task.FromResult(u.SecurityStamp);
    public Task<DateTimeOffset?> GetLockoutEndDateAsync(PrivateAccount u,CancellationToken ct)=>Task.FromResult(u.LockoutEnd);
    public Task SetLockoutEndDateAsync(PrivateAccount u,DateTimeOffset? value,CancellationToken ct){u.LockoutEnd=value;return Task.CompletedTask;}
    public Task<int> IncrementAccessFailedCountAsync(PrivateAccount u,CancellationToken ct)=>Task.FromResult(++u.AccessFailedCount);
    public Task ResetAccessFailedCountAsync(PrivateAccount u,CancellationToken ct){u.AccessFailedCount=0;return Task.CompletedTask;}
    public Task<int> GetAccessFailedCountAsync(PrivateAccount u,CancellationToken ct)=>Task.FromResult(u.AccessFailedCount);
    public Task<bool> GetLockoutEnabledAsync(PrivateAccount u,CancellationToken ct)=>Task.FromResult(u.LockoutEnabled);
    public Task SetLockoutEnabledAsync(PrivateAccount u,bool value,CancellationToken ct){u.LockoutEnabled=value;return Task.CompletedTask;}
    public void Dispose() { }
}

public sealed record AccountRegister(int ProtocolVersion,string Code,string UserName,string DisplayName,string Password) { public override string ToString()=>"[private account registration]"; }
public sealed record AccountSignIn(int ProtocolVersion,string UserName,string Password,bool ReplaceExistingSession=false) { public override string ToString()=>"[private account sign-in]"; }

public sealed class AccountSessions(ServiceState state)
{
    public const string Scheme="PrivateAccounts";
    private readonly Dictionary<Guid,CancellationTokenSource> cancellation=[];
    public PlayerLease? Authenticate(ClaimsPrincipal principal) {
        if(!Guid.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier),out var account)||!Guid.TryParse(principal.FindFirstValue("sid"),out var session))return null;
        lock(state.Gate) {
            var p=state.Database.Players.SingleOrDefault(p=>p.AccountId==account&&p.AccountSessionId==session&&p.ExpiresUtc>DateTimeOffset.UtcNow);
            if(p is null||principal.FindFirstValue("generation")!=state.Database.Generation||!state.Database.Accounts.Any(a=>a.Id==account&&a.SecurityStamp==principal.FindFirstValue("stamp")))return null;
            p.SeenUtc=DateTimeOffset.UtcNow;return p;
        }
    }
    public ClaimsPrincipal Issue(PrivateAccount account,bool replace) {
        lock(state.Gate) {
            var p=state.Database.Players.Single(p=>p.AccountId==account.Id);
            if(p.AccountSessionId is not null&&p.ExpiresUtc>DateTimeOffset.UtcNow&&!replace)throw new AccountConflictException();
            Revoke(p);p.AccountSessionId=Guid.NewGuid();p.ExpiresUtc=DateTimeOffset.UtcNow.AddHours(8);p.SeenUtc=DateTimeOffset.UtcNow;state.Save();
            return new(new ClaimsIdentity(new[]{new Claim(ClaimTypes.NameIdentifier,account.Id.ToString()),new Claim("sid",p.AccountSessionId.Value.ToString()),new Claim("generation",state.Database.Generation),new Claim("stamp",account.SecurityStamp!)},Scheme));
        }
    }
    public CancellationToken Revocation(Guid session) {lock(state.Gate){if(!cancellation.TryGetValue(session,out var cts))cancellation[session]=cts=new();return cts.Token;}}
    public void Revoke(PlayerLease player) {lock(state.Gate){if(player.AccountSessionId is { } id&&cancellation.Remove(id,out var source))source.Cancel();player.AccountSessionId=null;state.Save();}}
}
public sealed class AccountConflictException : Exception;

public static class PrivateAccountEndpoints
{
    public static void Map(WebApplication app,ServiceState state,AccountSessions sessions) {
        app.MapPost("/v1/accounts/register",async(AccountRegister request,UserManager<PrivateAccount> users,HttpContext c)=>{
            Check(request.ProtocolVersion,request.UserName,request.Password);
            if(string.IsNullOrWhiteSpace(request.DisplayName)||request.DisplayName.Length>32||request.DisplayName.Any(char.IsControl)||!PlayerConnection.Token(request.Code))throw new ArgumentException();
            await state.Mutations.WaitAsync(c.RequestAborted);try {
                lock(state.Gate) {
                    if(!state.Database.PairingCodes.TryGetValue(PlayerConnection.Digest(request.Code),out var expiry)||expiry<=DateTimeOffset.UtcNow)throw new UnauthorizedAccessException();
                    // Consume before account creation so a crash cannot reuse an enrollment grant.
                    state.Database.PairingCodes.Remove(PlayerConnection.Digest(request.Code));state.Save();
                }
                var account=new PrivateAccount{Id=Guid.NewGuid(),UserName=request.UserName,DisplayName=request.DisplayName.Trim(),LockoutEnabled=true};
                var created=await users.CreateAsync(account,request.Password);
                if(!created.Succeeded)return Results.BadRequest(new{error=string.Join(" ",created.Errors.Select(e=>e.Description))});
                return Results.Ok(new{created=true,message="Account created. Sign in with your private-server username and password."});
            }finally{state.Mutations.Release();}
        }).RequireRateLimiting("bootstrap");
        app.MapPost("/v1/accounts/sign-in",async(AccountSignIn request,UserManager<PrivateAccount> users)=>{
            Check(request.ProtocolVersion,request.UserName,request.Password);
            await state.Mutations.WaitAsync();try {
                var user=await users.FindByNameAsync(request.UserName);
                if(user is null){var dummy=new PasswordHasher<PrivateAccount>();dummy.HashPassword(new(),request.Password);return Results.Json(new{error="Invalid credentials or account temporarily locked."},statusCode:401);}
                if(await users.IsLockedOutAsync(user))return Results.Json(new{error="Invalid credentials or account temporarily locked."},statusCode:401);
                if(!await users.CheckPasswordAsync(user,request.Password)){await users.AccessFailedAsync(user);return Results.Json(new{error="Invalid credentials or account temporarily locked."},statusCode:401);}
                await users.ResetAccessFailedCountAsync(user);
                return Results.SignIn(sessions.Issue(user,request.ReplaceExistingSession),authenticationScheme:AccountSessions.Scheme);
            }catch(AccountConflictException){return Results.Conflict(new{error="This account already has a live session. Explicitly replace that session to reconnect; its previous client will lose access."});}
            finally{state.Mutations.Release();}
        }).RequireRateLimiting("bootstrap");
        app.MapPost("/v1/accounts/sign-out",(HttpContext c)=>{var p=(PlayerLease)c.Items["player"]!;if(p.AccountId is not null)sessions.Revoke(p);else{lock(state.Gate){p.AccessHash="";p.ExpiresUtc=DateTimeOffset.MinValue;state.Save();}}return new{signedOut=true};});
    }
    private static void Check(int version,string name,string password) {
        if(version!=1||name is not{Length:>=3 and <=32}||name.Any(c=>!char.IsAsciiLetterOrDigit(c)&&c is not('_' or '-' or '.'))||password is not{Length:>=1 and <=128})throw new ArgumentException("Use a 3–32 character username with letters, digits, dots, underscores or hyphens, and a password of at most 128 characters.");
    }
}
