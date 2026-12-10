using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using MtgoNext.Data;
using MtgoNext.Domain;

namespace MtgoNext.Host.Multiplayer;

public sealed partial class MultiplayerClient
{
    public async Task<T> Get<T>(string route,CancellationToken ct){
        HttpClient active;lock(gate)active=client??throw new InvalidOperationException("Sign in to a private server first.");using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(15));using var response=await active.GetAsync(route,timeout.Token);
        if(response.StatusCode==System.Net.HttpStatusCode.NotFound)throw new ArgumentException("This private event, league, profile or viewing role is unavailable to your account.");
        if(response.StatusCode==System.Net.HttpStatusCode.Unauthorized)throw new InvalidOperationException("Your private-server session expired. Sign in again; no operation was replayed.");response.EnsureSuccessStatusCode();return await response.Content.ReadFromJsonAsync<T>(Json,timeout.Token)??throw new InvalidDataException();
    }
}
public sealed record LocalCompetitionDeck(Guid Id,int ProtocolVersion,Guid CompetitionId,long ExpectedRevision,Guid DeckId,long DeckRevision);
public static class CompetitionClientEndpoints
{
    public static void Map(WebApplication app){
        app.MapGet("/api/competitions",(MultiplayerClient r,CancellationToken ct)=>r.Get<CompetitionDirectory>("v1/competitions",ct));
        app.MapGet("/api/competitions/{id:guid}",(Guid id,MultiplayerClient r,CancellationToken ct)=>r.Get<CompetitionView>($"v1/competitions/{id}",ct));
        app.MapGet("/api/competitions/{id:guid}/watch/{pair:guid}",(Guid id,Guid pair,MultiplayerClient r,CancellationToken ct)=>r.Get<CompetitionSpectatorView>($"v1/competitions/{id}/watch/{pair}",ct));
        app.MapGet("/api/competitions/{id:guid}/broadcast/status",(Guid id,MultiplayerClient r,CancellationToken ct)=>r.Get<BroadcastStatus>($"v1/competitions/{id}/broadcast/status",ct));
        app.MapGet("/api/competitions/{id:guid}/broadcast/view",(Guid id,MultiplayerClient r,CancellationToken ct)=>r.Get<BroadcastView>($"v1/competitions/{id}/broadcast/view",ct));
        app.MapGet("/api/competitions/{id:guid}/broadcast/view/{pair:guid}",(Guid id,Guid pair,MultiplayerClient r,CancellationToken ct)=>r.Get<BroadcastView>($"v1/competitions/{id}/broadcast/view/{pair}",ct));
        app.MapPost("/api/competitions/{id:guid}/broadcast/control",(Guid id,BroadcastCommand body,MultiplayerClient r,CancellationToken ct)=>{if(body.CompetitionId!=id)throw new ArgumentException();return r.Post<BroadcastResponse>($"v1/competitions/{id}/broadcast/control",body,ct);});
        app.MapPost("/api/competitions/{id:guid}/broadcast/consent",(Guid id,BroadcastConsentCommand body,MultiplayerClient r,CancellationToken ct)=>{if(body.CompetitionId!=id)throw new ArgumentException();return r.Post<BroadcastResponse>($"v1/competitions/{id}/broadcast/consent",body,ct);});
        app.MapPost("/api/competitions/create",(CompetitionCreate body,MultiplayerClient r,CancellationToken ct)=>r.Post<CompetitionResponse>("v1/competitions/create",body,ct));
        app.MapPost("/api/competitions/join",(CompetitionJoin body,MultiplayerClient r,CancellationToken ct)=>r.Post<CompetitionResponse>("v1/competitions/join",body,ct));
        app.MapPost("/api/competitions/control",(CompetitionCommand body,MultiplayerClient r,CancellationToken ct)=>r.Post<CompetitionResponse>("v1/competitions/control",body,ct));
        app.MapPost("/api/competitions/deck",(LocalCompetitionDeck body,LocalStore store,MultiplayerClient r,CancellationToken ct)=>{
            var deck=store.ReadLibrary().Decks.SingleOrDefault(d=>d.Id==body.DeckId&&d.Revision==body.DeckRevision)??throw new ArgumentException("Your saved deck changed. Reload before submitting.");
            var entries=deck.Entries.Select(e=>{var c=store.Get(e.CardId)??throw new InvalidDataException("Saved printing missing");return new EngineDeckEntry(c.Name,c.SetCode,c.CollectorNumber,e.Quantity,e.Sideboard,DeckRoles.Region(e));}).ToArray();
            return r.Post<CompetitionResponse>("v1/competitions/deck",new CompetitionDeckCommand(body.Id,body.ProtocolVersion,body.CompetitionId,body.ExpectedRevision,new(deck.Id,deck.Revision,entries)),ct);
        });
    }
}
